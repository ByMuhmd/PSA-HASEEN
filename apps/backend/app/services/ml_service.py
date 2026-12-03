from __future__ import annotations

import sys
import time
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict

REPO_ROOT = Path(__file__).resolve().parents[4]
ML_ROOT = REPO_ROOT / "ml"
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.prediction.predictor import PasswordStrengthPredictor  # noqa: E402


@lru_cache(maxsize=1)
def get_predictor() -> PasswordStrengthPredictor:
    """Load the trained HistGradientBoostingClassifier once and cache it."""
    return PasswordStrengthPredictor()


def predict_password_strength(password: str) -> Dict[str, Any]:
    """Run ML inference in memory without logging or persisting the password."""
    t0 = time.perf_counter()
    predictor = get_predictor()
    result = predictor.predict(password)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "strength_label": result["strength_label"],
        "ml_predicted_label": result["ml_predicted_label"],
        "strength_score": result["strength_score"],
        "is_leaked": result["is_leaked"],
        "class_probabilities": result["class_probabilities"],
        "inference_time_ms": elapsed_ms,
    }
