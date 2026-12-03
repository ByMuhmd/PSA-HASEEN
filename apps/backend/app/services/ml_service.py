from __future__ import annotations

import hashlib
import sys
import time
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[4]
ML_ROOT = REPO_ROOT / "ml"
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.prediction.predictor import PasswordStrengthPredictor  # noqa: E402


@lru_cache(maxsize=1)
def get_predictor() -> PasswordStrengthPredictor:
    """Load the trained HistGradientBoostingClassifier once and cache it."""
    return PasswordStrengthPredictor()


@lru_cache(maxsize=1)
def get_leaked_sha1_set() -> set[str]:
    """Precompute uppercase SHA-1 hashes of leaked passwords for hash-only lookup."""
    predictor = get_predictor()
    return {
        hashlib.sha1(pw.encode("utf-8", errors="ignore")).hexdigest().upper()
        for pw in predictor.leaked_set
    }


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


def predict_from_hashed_features(
    features: List[float],
    sha1_hash: str,
) -> Dict[str, Any]:
    """Run ML inference from pre-extracted 25 numeric features + SHA-1 hash only (zero plaintext)."""
    t0 = time.perf_counter()
    predictor = get_predictor()
    leaked_hashes = get_leaked_sha1_set()

    feat_vec = np.asarray([features], dtype=np.float32)
    probs = predictor.model.predict_proba(feat_vec)[0]
    pred_class = int(np.argmax(probs))
    is_leaked = sha1_hash.upper() in leaked_hashes

    weights = np.array([10.0, 35.0, 68.0, 95.0], dtype=np.float32)
    raw_score = float(np.dot(probs, weights))

    if is_leaked:
        final_label = "very_weak" if pred_class == 0 else "weak"
        final_score = min(raw_score, 25.0)
    else:
        final_label = predictor.strength_labels[pred_class]
        final_score = raw_score

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "strength_label": final_label,
        "ml_predicted_label": predictor.strength_labels[pred_class],
        "strength_score": round(final_score, 1),
        "is_leaked": is_leaked,
        "class_probabilities": {
            predictor.strength_labels[i]: round(float(p), 4)
            for i, p in enumerate(probs)
        },
        "inference_time_ms": elapsed_ms,
    }
