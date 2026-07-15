---
title: SafeHer AI
emoji: 🛡️
colorFrom: pink
colorTo: purple
sdk: gradio
sdk_version: 5.9.1
app_file: space_app.py
pinned: false
license: mit
short_description: Predictive women's safety analytics for Kolkata (backend API)
---

# SafeHer AI

SafeHer AI is a predictive safety and analytics module for Kolkata. It forecasts area-level safety risks across different time horizons, computes an explainable Women's Safety Index (WSI), and surfaces insights through interactive dashboards and a conversational AI assistant.

This project is divided into two tracks as a strategy to build a robust prototype while presenting a clear enterprise vision:

### Track A: Prototype Execution (Current Build)
This track focuses on immediate deployment and validation. Due to the lack of granular, live public data (e.g., street-level crime records, live CCTV/lighting APIs), we use proxy data (like OpenStreetMap) and synthetic data (modeling city-level crime down to wards). This proves that the mathematical framework (ZINB, SHAP explainability) and fallback mechanisms work.

### Track B: The Enterprise Roadmap (Future Vision)
This track outlines the business development phase, establishing MoUs with Kolkata Police and NKDA to plug the predictive API directly into municipal intranets and live data feeds.

## Project Structure
- `backend/`: FastAPI backend containing the ML pipeline (ZINB hotspot model, WSI engine), AI Assistant integration, and data processing.
- `frontend/`: Next.js frontend featuring the Forecast, WSI, and XAI Dashboards with a dark-mode glassmorphism UI.
- `docs/`: Contains the action plan and audit logs mapping the progress of each phase.
- `Resources/`: Original research documents, business requirement documents, datasets, and architecture diagrams.

## Data Strategy
- We are using realistic ward boundaries from DataMeet and cross-referencing with official police boundaries.
- The crime predictions are based on statistical modeling over synthetic data to represent the workflow without compromising data ethics. **All modeled data is clearly labeled as such.**

## ML & AI Features
- **Hotspot Model:** Hurdle/ZINB model using `statsmodels` or `LightGBM` for area-level risk forecasting.
- **WSI Engine:** A Women's Safety Index calculated through weighted geometric aggregation.
- **Explainability:** `shap.TreeExplainer` providing plain-language and visual explanations for model predictions.
- **AI Assistant:** Gemini API integrated with Pydantic for structured outputs, acting as a safety information companion.

For detailed steps, refer to `docs/action_plan.md`.
