"""End-to-end training pipeline for the PSA-HASEEN password strength model."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.tree import DecisionTreeClassifier

# Ensure ml/ is on sys.path when executed as a script
ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.evaluation.evaluate_model import evaluate_classifier
from src.feature_engineering.password_features import FEATURE_NAMES, extract_feature_matrix
from src.preprocessing.prepare_dataset import (
    STRENGTH_LABELS,
    build_grouped_splits,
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
    seed = int(sampling["random_seed"])

    print("[1/5] Loading datasets and building GroupShuffleSplit (train/val/test)...")
    splits, leaked_set = build_grouped_splits(
        common_path=datasets_cfg.get("common_passwords_path"),
        ten_million_path=datasets_cfg.get("ten_million_passwords_path"),
        rockyou_path=datasets_cfg.get("rockyou_path"),
        max_rockyou_rows=datasets_cfg.get("max_rockyou_rows"),
        leaked_index_limit=datasets_cfg.get("leaked_index_limit", 2_000_000),
        leaked_sample_size=sampling["leaked_sample_size"],
        very_weak_rank_cutoff=sampling.get("very_weak_rank_cutoff", 25_000),
        random_seed=seed,
    )
    total_rows = sum(len(lbls) for _, lbls in splits.values())
    print(
        f"      Total unique leaked passwords indexed: {len(leaked_set):,} | "
        f"Grouped rows: {total_rows:,} "
        f"(train={len(splits['train'][1]):,}, val={len(splits['validation'][1]):,}, test={len(splits['test'][1]):,})"
    )

    processed_dir = REPO_ROOT / outputs["processed_dir"]
    processed_dir.mkdir(parents=True, exist_ok=True)
    leaked_lookup_path = REPO_ROOT / "ml/models/exports/leaked_passwords.txt.gz"
    save_leaked_lookup(leaked_set, leaked_lookup_path)
    print(f"      Saved leaked password lookup index to {leaked_lookup_path}")

    print("[2/5] Extracting 25 lexical, structural, and entropy features per split...")
    t_feat = time.perf_counter()
    X_train = extract_feature_matrix(splits["train"][0])
    y_train = np.asarray(splits["train"][1], dtype=np.int32)
    X_val = extract_feature_matrix(splits["validation"][0])
    y_val = np.asarray(splits["validation"][1], dtype=np.int32)
    X_test = extract_feature_matrix(splits["test"][0])
    y_test = np.asarray(splits["test"][1], dtype=np.int32)
    print(
        f"      Feature matrices ready in {time.perf_counter() - t_feat:.2f}s "
        f"(train={X_train.shape}, val={X_val.shape}, test={X_test.shape})"
    )

    print("[3/5] Comparing candidate models on validation split (by Macro F1)...")
    label_names = [STRENGTH_LABELS[i] for i in sorted(STRENGTH_LABELS)]
    all_idx = list(range(len(FEATURE_NAMES)))
    candidates = [
        (
            "Length baseline",
            DecisionTreeClassifier(max_depth=8, random_state=seed),
            [0],
        ),
        (
            "Decision Tree",
            DecisionTreeClassifier(max_depth=18, min_samples_leaf=20, random_state=seed),
            all_idx,
        ),
        (
            "HistGradientBoosting",
            HistGradientBoostingClassifier(
                max_iter=model_cfg["max_iter"],
                learning_rate=model_cfg["learning_rate"],
                max_depth=model_cfg["max_depth"],
                max_leaf_nodes=model_cfg.get("max_leaf_nodes", 31),
                min_samples_leaf=model_cfg["min_samples_leaf"],
                l2_regularization=model_cfg["l2_regularization"],
                class_weight=model_cfg.get("class_weight"),
                random_state=seed,
            ),
            all_idx,
        ),
    ]

    validation_results = {}
    selected = None
    for name, candidate_clf, feat_idx in candidates:
        candidate_clf.fit(X_train[:, feat_idx], y_train)
        val_metrics = evaluate_classifier(candidate_clf, X_val[:, feat_idx], y_val, label_names)
        validation_results[name] = val_metrics
        print(
            f"      - {name}: Accuracy={val_metrics['accuracy']:.4f} | "
            f"Macro F1={val_metrics['f1_macro']:.4f}"
        )
        if selected is None or val_metrics["f1_macro"] > validation_results[selected[0]]["f1_macro"]:
            selected = (name, candidate_clf, feat_idx)

    assert selected is not None
    selected_name, selected_clf, selected_idx = selected

    print(f"[4/5] Re-fitting selected model ({selected_name}) on train + validation...")
    t_train = time.perf_counter()
    X_trainval = np.concatenate([X_train, X_val], axis=0)[:, selected_idx]
    y_trainval = np.concatenate([y_train, y_val], axis=0)
    selected_clf.fit(X_trainval, y_trainval)
    print(f"      Final training completed in {time.perf_counter() - t_train:.2f}s")

    print("[5/5] Evaluating on held-out test split and exporting model...")
    metrics = evaluate_classifier(selected_clf, X_test[:, selected_idx], y_test, label_names)
    metrics["selected_model"] = selected_name
    metrics["selection_criterion"] = "validation f1_macro"
    metrics["split_method"] = (
        "GroupShuffleSplit (60/20/20) on case-and-digit normalized groups (re.sub(r'\\d', '#', p.lower())); "
        "1:1 length-matched synthetic medium/strong controls with unique normalized groups per split."
    )
    metrics["splits"] = {
        "train": int(len(y_train)),
        "validation": int(len(y_val)),
        "test": int(len(y_test)),
    }
    metrics["validation"] = validation_results
    metrics["total_leaked_indexed"] = len(leaked_set)
    metrics["train_samples"] = int(len(y_trainval))
    metrics["feature_count"] = len(FEATURE_NAMES)
    metrics["feature_names"] = FEATURE_NAMES
    metrics["total_runtime_seconds"] = round(time.perf_counter() - t0, 2)
    metrics["limitations"] = [
        "Synthetic medium/strong control classes differ from real-world unexposed user passwords.",
        "Model performance measures structural/corpus resemblance rather than absolute crack resistance.",
    ]

    export_path = REPO_ROOT / outputs["model_export_path"]
    export_path.parent.mkdir(parents=True, exist_ok=True)
    artifact = {
        "model": selected_clf,
        "feature_names": FEATURE_NAMES,
        "strength_labels": STRENGTH_LABELS,
        "version": "2.0.0",
    }
    joblib.dump(artifact, export_path, compress=3)

    metrics_path = REPO_ROOT / outputs["metrics_path"]
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print(f"      Exported model to {export_path}")
    print(f"      Exported metrics to {metrics_path}")
    print(
        f"\nSummary ({selected_name}) -> Accuracy: {metrics['accuracy']:.4f} | "
        f"Macro F1: {metrics['f1_macro']:.4f} | "
        f"Weighted F1: {metrics['f1_weighted']:.4f}"
    )


if __name__ == "__main__":
    main()
