---
title: SafeHer AI
emoji: 🛡️
colorFrom: pink
colorTo: purple
sdk: gradio
sdk_version: 5.9.1
app_file: app.py
pinned: false
license: mit
short_description: Predictive women's safety analytics for Kolkata (backend API)
---

# SafeHer AI — Backend API

FastAPI backend for **SafeHer AI**, a predictive women's-safety analytics
prototype for Kolkata. It serves ward-level risk forecasting, an explainable
Women's Safety Index (WSI), SHAP attributions, and a safety-companion assistant.

- Interactive API docs: [`/docs`](/docs)
- Health check: [`/api/v1/health`](/api/v1/health)
- Status page (Gradio): [`/gradio`](/gradio)

The dashboards are served separately (Next.js on Vercel). All figures are
**modeled / illustrative** prototype data, not official statistics.

## Configuration

Set `GEMINI_API_KEY` as a **Space secret** to enable the assistant. Without it,
the assistant returns general safety guidance.
