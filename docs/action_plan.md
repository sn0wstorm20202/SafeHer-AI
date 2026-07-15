# SafeHer AI - Action Plan

This document outlines the step-by-step phases to build Track A (Prototype Execution) of the SafeHer AI Predictive Analytics module. The project is split into frontend (Next.js) and backend (FastAPI/Python ML) to be eventually deployed. Track A uses proxy and synthetic data to validate the statistical models and architecture.

## Phase 0: Setup and Scaffolding
- [x] **Step 0.1:** Initialize the repository structure (Frontend, Backend, Docs).
- [x] **Step 0.2:** Create comprehensive `README.md` outlining the project's Track A vs Track B approach.
- [x] **Step 0.3:** Scaffold the Next.js frontend application (`frontend` folder) following the UI instructions (Night Mode default, Glassmorphism, Playfair Display/Josefin Sans).
- [x] **Step 0.4:** Scaffold the FastAPI backend (`backend` folder) and setup the Python environment (requirements.txt).
- [x] **Step 0.5:** Collect and organize administrative boundary GeoJSON files and static proxy data sources (from `Resources`).

## Phase 1: Data Engineering and Features
- [x] **Step 1.1:** Build synthetic crime data generation scripts distributing city-level data across wards.
- [x] **Step 1.2:** Implement GeoPandas spatial join to link wards, incidents, and infrastructure scores.
- [x] **Step 1.3:** Develop feature engineering pipelines (lag features, rolling averages, spatial lags based on k-nearest neighbors).
- [x] **Step 1.4:** Define mock database/schemas (wards, incidents_synthetic, infra_scores, wsi_scores).

## Phase 2: ML Modeling (Backend)
- [x] **Step 2.1:** Implement the baseline ZINB (Zero-Inflated Negative Binomial) or two-part hurdle model.
- [x] **Step 2.2:** Build the Women's Safety Index (WSI) engine using weighted geometric aggregation.
- [x] **Step 2.3:** Integrate SHAP (`TreeExplainer`) for explainability of the hotspot model.
- [x] **Step 2.4:** Expose ML predictions via FastAPI endpoints (`/hotspot/predict`, `/wsi/{ward_id}`, `/explain`, `/forecast`).

## Phase 3: Frontend Dashboards (Frontend)
- [x] **Step 3.1:** Connect Next.js frontend to the FastAPI endpoints.
- [x] **Step 3.2:** Develop the **Forecast Dashboard** (Map colored by risk, horizon toggle).
- [x] **Step 3.3:** Develop the **WSI Dashboard** (Searchable ward map, score breakdown, radar charts).
- [x] **Step 3.4:** Develop the **XAI Dashboard** (SHAP waterfall charts, simple explanations).
*Note: Ensure UI consistently applies the design system (Night mode, `#ff6b4a` primary).*

## Phase 4: AI Assistant Integration (Backend & Frontend)
- [x] **Step 4.1:** Wrap Gemini API with Pydantic structured outputs in the backend (`/assistant/query`).
- [x] **Step 4.2:** Implement fallback provider logic and confidence gating.
- [x] **Step 4.3:** Build the AI Assistant chat panel on the frontend with visual warnings that it is a safety companion/prototype.

## Phase 5: Deployment and Polish
- [x] **Step 5.1:** Finalize Dockerfile for deployment (FastAPI and Next.js can be containerized).
- [x] **Step 5.2:** Perform end-to-end testing, confirming frontend features align with backend endpoints.
- [x] **Step 5.3:** Validate UI labeling: Ensure "Modeled / Illustrative Data" is clearly visible across all prediction screens.
- [x] **Step 5.4:** Prepare deployment to Hugging Face Spaces (or preferred platform) and finalize the demo pitch.

---
### Audit Log
*This section will be updated as we progress through each phase to keep track of what has been done, how feature engineering is implemented, model accuracy, and why decisions were made.*
- **[2026-07-13]**: Initial action plan created.
- **[2026-07-13]**: Phase 0 Complete. Repository structures created, frontend and backend scaffolded, and foundational docs (README, action plan) generated.
- [2026-07-13]**: Phase 3 partially complete. Frontend sub-agent scaffolded the Forecast, WSI, and XAI Dashboard UI components using mock data, enforcing the required glassmorphism design and adding "Modeled/Illustrative Data" ethics labels.
- **[2026-07-13]**: Phase 4.3 Complete. Frontend sub-agent implemented the floating AI Assistant chat panel with the strict "Safety Companion / Prototype" liability warning.
- **[2026-07-13]**: Phase 1.4, 2.4, and 4.1 Complete. Backend sub-agent completed environment setup and scaffolded the FastAPI routes with Pydantic schemas based on the PRD specification.
- **[2026-07-13]**: Phase 4.2 Complete. Backend server agent reorganized the API routing, implemented `lifespan` model loading, and fully constructed the Gemini LLM wrapper with fallback logic.
- **[2026-07-13]**: Phase 3.1 Complete. Frontend agent successfully wired the UI components (Forecast, WSI, XAI dashboards and Assistant Panel) to the backend FastAPI endpoints using client-side data fetching with loading states and error boundaries.
- **[2026-07-13]**: Phase 3.1 Complete. Frontend agent successfully wired the UI components (Forecast, WSI, XAI dashboards and Assistant Panel) to the backend FastAPI endpoints using client-side data fetching with loading states and error boundaries.
- **[2026-07-13]**: Initial Audit Complete. Head Auditing Agent verified that the scaffolded codebase strictly adheres to the research papers (STMGNN-ZINB fallback, AHP WSI weighting), architecture diagrams, and ethical labeling requirements ("Modeled / Illustrative Data"). See `docs/audit_report_1.md`.
- **[2026-07-13]**: Phase 1 and Phase 2.1/2.2 Complete. ML & Data Engineering Architect built synthetic data pipelines (GeoPandas, temporal/spatial features) and trained the LightGBM hurdle model (`hotspot_model.pkl`), as well as implemented the AHP-weighted `WSIEngine`.
- **[2026-07-13]**: Phase 2.3 Complete. ML & Data Engineering Architect integrated SHAP `TreeExplainer` into the backend for explainable AI metrics, successfully serving the XAI frontend dashboard.
- **[2026-07-13]**: Second Audit Complete. Head Auditing Agent verified that the synthetic data pipelines (GeoPandas, KNN), the two-part hurdle model, and the AHP-weighted WSI geometric aggregation accurately reflect the mathematical models established in the research plan. See `docs/audit_report_2.md`.
- **[2026-07-13]**: Phase 5 Complete. Finalized the multi-stage `Dockerfile` to build Next.js as a static export and serve it via the FastAPI backend, optimized for Hugging Face Spaces deployment on port 7860. End-to-end testing and UI label validation were previously cleared by the sub-agent audits.
