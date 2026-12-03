"""Inference wrapper for PSA-HASEEN password strength & leak assessment."""

from __future__ import annotations

import gzip
import sys
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np

ML_ROOT = Path(__file__).resolve().parents[2]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.feature_engineering.password_features import FEATURE_NAMES, extract_password_features

DEFAULT_MODEL_PATH = ML_ROOT / "models" / "exports" / "password_strength_model.joblib"
DEFAULT_LEAKED_PATH = ML_ROOT / "models" / "exports" / "leaked_passwords.txt.gz"


class PasswordStrengthPredictor:
    """Predicts password strength class, 0-100 score, and leaked-list membership."""

    def __init__(
        self,
        model_path: str | Path = DEFAULT_MODEL_PATH,
        leaked_path: Optional[str | Path] = DEFAULT_LEAKED_PATH,
    ) -> None:
        artifact = joblib.load(model_path)
        self.model = artifact["model"]
        self.feature_names = artifact["feature_names"]
        self.strength_labels: Dict[int, str] = artifact["strength_labels"]
        self.leaked_set: set[str] = set()
        if leaked_path and Path(leaked_path).exists():
            with gzip.open(leaked_path, "rt", encoding="utf-8") as f:
                self.leaked_set = {line.rstrip("\n") for line in f if line.rstrip("\n")}

    def predict(self, password: str) -> Dict[str, Any]:
        """Assess a single password and return structured strength & risk details."""
        feat_vec = np.asarray([extract_password_features(password)], dtype=np.float32)
        probs = self.model.predict_proba(feat_vec)[0]
        pred_class = int(np.argmax(probs))
        is_leaked = password in self.leaked_set

        # Expected score weighted across classes: 0 -> 10, 1 -> 35, 2 -> 68, 3 -> 95
        weights = np.array([10.0, 35.0, 68.0, 95.0], dtype=np.float32)
        raw_score = float(np.dot(probs, weights))

        if is_leaked:
            final_label = "very_weak" if pred_class == 0 else "weak"
            final_score = min(raw_score, 25.0)
        else:
            final_label = self.strength_labels[pred_class]
            final_score = raw_score

        return {
            "strength_label": final_label,
            "ml_predicted_label": self.strength_labels[pred_class],
            "strength_score": round(final_score, 1),
            "is_leaked": is_leaked,
            "class_probabilities": {
                self.strength_labels[i]: round(float(p), 4)
                for i, p in enumerate(probs)
            },
            "features": dict(zip(FEATURE_NAMES, [round(float(v), 3) for v in feat_vec[0]])),
        }


if __name__ == "__main__":
    predictor = PasswordStrengthPredictor()
    samples = [
        "123456",
        "password",
        "Football2018",
        "Kestrel_94",
        "Tr0ub4dor&3",
        "Zephyr-Oak-74!Quartz",
        "xK9#mP2$vL8@qR4!",
    ]
    for pw in samples:
        res = predictor.predict(pw)
        print(
            f"{pw!r:24} -> label={res['strength_label']:10} "
            f"score={res['strength_score']:5.1f} leaked={str(res['is_leaked']):5} "
            f"probs={res['class_probabilities']}"
        )
