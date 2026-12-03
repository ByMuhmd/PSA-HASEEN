"""Hugging Face Gradio Space entrypoint hosting the FastAPI ML backend + Gradio status UI."""

from __future__ import annotations

import sys
from pathlib import Path

import gradio as gr
import uvicorn

ROOT = Path(__file__).resolve().parent
BACKEND_ROOT = ROOT / "apps" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402
from app.services.ml_service import predict_password_strength  # noqa: E402


def demo_predict(password: str) -> dict:
    if not password:
        return {"error": "Enter a password"}
    return predict_password_strength(password)


demo = gr.Interface(
    fn=demo_predict,
    inputs=gr.Textbox(label="Test Password", type="password"),
    outputs=gr.JSON(label="ML Prediction"),
    title="PSA-HASEEN ML Inference API",
    description="FastAPI endpoints are live at /api/v1/health and /api/v1/predict.",
)

app = gr.mount_gradio_app(app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860, access_log=False)
