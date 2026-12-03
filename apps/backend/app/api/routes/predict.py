from __future__ import annotations

from fastapi import APIRouter

from ...schemas.predict import (
    HealthResponse,
    PredictHashedRequest,
    PredictRequest,
    PredictResponse,
)
from ...services.ml_service import (
    get_leaked_sha1_set,
    get_predictor,
    predict_from_hashed_features,
    predict_password_strength,
)

router = APIRouter(prefix="/api/v1", tags=["ml-inference"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    predictor = get_predictor()
    get_leaked_sha1_set()
    return HealthResponse(status="ok", model_loaded=predictor is not None)


@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    result = predict_password_strength(payload.password)
    return PredictResponse(**result)


@router.post("/predict-hashed", response_model=PredictResponse)
def predict_hashed(payload: PredictHashedRequest) -> PredictResponse:
    result = predict_from_hashed_features(payload.features, payload.sha1_hash)
    return PredictResponse(**result)
