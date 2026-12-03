from __future__ import annotations

from fastapi import APIRouter

from app.schemas.predict import HealthResponse, PredictRequest, PredictResponse
from app.services.ml_service import get_predictor, predict_password_strength

router = APIRouter(prefix="/api/v1", tags=["ml-inference"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    predictor = get_predictor()
    return HealthResponse(status="ok", model_loaded=predictor is not None)


@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    result = predict_password_strength(payload.password)
    return PredictResponse(**result)
