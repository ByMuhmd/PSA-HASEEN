"""Model evaluation utilities for password strength classification."""

from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)


def evaluate_classifier(
    model: Any,
    x_test: np.ndarray,
    y_test: np.ndarray,
    label_names: List[str],
) -> Dict[str, Any]:
    """Compute accuracy, weighted/macro F1, per-class metrics, and confusion matrix."""
    y_pred = model.predict(x_test)

    accuracy = float(accuracy_score(y_test, y_pred))
    f1_macro = float(f1_score(y_test, y_pred, average="macro"))
    f1_weighted = float(f1_score(y_test, y_pred, average="weighted"))
    precision_weighted = float(precision_score(y_test, y_pred, average="weighted"))
    recall_weighted = float(recall_score(y_test, y_pred, average="weighted"))

    report = classification_report(
        y_test,
        y_pred,
        target_names=label_names,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_test, y_pred).tolist()

    return {
        "accuracy": round(accuracy, 4),
        "f1_macro": round(f1_macro, 4),
        "f1_weighted": round(f1_weighted, 4),
        "precision_weighted": round(precision_weighted, 4),
        "recall_weighted": round(recall_weighted, 4),
        "classification_report": report,
        "confusion_matrix": cm,
        "labels": label_names,
        "test_samples": int(len(y_test)),
    }
