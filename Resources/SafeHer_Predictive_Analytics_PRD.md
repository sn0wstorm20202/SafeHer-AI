# SafeHer AI — Predictive AI & Analytics Module
### Product Requirements Document

| | |
|---|---|
| **Module** | Predictive AI & Analytics |
| **Prepared as** | Senior Architecture / Product Review |
| **Date** | 13 July 2026 |
| **Target deployment** | Hugging Face Spaces (Docker SDK) |
| **Status** | Draft v1.0 — ready for team build |

---

## Contents
1. [Independent Review of the Research Report](#part-1)
2. [Product Requirements](#part-2)
3. [System Architecture](#part-3)
4. [Data Strategy](#part-4)
5. [ML Model Specification](#part-5)
6. [API Specification](#part-6)
7. [Dashboard Specification](#part-7)
8. [AI Assistant / LLM Layer](#part-8)
9. [Hugging Face Spaces Deployment Guide](#part-9)
10. [Implementation Roadmap](#part-10)
11. [Risks & Mitigations](#part-11)
12. [Appendix: Repo Structure](#part-12)

---

<a id="part-1"></a>
## Part 1 — Independent Review of the Research Report

You asked me to analyse the report before building on it, so I verified its central technical claims rather than taking the citations at face value. Here's the honest read.

### 1.1 What the report gets right

| Claim | Verdict |
|---|---|
| ZINB (Zero-Inflated Negative Binomial) is the right distribution for sparse, zero-heavy crime counts | **Correct.** This is standard practice in count-data modeling and directly applicable here. |
| STMGNN-ZINB is a real, citable framework | **Correct — I was skeptical and checked.** This is a genuine August 2024 paper by Zepu Wang et al. (arXiv 2408.04193, also published at IEEE), not a fabricated name. |
| OECD Composite Indicator Handbook + AHP for the WSI | **Correct.** This is the actual gold-standard methodology for building indices like this — the report didn't invent it. |
| SHAP for explainability, GeoPandas + Folium for GeoXAI | **Correct and genuinely the right tool choices.** SHAP has strong theoretical guarantees; GeoPandas/Folium is a standard, working combination. |
| Pydantic AI structured outputs, Gemini JSON schema support | **Correct and easy to implement.** Worth keeping even in a minimal build. |

The report's *taste* in techniques is good. The problem is entirely in the gap between **what these techniques require to run** and **what's actually accessible to a small team building for Kolkata on a short timeline.**

### 1.2 What will break in practice

**a) The STMGNN-ZINB paper was never validated on data like what's proposed here.**
I read the actual paper. Its experiments use New York City and Chicago crime data, gridded into 3km × 3km cells (256 regions for NYC, 168 for Chicago) — sourced from those cities' official, block-level, continuously-updated open crime portals (NYC Open Data, Chicago's CLEAR system). Building this exact architecture is a legitimate 2024 research contribution — meaning implementing it from a paper description, with no confirmed public reference code, is a multi-month research-engineering effort even *with* Chicago-quality data. It is not a two-to-three-week build.

**b) The Kolkata-granular crime data the whole pipeline depends on does not appear to exist in public form.**
I checked. Every comparable Indian crime dataset I could find on Kaggle and elsewhere — including datasets from the same publishing pattern as the one cited — is sourced from NCRB (National Crime Records Bureau) at **state or district level**, not ward or street level. There is no Kolkata equivalent of Chicago's CLEAR portal or NYC Open Data. This is the single biggest risk in the report: the entire hotspot-prediction pipeline is designed around data granularity that isn't publicly available for Kolkata.

**c) The "real-time NKDA / Nirbhaya API feeds" don't appear to exist either.**
NKDA's public data footprint (on data.gov.in and its own site) is static administrative catalogs — population counts, open-space listings, tender notices. I found no evidence of a live API exposing LoRaWAN street-light status or CCTV operational state. The report describes these as things the system "ingests dynamically" — in reality they'd have to be manually sourced, estimated, or simulated.

**d) The AHP weighting process assumes access to people the team won't have.**
"Senior Kolkata police officers" and "urban planners" doing structured pairwise comparisons is a real methodology, but it's not something a student/hackathon team can convene on a deadline. Worth noting too: the report's own example AHP table only weights 4 of the 6 factors the deliverables actually ask for (it's missing public transport availability and community reports).

**e) The "life-critical" framing is a liability, not a strength, at this stage.**
Describing chatbot fallback logic and an "Emergency Evidence Vault" in the same terms as production emergency-response infrastructure invites exactly the kind of scrutiny ("so if this fails, someone doesn't get help?") that a prototype can't yet withstand. This should be reframed — see §11.

### 1.3 Verdict and recommended strategy

None of this means throw the report away — it means **use it as a vision document, not a literal build spec.** The rest of this PRD splits everything into two tracks:

- **Track A (build now):** Right-sized versions of the same techniques — same statistical honesty (ZINB), same explainability (SHAP), same index rigor (weighted composite aggregation) — running on data that's actually obtainable, deployable on Hugging Face Spaces within a realistic timeline.
- **Track B (stated roadmap, not built):** The full STMGNN-ZINB replication, live municipal data integration, and formal AHP expert panel — presented honestly as future work contingent on institutional data access. This is a legitimate and genuinely strong thing to show judges: it demonstrates you understand what production-grade would require, without pretending you've already built it.

This PRD specifies Track A in implementation detail and documents Track B as scoped future work.

---

<a id="part-2"></a>
## Part 2 — Product Requirements

### 2.1 Problem & Goals
Build the Predictive AI & Analytics module of SafeHer AI: a system that forecasts area-level safety risk across time horizons, computes an explainable Women's Safety Index, and surfaces both through dashboards and a conversational assistant — deployed as a working, judge-testable demo on Hugging Face Spaces.

### 2.2 Users
| Persona | Need |
|---|---|
| End user (resident/commuter) | "Is this area safe right now / tonight / this weekend, and why?" |
| Community reporter | Submit a hazard report (broken light, unsafe spot) that visibly affects the map |
| Judge / evaluator | Understand the system's reasoning and technical depth in minutes, with visuals |
| (Future) Municipal/police viewer | Aggregate dashboard view — **out of scope for Track A** |

### 2.3 Scope

| In scope (Track A — build) | Out of scope (Track B — roadmap only) |
|---|---|
| Ward-level risk scoring using a hurdle/ZINB model on proxy + synthetic data, clearly labeled | Full STMGNN-ZINB graph neural network |
| Composite WSI with documented, adjustable weights | Live AHP expert panel |
| SHAP-based explainability dashboard | Custom GeoXAI research pipeline beyond SHAP + Folium |
| Community report submission (in-memory/session or lightweight persisted store) | Verified real-time NKDA/Nirbhaya integration |
| Single-provider LLM assistant with basic fallback + Pydantic validation | Multi-provider LLM gateway with circuit breakers |
| Deployment on HF Spaces (Docker) | Production emergency-response infrastructure |

### 2.4 Success metrics (for a working demo)
- All 4 deliverables (Crime Prediction API, WSI Dashboard, Forecast Dashboard, XAI Dashboard) functional and deployed at a public HF Spaces URL.
- Every prediction traceable to a SHAP explanation a non-technical judge can read in under 10 seconds.
- Data provenance disclosed in-app (no ambiguity about what's real vs. modeled).
- Cold-start latency on free CPU tier under ~10s for any dashboard interaction.

---

<a id="part-3"></a>
## Part 3 — System Architecture

```mermaid
flowchart TB
    subgraph SRC["Layer 1 - Data Sources (Phase 1: proxy/synthetic, labeled)"]
        A1["NCRB/Kaggle crime data<br/>state-district level"]
        A2["KMC Ward + Police<br/>boundary GeoJSON (DataMeet)"]
        A3["Manually-curated lighting<br/>/ CCTV proxy score"]
        A4["Weather API"]
        A5["Festival calendar"]
        A6["Community reports<br/>(user submitted)"]
    end

    subgraph ENG["Layer 2 - Data Engineering"]
        B1["GeoPandas spatial join<br/>ward to police station"]
        B2["Feature engineering<br/>lags, rolling avg, spatial lag"]
    end

    subgraph ML["Layer 3 - ML and Scoring"]
        C1["Hotspot model<br/>Hurdle GBM / ZINB regression"]
        C2["WSI engine<br/>weighted geometric aggregation"]
        C3["SHAP TreeExplainer"]
    end

    subgraph API["Layer 4 - API (FastAPI, in Docker)"]
        D1["hotspot/predict"]
        D2["wsi/ward"]
        D3["forecast"]
        D4["explain"]
        D5["community-report"]
    end

    subgraph UI["Layer 5 - Streamlit dashboards on HF Spaces"]
        E1["Forecast dashboard"]
        E2["WSI dashboard"]
        E3["XAI dashboard - Folium map"]
        E4["AI assistant panel"]
    end

    subgraph LLMX["Layer 6 - LLM assistant"]
        F1["Gemini - primary"]
        F2["Fallback provider"]
        F3["Pydantic schema validator"]
    end

    SRC --> ENG --> ML --> API --> UI
    A6 -.demo feedback loop.-> B2
    E4 --> F1
    F1 -. on failure .-> F2
    F1 --> F3
    F2 --> F3
    F3 --> E4
```
*(Full-size version: `SafeHer_System_Architecture.mermaid`)*

### 3.1 Component breakdown

| Layer | Responsibility | Tech |
|---|---|---|
| Data Sources | Raw inputs, clearly tagged real vs. proxy | CSV/GeoJSON, static files |
| Data Engineering | Spatial joins, feature builds | GeoPandas, pandas |
| ML & Scoring | Hotspot prediction, WSI, explainability | scikit-learn, LightGBM, statsmodels, SHAP |
| API | Stable contract for the frontend and any external consumer | FastAPI |
| Presentation | The 3 required dashboards | Streamlit, Folium, Plotly |
| LLM Assistant | Conversational Q&A, structured outputs | Gemini API, Pydantic |

### 3.2 Tech stack summary

| Concern | Choice | Why |
|---|---|---|
| Backend/API | FastAPI | Async, typed, plays well with Pydantic |
| Frontend | Streamlit | Fastest path to 3 data-heavy dashboards; strong map/chart ecosystem |
| Geo | GeoPandas + Folium | Exactly what the report specifies, and it's genuinely the right choice |
| Modeling | scikit-learn / LightGBM / statsmodels | All CPU-friendly — critical for free-tier HF Spaces |
| Explainability | SHAP (`TreeExplainer`) | Fast on tree models, unlike `KernelExplainer` on a black-box GNN |
| Deployment | HF Spaces, **Docker SDK** | Most reliable, fully documented path; gives full control over the FastAPI + Streamlit combo |

---

<a id="part-4"></a>
## Part 4 — Data Strategy

### 4.1 Sources (Track A — realistic)

| Data | Realistic source | Granularity you'll actually get |
|---|---|---|
| Historical crime | NCRB/Kaggle open datasets | State/district — **must be redistributed to wards synthetically** |
| Ward & police boundaries | DataMeet Municipal Spatial Data (GitHub) | Genuine, ward-level polygons — this part of the report checks out |
| Lighting/CCTV | No live feed exists — build a manually-curated static score per ward from published news coverage of the Nirbhaya rollout | Approximate, static |
| Weather | Any public weather API (e.g. Open-Meteo, free, no key required) | Real-time, genuine |
| Festival calendar | Manually encoded (Durga Puja, Kali Puja, New Year's Eve, etc.) | Real, static |
| Community reports | Your own submission form | Real, but sparse at demo time — seed with a handful of illustrative entries |

### 4.2 Mandatory data-integrity rule
Because crime/safety data about real neighborhoods is sensitive, **every screen that shows a ward-level risk number must carry a visible "Modeled / Illustrative Data" label** wherever the underlying number is synthetically distributed rather than an official police figure. This isn't just good ethics — it's the honest and defensible answer if a judge asks "is this real data?", and it protects you from the far worse outcome of appearing to publish fabricated crime statistics about actual places as if authoritative.

### 4.3 Data schema (core tables)

```
wards
  ward_id (str, PK), ward_name, borough, geometry (polygon),
  population_density, centroid_lat, centroid_lng

incidents_synthetic
  incident_id (PK), ward_id (FK), timestamp, crime_category,
  source_flag ("modeled" | "reported")

infra_scores
  ward_id (FK), lighting_score (0-1), cctv_score (0-1),
  transport_score (0-1), last_updated

community_reports
  report_id (PK), ward_id (FK), lat, lng, category,
  description, timestamp, status

wsi_scores
  ward_id (FK), timestamp, wsi_score (0-100),
  component_breakdown (json)
```

---

<a id="part-5"></a>
## Part 5 — ML Model Specification

### 5.1 Crime hotspot / forecast model — right-sized

Keep the statistically correct piece of the report (ZINB) and drop the part that requires a research replication (the custom graph neural network).

- **Granularity:** ward (141 KMC wards) × time bucket (4-hour blocks) × day-type (weekday / weekend / festival)
- **Features:** lag-1/7/30-day incident counts, rolling averages, hour-of-day, day-of-week, festival flag, weather flag, lighting/CCTV proxy score, **spatial-lag feature** (mean of k-nearest-ward-neighbors' recent counts, computed from ward centroids via GeoPandas — this gives you a genuine "spatial" signal without needing a GNN)
- **Model, in order of preference:**
  1. `statsmodels.discrete.count_model.ZeroInflatedNegativeBinomialP` — directly matches the report's chosen distribution, and it's a documented library call, not a custom architecture. Caveat: ZINB MLE convergence can be finicky on very sparse panels — verify against current statsmodels docs when implementing.
  2. Fallback if convergence is unstable: a two-part **hurdle model** — LightGBM classifier for P(any incident) + LightGBM/Poisson regressor for count given nonzero. Mathematically equivalent in spirit to ZINB, much more robust to implement under time pressure.
- **Output:** expected incident count, P(structural zero), and a normalized 0–100 risk score with a confidence band derived from the negative binomial variance.

### 5.2 Women's Safety Index engine

The OECD 10-step process and AHP concept from the report are sound — what's unrealistic is *live expert elicitation*. Use literature-informed starting weights (extending the report's own 4-factor AHP table to all 6 required factors) and validate with whoever's actually available (professors, a safety NGO contact, senior students) instead of requiring police officials.

| Factor | Starting weight | Note |
|---|---|---|
| Crime rate (predicted) | 0.35 | Dominant signal, consistent with the report's own AHP output |
| Police presence | 0.20 | |
| Street lighting | 0.15 | |
| Public transport availability | 0.12 | New — the report's AHP table omitted this despite it being a deliverable |
| Community reports | 0.10 | New — weighted meaningfully as the most "live" signal, but capped to avoid noise dominance |
| CCTV coverage | 0.08 | |

Use **geometric aggregation** (not a simple weighted sum) exactly as the report recommends — this is genuinely the right call, since it correctly penalizes wards that are very bad on one dimension rather than letting a good score elsewhere mask it.

`WSI = 100 × Π(normalized_factor_i ^ weight_i)`

### 5.3 Explainability
`shap.TreeExplainer` on the LightGBM/hurdle model — fast enough to run live per-request on free CPU hardware. Produces both a global summary (what drives risk across Kolkata generally) and a local explanation (why *this* ward at *this* hour), matching both interpretability levels the deliverables ask for.

---

<a id="part-6"></a>
## Part 6 — API Specification

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/hotspot/predict` | POST | Ward/lat-lng + horizon → risk score, expected count, confidence interval |
| `/api/v1/forecast` | GET | `?horizon=weekend&area=alipore` → ranked list of ward forecasts |
| `/api/v1/wsi/{ward_id}` | GET | Current WSI + component breakdown for a ward |
| `/api/v1/explain` | POST | Ward + timestamp → SHAP feature attributions + plain-language summary |
| `/api/v1/community-report` | POST | Submit a hazard/incident report |
| `/api/v1/assistant/query` | POST | LLM-backed Q&A, Pydantic-validated response |

**Example — `POST /api/v1/hotspot/predict`**
```json
// Request
{ "ward_id": "KMC-63", "timestamp": "2026-07-18T22:00:00+05:30", "horizon": "tonight" }

// Response
{
  "ward_id": "KMC-63",
  "risk_score": 68.4,
  "expected_incident_count": 1.3,
  "structural_zero_probability": 0.22,
  "confidence_interval": [0.9, 1.9],
  "data_provenance": "modeled"
}
```

**Example — `POST /api/v1/assistant/query` response schema (Pydantic)**
```python
class AssistantResponse(BaseModel):
    answer: str
    needs_human_review: bool
    route_confidence_score: float = Field(ge=0.0, le=1.0)
    sources_used: list[str]
    assumptions: list[str]
```

---

<a id="part-7"></a>
## Part 7 — Dashboard Specification

| Dashboard | Key panels |
|---|---|
| **Forecast** | Ward/area selector · horizon toggle (tonight / tomorrow / weekend / festival) · choropleth colored by risk · top-10 highest-risk wards · trend sparkline |
| **WSI** | Searchable ward map · WSI score with component bar/radar breakdown · side-by-side comparison of two wards |
| **XAI** | Click a ward → SHAP waterfall chart · plain-language explanation panel (generated from SHAP values via the Pydantic-structured assistant) · global feature-importance summary |

All three share one Folium base map (via `streamlit-folium`) so judges see one consistent geography throughout.

---

<a id="part-8"></a>
## Part 8 — AI Assistant / LLM Layer

Keep what's genuinely good from the report — structured outputs — and simplify the infrastructure around it.

- **Provider:** Gemini as primary. Wrap the call in try/except with **one** fallback provider (rather than a full gateway with circuit breakers) — this covers the realistic failure mode (a single API hiccup during a demo) without building infra you won't need at this scale.
- **Structured output:** Keep the Pydantic `output_type` pattern from the report — it's low-effort and directly prevents the "chatbot returns prose instead of JSON and the map crashes" failure mode.
- **Confidence gating:** If `route_confidence_score` falls below a threshold (e.g. 0.6), don't act on it — show the user "I'm not confident about this, please verify" rather than a silent guess.
- **Framing:** Position this as a **safety information companion**, not an emergency-response system. Any SOS-style feature in the demo should be visibly marked as prototype-only. This is both more honest and more defensible under judge questioning (see §11).

---

<a id="part-9"></a>
## Part 9 — Hugging Face Spaces Deployment Guide

### 9.1 SDK choice
Use **Docker SDK** rather than relying on a top-level "Streamlit" picker — HF's own SDK reference lists `sdk: gradio | docker | static`, and Streamlit apps are documented as deployed via the Docker template. Docker also lets you run FastAPI and Streamlit together in one container. (Double-check the current "New Space" screen when you create it — if a direct Streamlit option is offered, it's a shortcut you can take instead of the Dockerfile below.)

### 9.2 `README.md` YAML front matter
```yaml
---
title: SafeHer AI Predictive Analytics
emoji: 🛡️
colorFrom: purple
colorTo: pink
sdk: docker
app_port: 8501
pinned: false
license: mit
---
```

### 9.3 `Dockerfile`
```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8501
CMD ["streamlit", "run", "app.py", "--server.port=8501", "--server.address=0.0.0.0"]
```

### 9.4 `requirements.txt` (starting point)
```
streamlit
streamlit-folium
folium
geopandas
pandas
numpy
scikit-learn
lightgbm
statsmodels
shap
fastapi
uvicorn
pydantic
google-generativeai
requests
```

### 9.5 Secrets
Set `GEMINI_API_KEY` (and your fallback provider's key) under **Settings → Variables and secrets** in the Space — never commit keys to the repo.

### 9.6 Hardware guidance
- Free **CPU Basic** (2 vCPU / 16GB RAM / ~50GB disk) is sufficient for **inference** of the lightweight models specified in Part 5.
- **Do not train on Spaces.** Train the hotspot model offline (Colab/Kaggle/local), export with `joblib`, and commit only the trained artifact (a few MB) to the repo.
- Free-tier Spaces sleep after 48 hours of inactivity and wake on the next visitor — wake it yourself a few minutes before any live demo/judging to avoid a cold-start delay in front of judges.

---

<a id="part-10"></a>
## Part 10 — Implementation Roadmap

```mermaid
gantt
    title SafeHer AI - Predictive Analytics Module Roadmap (Track A)
    dateFormat YYYY-MM-DD
    axisFormat %d %b

    section Phase 0 - Setup
    Repo and HF Space scaffold        :p0a, 2026-07-14, 2d
    Data sourcing and boundary files  :p0b, after p0a, 2d

    section Phase 1 - Data and Features
    Synthetic and proxy data build    :p1a, after p0b, 3d
    GeoPandas spatial join            :p1b, after p1a, 2d
    Feature engineering               :p1c, after p1b, 2d

    section Phase 2 - Modeling
    Baseline hurdle or ZINB model     :p2a, after p1c, 3d
    WSI weighted engine               :p2c, after p1c, 3d
    SHAP integration                  :p2d, after p2a, 2d

    section Phase 3 - Dashboards
    Forecast dashboard                :p3a, after p2a, 3d
    WSI dashboard with Folium map     :p3b, after p2c, 3d
    XAI dashboard                     :p3c, after p2d, 3d

    section Phase 4 - AI Assistant
    LLM wrapper and Pydantic schema   :p4a, after p3a, 2d
    Fallback and confidence gating    :p4b, after p4a, 2d

    section Phase 5 - Deploy and Polish
    HF Spaces Docker deployment       :p5a, after p3c, 1d
    End to end testing                :p5b, after p4b, 2d
    Demo script and pitch polish      :p5c, after p5b, 2d
```
*(Full-size version: `SafeHer_Implementation_Roadmap.mermaid`)* — roughly a 3-week build, adjust dates to your actual deadline.

---

<a id="part-11"></a>
## Part 11 — Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Presenting synthetic ward-level crime numbers as if official | Mandatory "Modeled / Illustrative Data" labeling everywhere (§4.2) |
| Pitching this as literally life-critical/emergency-response-grade invites scrutiny the prototype can't support | Reframe as a safety information companion; label SOS features as prototype-only (§8) |
| Full STMGNN-ZINB replication is not achievable in the available time | Track A/B split — build the right-sized version, present the full paper as scoped future work |
| AHP "expert panel" never actually happens | Use literature-informed default weights, validate with available stakeholders instead of requiring police officials |
| Free-tier HF Space is asleep when judges open it | Wake it manually a few minutes ahead of any live demo |
| ZINB model fails to converge on sparse synthetic data | Fall back to the two-part hurdle GBM (§5.1) |

---

<a id="part-12"></a>
## Appendix: Repo Structure

```
safeher-predictive-ai/
├── README.md                    # HF Spaces YAML front matter + overview
├── Dockerfile
├── requirements.txt
├── app.py                       # Streamlit entry point (page router)
├── pages/
│   ├── 1_Forecast_Dashboard.py
│   ├── 2_WSI_Dashboard.py
│   └── 3_XAI_Dashboard.py
├── src/
│   ├── data/
│   │   ├── loaders.py
│   │   ├── ward_boundaries.geojson
│   │   └── synthetic_data_builder.py
│   ├── models/
│   │   ├── hotspot_model.py         # load + predict
│   │   ├── train_hotspot_model.py   # offline training script (run locally, not on Spaces)
│   │   └── wsi_engine.py
│   ├── explainability/
│   │   └── shap_utils.py
│   ├── llm/
│   │   ├── assistant.py             # Gemini call + fallback wrapper
│   │   └── schemas.py               # Pydantic response models
│   └── api/
│       └── main.py                  # FastAPI app
├── artifacts/
│   └── hotspot_model.pkl            # pre-trained, committed model
└── .streamlit/
    └── config.toml
```


UI Instruction:

📢 **UI Design Guidelines (Follow Strictly)**

Please use **only** the design system below throughout the project to maintain a consistent UI.

🎨 **Themes**
• 🌙 Night Mode (Default)
• ☀️ Day Mode

🔤 **Fonts**
• Headings: **Playfair Display**
• Body: **Josefin Sans**

🌈 **Colors**
• Primary: `#ff6b4a`
• Hover: `#e6522f`
• Light: `#ffab8c`
• Gradient: `#ff6b4a → #ffb238`

🚦 **Status Colors**
🟢 Safe: `#2dd4bf` | 🟡 Warning: `#fbbf24` | 🔴 Danger: `#f43f5e`

🖥️ **Backgrounds**
🌙 Night: `#0a0e1a` + Dark Glass Panels
☀️ Day: `#f7f2ec` + Dark Glass Panels

📝 **Text Colors**
• Primary: `#f8fafc`
• Secondary: `rgba(248,250,252,0.72)`
• Muted: `rgba(248,250,252,0.44)`

✨ **UI Style:** Glassmorphism, smooth transitions, and subtle glow effects. Use only the predefined variables in `index.css`. **No custom fonts, colors, or themes.**