"""Hugging Face ZeroGPU Gradio Space entrypoint hosting the FastAPI ML endpoints."""

from __future__ import annotations

import sys
import threading
from pathlib import Path

import gradio as gr
from fastapi import FastAPI

try:
    import spaces
except ImportError:  # Local fallback when `spaces` is not installed
    class _DummySpaces:
        @staticmethod
        def GPU(fn):
            return fn
    spaces = _DummySpaces()  # type: ignore[assignment]

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from apps.backend.app.api.routes.predict import router as predict_router  # noqa: E402
from apps.backend.app.services.ml_service import (  # noqa: E402
    get_predictor,
    predict_password_strength,
)


@spaces.GPU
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

if __name__ == "__main__":
    # Preload model before accepting traffic
    get_predictor()
    gradio_app, _, _ = demo.launch(prevent_thread_lock=True)

    # Prepend /api/v1/* routes and also expose under /gradio_api/api/v1/* (for Gradio 5 SvelteKit proxy)
    api_routes_app = FastAPI()
    api_routes_app.include_router(predict_router)
    api_routes_app.include_router(predict_router, prefix="/gradio_api")
    gradio_app.router.routes = api_routes_app.router.routes + gradio_app.router.routes

    threading.Event().wait()
