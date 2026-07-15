from pydantic import BaseModel
from typing import List, Optional
from ..llm.schemas import AssistantRequest, AssistantResponse

# 1. Hotspot Predict
class HotspotPredictRequest(BaseModel):
    ward_id: str
    timestamp: str
    horizon: str

class HotspotPredictResponse(BaseModel):
    ward_id: str
    risk_score: float
    expected_incident_count: float
    structural_zero_probability: float
    confidence_interval: List[float]
    data_provenance: str = "modeled"

# 2. Forecast
class ForecastResponse(BaseModel):
    ward_id: str
    risk_score: float
    rank: int
    ward_name: str = ""

class ForecastListResponse(BaseModel):
    forecasts: List[ForecastResponse]

# 3. WSI
class WSIComponentBreakdown(BaseModel):
    crime_rate: float
    police_presence: float
    street_lighting: float
    public_transport: float
    community_reports: float
    cctv_coverage: float

class WSIResponse(BaseModel):
    ward_id: str
    timestamp: str
    wsi_score: float
    component_breakdown: WSIComponentBreakdown

# 4. Explain
class ExplainRequest(BaseModel):
    ward_id: str
    timestamp: str

class SHAPAttribution(BaseModel):
    feature: str
    value: float
    contribution: float

class ExplainResponse(BaseModel):
    ward_id: str
    timestamp: str
    global_summary: str
    local_explanation: str
    shap_attributions: List[SHAPAttribution]

# 5. Community Report
class CommunityReportRequest(BaseModel):
    ward_id: str
    lat: float
    lng: float
    category: str
    description: str

class CommunityReportResponse(BaseModel):
    report_id: str
    status: str
    message: str
