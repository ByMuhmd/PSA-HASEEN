"""Inference wrapper for PSA-HASEEN using the 20-feature v2.0 model."""

from __future__ import annotations

import gzip
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np

ML_ROOT = Path(__file__).resolve().parents[2]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.feature_engineering.password_features import FEATURE_NAMES, extract_password_features

DEFAULT_MODEL_PATH = ML_ROOT / "models" / "exports" / "password_strength_model.joblib"
DEFAULT_LEAKED_PATH = ML_ROOT / "models" / "exports" / "leaked_passwords.txt.gz"


class PasswordStrengthPredictor:
    """Predicts password corpus resemblance, 0-100 score, and leaked-list membership."""

    def __init__(
        self,
        model_path: str | Path = DEFAULT_MODEL_PATH,
        leaked_path: Optional[str | Path] = DEFAULT_LEAKED_PATH,
    ) -> None:
        if "_loss" not in sys.modules:
            import sklearn._loss._loss as _sk_loss

            sys.modules["_loss"] = _sk_loss
        artifact = joblib.load(model_path)
        self.model = artifact["model"]
        self.feature_names: List[str] = list(artifact.get("feature_names", FEATURE_NAMES))
        self.indices: List[int] = list(artifact.get("indices", range(len(self.feature_names))))

        raw_labels = artifact.get("labels") or artifact.get("strength_labels")
        if isinstance(raw_labels, list):
            self.strength_labels: Dict[int, str] = {i: lbl for i, lbl in enumerate(raw_labels)}
        else:
            self.strength_labels = dict(raw_labels)

        self.leaked_set: set[str] = set()
        if leaked_path and Path(leaked_path).exists():
            with gzip.open(leaked_path, "rt", encoding="utf-8") as f:
                self.leaked_set = {line.rstrip("\n") for line in f if line.rstrip("\n")}

    def predict_from_features(self, feat_values: List[float], is_leaked: bool = False) -> Dict[str, Any]:
        """Run inference from pre-extracted 20 features and leaked flag."""
        selected = np.asarray([[feat_values[i] for i in self.indices]], dtype=np.float32)
        probs = self.model.predict_proba(selected)[0]
        pred_class = int(np.argmax(probs))

        # 2-class v2.0 model: 0 = Random reference (high score), 1 = Exposed-corpus example (low score)
        if len(probs) == 2:
            p_random = float(probs[0])
            p_exposed = float(probs[1])
            raw_score = p_random * 92.0 + p_exposed * 15.0
            ml_label = "strong" if pred_class == 0 else ("very_weak" if p_exposed >= 0.85 else "weak")
        else:
            weights = np.array([10.0, 35.0, 68.0, 95.0], dtype=np.float32)
            raw_score = float(np.dot(probs, weights))
            ml_label = self.strength_labels[pred_class]

        if is_leaked:
            final_label = "very_weak"
            final_score = min(raw_score, 20.0)
        else:
            final_label = ml_label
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
            "features": dict(zip(self.feature_names, [round(float(v), 3) for v in feat_values])),
        }

    def predict(self, password: str) -> Dict[str, Any]:
        """Assess a single password and return structured strength & risk details."""
        feat_values = extract_password_features(password)
        is_leaked = password in self.leaked_set
        return self.predict_from_features(feat_values, is_leaked=is_leaked)


if __name__ == "__main__":
    predictor = PasswordStrengthPredictor()
    for sample in ["123456", "password", "Football2018", "Zephyr-Oak-74!Quartz", "xK9#mP2$vL8@qR4!"]:
        print(sample, "->", predictor.predict(sample)["strength_label"], predictor.predict(sample)["strength_score"])
