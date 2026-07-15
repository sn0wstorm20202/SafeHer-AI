"""
Hugging Face Space entry point — ZeroGPU-compliant Gradio app.

Why this file exists (and app.py is left untouched):
--------------------------------------------------------------------------
The Space runs on ZeroGPU hardware (the only server hardware available on
this free account). ZeroGPU has two hard requirements that a plain
FastAPI+uvicorn app.py does NOT satisfy, which is why the previous deploy
booted fine and then got reaped ("Stopping Node.js server"):

  1. The app must `import spaces` and expose at least one `@spaces.GPU`
     function, so the ZeroGPU supervisor registers the process.
  2. Gradio must own the launch (`demo.launch()`), which emits the
     readiness handshake the platform waits for. A custom `uvicorn.run`
     never sends it, so the supervisor kills the process.

This file is a pure Gradio app that satisfies both. It reuses the REAL
SafeHer engines (hotspot model, WSI, SHAP explainer, LLM assistant) by
driving the exact same loader used by the FastAPI backend — no product
logic is duplicated. The FastAPI backend (app.py + backend/) is unchanged
and remains the API product; this is the presentable Space surface.
"""

import os
import asyncio

import spaces  # noqa: F401  — required so ZeroGPU registers this process
import pandas as pd
import gradio as gr

# Reuse the real backend: the model registry, the startup loader (lifespan)
# and the same helper/engine calls the API uses. Nothing here re-implements
# the modeling logic.
from backend.src.api.main import (
    app as fastapi_app,
    lifespan,
    models,
    _build_features,
)
from backend.src.llm.assistant import query_assistant


# ---------------------------------------------------------------------------
# Load models in-process, once, at startup.
#
# `lifespan` is an async context manager that populates the module-level
# `models` dict (hotspot model, WSI engine, SHAP explainer, ward data, and the
# precomputed relative WSI). We enter it and deliberately keep it open for the
# life of the process so `models` stays loaded — the same state the API has.
# ---------------------------------------------------------------------------
_loop = asyncio.new_event_loop()
_lifespan_cm = lifespan(fastapi_app)
_loop.run_until_complete(_lifespan_cm.__aenter__())

# ward_id -> display name, sorted for stable dropdowns.
_WARD_NAMES = models.get("ward_names", {})
_WARD_CHOICES = sorted(
    ((f"{name} ({wid})", wid) for wid, name in _WARD_NAMES.items()),
    key=lambda t: t[0],
)


# ---------------------------------------------------------------------------
# ZeroGPU contract: at least one @spaces.GPU function must exist. SafeHer's
# models are CPU-only (LightGBM / scikit-learn), so this is a lightweight
# warm-up probe rather than a real GPU workload. Defining it is what keeps the
# Space registered and alive on ZeroGPU hardware.
# ---------------------------------------------------------------------------
@spaces.GPU
def _warmup() -> str:
    return "ok"


# ---------------------------------------------------------------------------
# UI actions — thin wrappers over the real engines in `models`.
# ---------------------------------------------------------------------------
def run_forecast(horizon: str):
    hotspot_model = models.get("hotspot_model")
    if hotspot_model is None:
        return pd.DataFrame([{"error": "model not loaded"}])

    infra_df = models["infra_scores"]
    ts = pd.Timestamp.now()
    if horizon == "tonight":
        ts = ts.normalize() + pd.Timedelta(hours=21)
    elif horizon == "tomorrow":
        ts = ts.normalize() + pd.Timedelta(days=1, hours=21)
    ts_str = ts.isoformat()

    rows = []
    for _, r in infra_df.iterrows():
        wid = r["ward_id"]
        try:
            pred = hotspot_model.predict(_build_features(wid, ts_str))
            rows.append(
                {
                    "Ward": _WARD_NAMES.get(wid, wid),
                    "Ward ID": wid,
                    "Risk score": round(pred["risk_score"], 2),
                    "Expected incidents": round(pred["expected_incident_count"], 3),
                }
            )
        except Exception:
            continue

    rows.sort(key=lambda x: x["Risk score"], reverse=True)
    for i, row in enumerate(rows[:20], start=1):
        row["Rank"] = i
    top = rows[:20]
    cols = ["Rank", "Ward", "Ward ID", "Risk score", "Expected incidents"]
    return pd.DataFrame(top, columns=cols)


def run_wsi(ward_id: str):
    if not ward_id:
        return "Select a ward.", pd.DataFrame()
    engine = models.get("wsi_engine")
    if engine is None:
        return "WSI engine not loaded.", pd.DataFrame()

    components = models.get("wsi_components", {}).get(ward_id)
    relative = models.get("wsi_relative", {})
    if components is None:
        return f"Ward {ward_id} not found.", pd.DataFrame()

    score = relative.get(ward_id, engine.compute_wsi(components))
    name = _WARD_NAMES.get(ward_id, ward_id)
    summary = f"### {name}\n\n**Women's Safety Index: {round(score, 1)} / 100**"
    breakdown = pd.DataFrame(
        [{"Component": k.replace("_", " ").title(), "Value": round(v, 3)}
         for k, v in components.items()]
    )
    return summary, breakdown


def run_explain(ward_id: str):
    if not ward_id:
        return "Select a ward.", pd.DataFrame()
    explainer = models.get("explainer")
    if explainer is None:
        return "Explainer not loaded.", pd.DataFrame()

    try:
        feats = _build_features(ward_id)
        explanation = explainer.explain(feats)
    except Exception as e:
        return f"Could not explain: {e}", pd.DataFrame()

    text = (
        f"**Global summary**\n\n{explanation['global_summary']}\n\n"
        f"**Local explanation**\n\n{explanation['local_explanation']}"
    )
    attrs = pd.DataFrame(explanation.get("shap_attributions", []))
    return text, attrs


def run_assistant(query: str):
    if not query or not query.strip():
        return "Ask a safety-related question to get started."
    try:
        resp = query_assistant(query, "")
    except Exception as e:
        return f"Assistant unavailable: {e}"
    answer = resp.answer
    if resp.route_confidence_score < 0.6:
        answer = "I'm not confident about this, please verify. " + answer
    return answer


# ---------------------------------------------------------------------------
# Gradio UI
# ---------------------------------------------------------------------------
with gr.Blocks(title="SafeHer AI", theme=gr.themes.Soft()) as demo:
    gr.Markdown(
        """
        # 🛡️ SafeHer AI — Predictive Safety Analytics for Kolkata

        Ward-level risk forecasting, an explainable **Women's Safety Index (WSI)**,
        SHAP-based attributions, and a safety-companion assistant — over 141 KMC
        wards. All figures are **modeled / illustrative** prototype data.
        """
    )

    with gr.Tab("Risk Forecast"):
        gr.Markdown("Top-20 highest-risk wards for the selected horizon.")
        horizon = gr.Radio(
            ["tonight", "tomorrow", "now"], value="tonight", label="Horizon"
        )
        forecast_btn = gr.Button("Run forecast", variant="primary")
        forecast_out = gr.Dataframe(interactive=False)
        forecast_btn.click(run_forecast, inputs=horizon, outputs=forecast_out)

    with gr.Tab("Women's Safety Index"):
        wsi_ward = gr.Dropdown(choices=_WARD_CHOICES, label="Ward")
        wsi_btn = gr.Button("Compute WSI", variant="primary")
        wsi_summary = gr.Markdown()
        wsi_table = gr.Dataframe(interactive=False)
        wsi_btn.click(run_wsi, inputs=wsi_ward, outputs=[wsi_summary, wsi_table])

    with gr.Tab("Explainability (SHAP)"):
        exp_ward = gr.Dropdown(choices=_WARD_CHOICES, label="Ward")
        exp_btn = gr.Button("Explain risk", variant="primary")
        exp_text = gr.Markdown()
        exp_table = gr.Dataframe(interactive=False)
        exp_btn.click(run_explain, inputs=exp_ward, outputs=[exp_text, exp_table])

    with gr.Tab("Safety Assistant"):
        gr.Markdown("Ask the SafeHer AI companion a safety-related question.")
        chat_in = gr.Textbox(label="Your question", lines=2)
        chat_btn = gr.Button("Ask", variant="primary")
        chat_out = gr.Markdown()
        chat_btn.click(run_assistant, inputs=chat_in, outputs=chat_out)

    gr.Markdown("---\nAPI backend (FastAPI) is served from `app.py` in this repo.")


if __name__ == "__main__":
    # Gradio owns the launch on port 7860 — this is the handshake the ZeroGPU
    # supervisor waits for. Do not wrap this in a custom uvicorn server.
    demo.queue().launch(server_name="0.0.0.0", server_port=7860)
