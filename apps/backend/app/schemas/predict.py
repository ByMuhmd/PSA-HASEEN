from __future__ import annotations

from typing import Dict, List
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=256)


class PredictHashedRequest(BaseModel):
    features: List[float] = Field(..., min_length=25, max_length=25)
    sha1_hash: str = Field(..., min_length=40, max_length=40)


class PredictResponse(BaseModel):
    strength_label: str
    ml_predicted_label: str
    strength_score: float
    is_leaked: bool
    class_probabilities: Dict[str, float]
    inference_time_ms: float


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
