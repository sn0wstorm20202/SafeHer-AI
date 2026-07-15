import os

# Gradio 5 enables server-side rendering (SSR) by default, which launches a
# separate Node.js server on the public port (7860) and expects the Python app
# on an internal port. That handshake collides with our single mounted
# FastAPI+Gradio uvicorn server and makes HF tear the Space down right after
# startup ("Stopping Node.js server"). Disabling SSR gives one clean server.
# Must be set before gradio is imported.
os.environ.setdefault("GRADIO_SSR_MODE", "false")

import uvicorn
import gradio as gr
from backend.src.api.main import app as fastapi_app

# ---------------------------------------------------------------------------
# Hugging Face Spaces entry point (Gradio SDK).
#
# HF Spaces (Gradio SDK) runs `python app.py`. We mount our real FastAPI API
# and attach a small Gradio status page so the Space also satisfies the Gradio
# SDK's expectation of a Gradio app. The FastAPI routes (/api/v1/...) remain the
# product; the Gradio page at "/" is just a human-friendly landing/status.
# ---------------------------------------------------------------------------

with gr.Blocks(title="SafeHer AI") as demo:
    gr.Markdown(
        """
        # SafeHer AI — Predictive Safety Analytics (Backend)

        This Space serves the **SafeHer AI** FastAPI backend: ward-level risk
        forecasting, the Women's Safety Index (WSI), explainable-AI attributions
        and the safety-companion assistant.

        - API docs: [`/docs`](/docs)
        - Health: [`/api/v1/health`](/api/v1/health)

        The interactive dashboards are served separately (frontend). All figures
        are **modeled / illustrative** prototype data.
        """
    )

# Mount the Gradio status page at the root path "/". HF's Gradio SDK health
# check pings "/" and will stop the Space if it 404s, so the UI must live there.
# The FastAPI product routes ("/api/v1/...", "/docs") do not collide with "/".
app = gr.mount_gradio_app(fastapi_app, demo, path="/", ssr_mode=False)

# HF Spaces (Gradio SDK) runs `python app.py` and routes its public proxy to
# port 7860. We bind the combined FastAPI+Gradio ASGI app there directly, the
# same pattern used by working FastAPI-on-Spaces apps. Do NOT read $PORT here:
# on ZeroGPU the platform may inject a different value (e.g. 7861) that is
# already held by the runtime, which causes an "address already in use" crash.
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
