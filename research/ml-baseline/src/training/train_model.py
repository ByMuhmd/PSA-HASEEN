"""End-to-end training pipeline for the PSA-HASEEN password strength model."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import train_test_split

# Ensure ml/ is on sys.path when executed as a script
ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = Path(__file__).resolve().parents[4]  # repo root (research/ml-baseline -> parents[4])
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.evaluation.evaluate_model import evaluate_classifier
from src.feature_engineering.password_features import FEATURE_NAMES, extract_feature_matrix
from src.preprocessing.prepare_dataset import (
    STRENGTH_LABELS,
    build_training_dataset,
    save_leaked_lookup,
)


def main() -> None:
    t0 = time.perf_counter()
    config_path = ML_ROOT / "configs" / "training_config.json"
    with open(config_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    datasets_cfg = cfg["datasets"]
    sampling = cfg["sampling"]
    model_cfg = cfg["model"]
    outputs = cfg["outputs"]

    print("[1/5] Loading and preparing datasets...")
    dataset_df, leaked_set = build_training_dataset(
        common_path=datasets_cfg.get("common_passwords_path"),
        ten_million_path=datasets_cfg.get("ten_million_passwords_path"),
        rockyou_path=datasets_cfg.get("rockyou_path"),
        max_rockyou_rows=datasets_cfg.get("max_rockyou_rows"),
        leaked_index_limit=datasets_cfg.get("leaked_index_limit", 2_000_000),
        leaked_sample_size=sampling["leaked_sample_size"],
        synthetic_medium_size=sampling["synthetic_medium_size"],
        synthetic_strong_size=sampling["synthetic_strong_size"],
        very_weak_rank_cutoff=sampling.get("very_weak_rank_cutoff", 25_000),
        random_seed=sampling["random_seed"],
    )
    print(
        f"      Total unique leaked passwords indexed: {len(leaked_set):,} | "
        f"Training/eval rows: {len(dataset_df):,}"
    )
    print("      Class distribution:")
    for label_id, count in dataset_df["label"].value_counts().sort_index().items():
        print(f"        - {label_id} ({STRENGTH_LABELS[label_id]}): {count:,}")

    processed_dir = REPO_ROOT / outputs["processed_dir"]
    processed_dir.mkdir(parents=True, exist_ok=True)
    leaked_lookup_path = REPO_ROOT / "research/ml-baseline/models/exports/leaked_passwords.txt.gz"
    save_leaked_lookup(leaked_set, leaked_lookup_path)
    print(f"      Saved leaked password lookup index to {leaked_lookup_path}")

    print("[2/5] Extracting lexical, structural, and entropy features...")
    t_feat = time.perf_counter()
    X = extract_feature_matrix(dataset_df["password"].tolist())
    y = dataset_df["label"].to_numpy(dtype=np.int32)
    print(f"      Feature matrix shape: {X.shape} (computed in {time.perf_counter() - t_feat:.2f}s)")

    print("[3/5] Splitting train/test sets (stratified)...")
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=sampling["test_size"],
        random_state=sampling["random_seed"],
        stratify=y,
    )

    print("[4/5] Training HistGradientBoostingClassifier...")
    t_train = time.perf_counter()
    clf = HistGradientBoostingClassifier(
        max_iter=model_cfg["max_iter"],
        learning_rate=model_cfg["learning_rate"],
        max_depth=model_cfg["max_depth"],
        max_leaf_nodes=model_cfg.get("max_leaf_nodes", 31),
        min_samples_leaf=model_cfg["min_samples_leaf"],
        l2_regularization=model_cfg["l2_regularization"],
        class_weight=model_cfg.get("class_weight"),
        random_state=model_cfg["random_state"],
    )
    clf.fit(X_train, y_train)
    print(f"      Training completed in {time.perf_counter() - t_train:.2f}s")

    print("[5/5] Evaluating and exporting model...")
    label_names = [STRENGTH_LABELS[i] for i in sorted(STRENGTH_LABELS)]
    metrics = evaluate_classifier(clf, X_test, y_test, label_names)
    metrics["total_leaked_indexed"] = len(leaked_set)
    metrics["train_samples"] = int(len(y_train))
    metrics["feature_count"] = len(FEATURE_NAMES)
    metrics["feature_names"] = FEATURE_NAMES
    metrics["total_runtime_seconds"] = round(time.perf_counter() - t0, 2)

    export_path = REPO_ROOT / outputs["model_export_path"]
    export_path.parent.mkdir(parents=True, exist_ok=True)
    artifact = {
        "model": clf,
        "feature_names": FEATURE_NAMES,
        "strength_labels": STRENGTH_LABELS,
        "version": "1.0.0",
    }
    joblib.dump(artifact, export_path, compress=3)

    metrics_path = REPO_ROOT / outputs["metrics_path"]
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print(f"      Exported model to {export_path}")
    print(f"      Exported metrics to {metrics_path}")
    print(
        f"\nSummary -> Accuracy: {metrics['accuracy']:.4f} | "
        f"Macro F1: {metrics['f1_macro']:.4f} | "
        f"Weighted F1: {metrics['f1_weighted']:.4f}"
    )


if __name__ == "__main__":
    main()
