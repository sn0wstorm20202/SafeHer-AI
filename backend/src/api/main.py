import os
import json
import joblib
import pandas as pd
import geopandas as gpd
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from typing import Optional

from .schemas import (
    HotspotPredictRequest, HotspotPredictResponse,
    ForecastListResponse, ForecastResponse,
    WSIResponse, WSIComponentBreakdown,
    ExplainRequest, ExplainResponse, SHAPAttribution,
    CommunityReportRequest, CommunityReportResponse
)
from ..llm.schemas import AssistantRequest, AssistantResponse
from ..llm.assistant import query_assistant
from ..models.hotspot_model import HotspotModel
from ..models.wsi_engine import WSIEngine
from ..explainability.shap_utils import RiskExplainer
from ..data.ward_names import get_ward_name

# Model registry
models = {}

# ---------------------------------------------------------------------------
# Helper: build real features dict for a given ward_id + timestamp
# ---------------------------------------------------------------------------

def _build_features(ward_id: str, timestamp_str: str | None = None) -> dict:
    """
    Build a feature dict for the hotspot model using real per-ward data.

    1. Infrastructure scores come from `infra_scores` DataFrame.
    2. Lag / rolling features come from the most-recent row per ward in
       `latest_features` DataFrame.
    3. Temporal features (hour, day_of_week, is_weekend) are derived from
       the requested timestamp (or current time if not supplied).
    """
    infra_df: pd.DataFrame = models["infra_scores"]
    latest_df: pd.DataFrame = models["latest_features"]

    # --- infrastructure scores ---
    infra_row = infra_df.loc[infra_df["ward_id"] == ward_id]
    if infra_row.empty:
        raise HTTPException(status_code=404, detail=f"Ward {ward_id} not found in infrastructure data")
    infra = infra_row.iloc[0]

    # --- lag / rolling features from the most-recent observation ---
    lag_row = latest_df.loc[latest_df["ward_id"] == ward_id]
    if lag_row.empty:
        # Fallback: zeros for lag features (ward exists in infra but not in features)
        lag_1 = 0.0
        lag_7 = 0.0
        rolling_7d = 0.0
        spatial_lag = 0.0
        incident_count = 0.0
    else:
        lr = lag_row.iloc[0]
        lag_1 = float(lr.get("lag_1_incidents", 0))
        lag_7 = float(lr.get("lag_7_incidents", 0))
        rolling_7d = float(lr.get("rolling_7d_incidents", 0))
        spatial_lag = float(lr.get("spatial_lag_incidents", 0))
        incident_count = float(lr.get("incident_count", 0))

    # --- temporal features ---
    if timestamp_str:
        try:
            dt = pd.to_datetime(timestamp_str)
        except Exception:
            dt = datetime.now()
    else:
        dt = datetime.now()

    hour = dt.hour
    day_of_week = dt.weekday()  # 0=Monday … 6=Sunday
    is_weekend = 1 if day_of_week >= 5 else 0

    return {
        "hour": hour,
        "day_of_week": day_of_week,
        "is_weekend": is_weekend,
        "lighting_score": float(infra["lighting_score"]),
        "cctv_score": float(infra["cctv_score"]),
        "transport_score": float(infra["transport_score"]),
        "police_presence": float(infra["police_presence"]),
        "lag_1_incidents": lag_1,
        "lag_7_incidents": lag_7,
        "rolling_7d_incidents": rolling_7d,
        "spatial_lag_incidents": spatial_lag,
        "incident_count": incident_count,
    }


# ---------------------------------------------------------------------------
# Lifespan — load all data & models at startup
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    data_dir = os.path.join(os.path.dirname(__file__), "../../data")
    artifact_dir = os.path.join(os.path.dirname(__file__), "../../artifacts")

    # Load ML models and engines dynamically when the server starts
    model_path = os.path.join(artifact_dir, "hotspot_model.pkl")
    try:
        models["hotspot_model"] = HotspotModel(model_path)
        print(f"Initialized hotspot model with path: {model_path}")

        # Initialize Explainer
        models["explainer"] = RiskExplainer(models["hotspot_model"])
        print("Initialized SHAP Explainer")

        # Initialize WSI Engine
        models["wsi_engine"] = WSIEngine()
        print("Initialized WSI Engine")

        # ------------------------------------------------------------------
        # Load data files
        # ------------------------------------------------------------------
        infra_path = os.path.join(data_dir, "infra_scores.csv")
        models["infra_scores"] = pd.read_csv(infra_path)
        print(f"Loaded infra_scores: {len(models['infra_scores'])} wards")

        # Load model_features.csv and keep only the latest row per ward
        features_path = os.path.join(data_dir, "model_features.csv")
        all_features = pd.read_csv(features_path)
        all_features["timestamp"] = pd.to_datetime(all_features["timestamp"])
        all_features.sort_values("timestamp", inplace=True)
        models["latest_features"] = all_features.drop_duplicates("ward_id", keep="last").reset_index(drop=True)
        print(f"Loaded latest features for {len(models['latest_features'])} wards")

        # Load GeoJSON with geopandas
        geojson_path = os.path.join(data_dir, "processed_wards.geojson")
        gdf = gpd.read_file(geojson_path)
        models["wards_gdf"] = gdf
        print(f"Loaded wards GeoJSON: {len(gdf)} wards")

        # Build a ward_id → ward_name lookup.
        #
        # IMPORTANT: `ward_id` (KMC-1, KMC-2, ...) is assigned sequentially in
        # feature order and does NOT match the real KMC ward number. The real
        # ward number lives in the `WARD` property, and our curated name map is
        # keyed by real ward number. So we must resolve the display name via
        # `WARD`, otherwise every polygon shows a name from the wrong part of
        # the city (e.g. "Belgachia" appearing next to Behala).
        ward_names = {}
        for _, row in gdf.iterrows():
            wid = row.get("ward_id", "")
            real_ward = row.get("WARD", None)
            ward_names[wid] = get_ward_name(f"KMC-{real_ward}") if real_ward is not None else get_ward_name(wid)
        models["ward_names"] = ward_names

        # ------------------------------------------------------------------
        # Precompute a RELATIVE Women's Safety Index across every ward.
        #
        # Computing WSI per-request in isolation makes every ward look the
        # same (~55-70) because a geometric mean of mid-range factors is very
        # flat. Instead we compute all wards together at startup and normalize
        # into a relative index (OECD composite-indicator practice) so genuine
        # differences between wards are visible on the dashboard.
        #
        # `community_reports` is derived from real per-ward incident volume in
        # the synthetic data instead of a hard-coded 0.5, so it actually varies.
        # ------------------------------------------------------------------
        try:
            wsi_engine: WSIEngine = models["wsi_engine"]
            infra_df: pd.DataFrame = models["infra_scores"]
            latest_df: pd.DataFrame = models["latest_features"]
            hotspot_model: HotspotModel = models["hotspot_model"]

            # Per-ward total incident volume → community-reports proxy.
            # More reported incidents => lower "safety" contribution.
            feats_all = pd.read_csv(features_path)
            totals = feats_all.groupby("ward_id")["incident_count"].sum()
            t_lo, t_hi = float(totals.min()), float(totals.max())

            ward_components = {}
            for _, irow in infra_df.iterrows():
                wid = irow["ward_id"]
                # crime_rate component from the model prediction (higher = safer)
                try:
                    feats = _build_features(wid)
                    pred = hotspot_model.predict(feats)
                    crime_component = max(0.01, 1.0 - pred["risk_score"] / 100.0)
                except Exception:
                    crime_component = 0.5

                # community_reports: invert normalized incident volume
                total = float(totals.get(wid, 0.0))
                if t_hi > t_lo:
                    community = 1.0 - (total - t_lo) / (t_hi - t_lo)
                else:
                    community = 0.5
                community = max(0.01, min(1.0, community))

                ward_components[wid] = {
                    "crime_rate": round(crime_component, 4),
                    "police_presence": float(irow["police_presence"]),
                    "street_lighting": float(irow["lighting_score"]),
                    "public_transport": float(irow["transport_score"]),
                    "community_reports": round(community, 4),
                    "cctv_coverage": float(irow["cctv_score"]),
                }

            models["wsi_components"] = ward_components
            models["wsi_relative"] = wsi_engine.compute_all(ward_components)
            print(f"Precomputed relative WSI for {len(models['wsi_relative'])} wards")
        except Exception as e:
            print(f"WSI precompute failed (will fall back to per-request): {e}")
            models["wsi_components"] = {}
            models["wsi_relative"] = {}

    except Exception as e:
        print(f"Error loading models: {e}")
        import traceback
        traceback.print_exc()

    yield

    # Cleanup
    models.clear()

app = FastAPI(
    title="SafeHer AI Predictive Analytics API",
    description="API for forecasting safety risks, computing WSI, and generating explainable insights.",
    version="1.0.0",
    lifespan=lifespan
)

from fastapi.middleware.cors import CORSMiddleware
# Allow the Vercel frontend (any origin) to call this API. We do NOT use cookies
# / credentials, so a wildcard origin is safe here. Note: allow_origins=["*"]
# together with allow_credentials=True is rejected by browsers, so credentials
# are disabled deliberately.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
async def health():
    """Lightweight health/readiness probe used by the HF Space landing page."""
    return {
        "status": "ok",
        "models_loaded": bool(models.get("hotspot_model") is not None),
        "wards": len(models.get("ward_names", {})),
        "wsi_precomputed": len(models.get("wsi_relative", {})),
    }

# ---------------------------------------------------------------------------
# B3 FIX — /hotspot/predict with REAL per-ward features
# ---------------------------------------------------------------------------

@app.post("/api/v1/hotspot/predict", response_model=HotspotPredictResponse)
async def predict_hotspot(request: HotspotPredictRequest):
    hotspot_model = models.get("hotspot_model")
    if hotspot_model is None:
        raise HTTPException(status_code=503, detail="Hotspot model not loaded")

    features = _build_features(request.ward_id, request.timestamp)
    prediction = hotspot_model.predict(features)

    return HotspotPredictResponse(
        ward_id=request.ward_id,
        risk_score=prediction["risk_score"],
        expected_incident_count=prediction["expected_incident_count"],
        structural_zero_probability=prediction["structural_zero_probability"],
        confidence_interval=prediction["confidence_interval"],
        data_provenance=prediction["data_provenance"]
    )

# ---------------------------------------------------------------------------
# B1 FIX — /forecast with REAL predictions for ALL wards
# ---------------------------------------------------------------------------

def _horizon_to_datetime(horizon: str) -> datetime:
    """Convert a human-readable horizon string to a target datetime."""
    now = datetime.now()
    h = horizon.lower().strip()
    if h in ("tonight", "night"):
        return now.replace(hour=22, minute=0, second=0, microsecond=0)
    elif h in ("tomorrow", "tomorrow_morning"):
        from datetime import timedelta
        tomorrow = now + timedelta(days=1)
        return tomorrow.replace(hour=8, minute=0, second=0, microsecond=0)
    elif h in ("this_week", "week"):
        from datetime import timedelta
        return now + timedelta(days=3)
    else:
        # Default: tonight
        return now.replace(hour=22, minute=0, second=0, microsecond=0)


@app.get("/api/v1/forecast", response_model=ForecastListResponse)
async def get_forecast(horizon: str = "tonight", area: Optional[str] = None):
    hotspot_model = models.get("hotspot_model")
    if hotspot_model is None:
        raise HTTPException(status_code=503, detail="Hotspot model not loaded")

    infra_df: pd.DataFrame = models["infra_scores"]
    ward_names: dict = models.get("ward_names", {})
    target_dt = _horizon_to_datetime(horizon)
    ts_str = target_dt.isoformat()

    results = []
    for _, row in infra_df.iterrows():
        ward_id = row["ward_id"]
        if area and area.lower() not in ward_id.lower():
            continue
        try:
            features = _build_features(ward_id, ts_str)
            prediction = hotspot_model.predict(features)
            results.append({
                "ward_id": ward_id,
                "risk_score": prediction["risk_score"],
                "expected_incident_count": prediction["expected_incident_count"],
            })
        except Exception:
            continue

    # Sort by risk_score descending
    results.sort(key=lambda x: x["risk_score"], reverse=True)

    # Return top 20
    top = results[:20]
    forecasts = [
        ForecastResponse(
            ward_id=r["ward_id"],
            risk_score=r["risk_score"],
            rank=i + 1,
            ward_name=ward_names.get(r["ward_id"], r["ward_id"])
        )
        for i, r in enumerate(top)
    ]

    return ForecastListResponse(forecasts=forecasts)

# ---------------------------------------------------------------------------
# B2 FIX — /wsi/{ward_id} with REAL per-ward components
# ---------------------------------------------------------------------------

@app.get("/api/v1/wsi/{ward_id}", response_model=WSIResponse)
async def get_wsi(ward_id: str):
    wsi_engine = models.get("wsi_engine")
    if wsi_engine is None:
        raise HTTPException(status_code=503, detail="WSI engine not loaded")

    # Prefer the precomputed relative index + real per-ward components built
    # at startup. This gives a WSI that genuinely varies across the city
    # instead of the flat ~55-70 band a per-request geometric mean produces.
    precomputed_components: dict = models.get("wsi_components", {})
    relative_scores: dict = models.get("wsi_relative", {})

    if ward_id in precomputed_components:
        components = precomputed_components[ward_id]
        score = relative_scores.get(ward_id, wsi_engine.compute_wsi(components))
    else:
        # Fallback path (ward not in precomputed set): compute on the fly.
        infra_df: pd.DataFrame = models["infra_scores"]
        infra_row = infra_df.loc[infra_df["ward_id"] == ward_id]
        if infra_row.empty:
            raise HTTPException(status_code=404, detail=f"Ward {ward_id} not found")
        infra = infra_row.iloc[0]

        hotspot_model = models.get("hotspot_model")
        crime_rate_component = 0.5
        if hotspot_model is not None:
            try:
                features = _build_features(ward_id)
                prediction = hotspot_model.predict(features)
                crime_rate_component = max(0.01, 1.0 - prediction["risk_score"] / 100.0)
            except Exception:
                crime_rate_component = 0.5

        components = {
            "crime_rate": round(crime_rate_component, 4),
            "police_presence": float(infra["police_presence"]),
            "street_lighting": float(infra["lighting_score"]),
            "public_transport": float(infra["transport_score"]),
            "community_reports": 0.5,
            "cctv_coverage": float(infra["cctv_score"]),
        }
        score = wsi_engine.compute_wsi(components)

    return WSIResponse(
        ward_id=ward_id,
        timestamp=datetime.now().isoformat(),
        wsi_score=score,
        component_breakdown=WSIComponentBreakdown(**components)
    )

# ---------------------------------------------------------------------------
# B4 FIX — /explain with REAL per-ward features
# ---------------------------------------------------------------------------

@app.post("/api/v1/explain", response_model=ExplainResponse)
async def explain_risk(request: ExplainRequest):
    explainer = models.get("explainer")

    features = _build_features(request.ward_id, request.timestamp)

    if explainer:
        explanation = explainer.explain(features)
        return ExplainResponse(
            ward_id=request.ward_id,
            timestamp=request.timestamp,
            global_summary=explanation["global_summary"],
            local_explanation=explanation["local_explanation"],
            shap_attributions=[SHAPAttribution(**attr) for attr in explanation["shap_attributions"]]
        )
    else:
        # Fallback
        return ExplainResponse(
            ward_id=request.ward_id,
            timestamp=request.timestamp,
            global_summary="Feature attributions unavailable.",
            local_explanation="Cannot explain risk score.",
            shap_attributions=[]
        )

# ---------------------------------------------------------------------------
# D1 — GET /api/v1/wards (GeoJSON FeatureCollection of all wards)
# ---------------------------------------------------------------------------

@app.get("/api/v1/wards")
async def get_wards():
    """Return all ward polygons as a GeoJSON FeatureCollection with centroid."""
    gdf: gpd.GeoDataFrame = models.get("wards_gdf")
    if gdf is None:
        raise HTTPException(status_code=503, detail="Ward geometries not loaded")

    # Add centroid coordinates
    gdf_copy = gdf.copy()
    centroids = gdf_copy.geometry.centroid
    gdf_copy["centroid_lat"] = centroids.y
    gdf_copy["centroid_lng"] = centroids.x

    # Use curated ward names from our mapping
    ward_names: dict = models.get("ward_names", {})
    gdf_copy["ward_name"] = gdf_copy["ward_id"].map(lambda wid: ward_names.get(wid, wid))
    if "WARD" in gdf_copy.columns:
        gdf_copy = gdf_copy.drop(columns=["WARD"])

    geojson_str = gdf_copy.to_json()
    geojson_dict = json.loads(geojson_str)
    return JSONResponse(content=geojson_dict)

# ---------------------------------------------------------------------------
# D2 — GET /api/v1/forecast/geojson  (wards + risk scores for choropleth)
# ---------------------------------------------------------------------------

@app.get("/api/v1/forecast/geojson")
async def get_forecast_geojson(horizon: str = "tonight"):
    """
    Return a GeoJSON FeatureCollection where each feature has ward geometry
    plus risk_score and expected_incident_count in its properties.
    """
    hotspot_model = models.get("hotspot_model")
    gdf: gpd.GeoDataFrame = models.get("wards_gdf")
    if hotspot_model is None or gdf is None:
        raise HTTPException(status_code=503, detail="Models or ward geometries not loaded")

    infra_df: pd.DataFrame = models["infra_scores"]
    target_dt = _horizon_to_datetime(horizon)
    ts_str = target_dt.isoformat()

    # Compute predictions per ward
    risk_map = {}
    for _, row in infra_df.iterrows():
        ward_id = row["ward_id"]
        try:
            features = _build_features(ward_id, ts_str)
            prediction = hotspot_model.predict(features)
            risk_map[ward_id] = {
                "risk_score": prediction["risk_score"],
                "expected_incident_count": prediction["expected_incident_count"],
            }
        except Exception:
            risk_map[ward_id] = {"risk_score": 0.0, "expected_incident_count": 0.0}

    # Merge risk scores into GeoDataFrame
    gdf_copy = gdf.copy()
    gdf_copy["risk_score"] = gdf_copy["ward_id"].map(lambda wid: risk_map.get(wid, {}).get("risk_score", 0.0))
    gdf_copy["expected_incident_count"] = gdf_copy["ward_id"].map(lambda wid: risk_map.get(wid, {}).get("expected_incident_count", 0.0))

    # Use curated ward names from our mapping
    ward_names: dict = models.get("ward_names", {})
    gdf_copy["ward_name"] = gdf_copy["ward_id"].map(lambda wid: ward_names.get(wid, wid))
    if "WARD" in gdf_copy.columns:
        gdf_copy = gdf_copy.drop(columns=["WARD"])

    geojson_str = gdf_copy.to_json()
    geojson_dict = json.loads(geojson_str)
    return JSONResponse(content=geojson_dict)

# ---------------------------------------------------------------------------
# Community report (unchanged)
# ---------------------------------------------------------------------------

@app.post("/api/v1/community-report", response_model=CommunityReportResponse)
async def submit_report(request: CommunityReportRequest):
    return CommunityReportResponse(
        report_id="rep-12345",
        status="success",
        message="Community report submitted successfully."
    )

# ---------------------------------------------------------------------------
# LLM Assistant (unchanged)
# ---------------------------------------------------------------------------

@app.post("/api/v1/assistant/query", response_model=AssistantResponse)
async def assistant_query(request: AssistantRequest):
    response = query_assistant(request.query, request.context or "")
    if response.route_confidence_score < 0.6:
        response.answer = "I'm not confident about this, please verify. " + response.answer
    return response
