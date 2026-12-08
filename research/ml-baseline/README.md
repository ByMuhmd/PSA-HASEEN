# ML Baseline — Research Only

> **This directory is offline research. It is NOT used by the production app.**
> No app code imports anything under `research/`; nothing here is deployed,
> and the production CI path does not run it. The production app is client-only
> (zxcvbn + pattern detectors + HIBP k-anonymity) — see the repo root `README.md`.

## What lives here

The trained password-strength classifier that used to back the app's optional
ML override, kept for benchmarking and research reproducibility:

- `src/feature_engineering/password_features.py` — the 25 lexical / structural /
  entropy features extracted from a password.
- `src/preprocessing/prepare_dataset.py` — leaked-corpus loading, dedup, and
  balanced training-set construction (leaked vs. synthetic medium/strong).
- `src/training/train_model.py` — trains a `HistGradientBoostingClassifier`
  (640k train / 160k test) and exports the model + metrics.
- `src/prediction/predictor.py` — inference wrapper (model + leaked-index lookup).
- `src/evaluation/evaluate_model.py` — accuracy / F1 / confusion-matrix helpers.
- `src/evaluation/benchmark_baselines.py` — RQ1/RQ2/RQ5 baselines: composition-rule
  heuristic, 3-gram Markov model, deterministic pattern detectors, and the ML
  classifier (Spearman/Kendall, KL divergence, p50/p95 latency).
- `models/exports/` — measured results: `training_metrics.json` (accuracy
  0.9437, F1-macro 0.8184 on 160k test) and `baseline_evaluation.json`.
- `configs/training_config.json` — training configuration. Note the dataset
  paths still point at the author's local Windows downloads folder; retraining
  requires pointing them at your own copies of the corpora.

## Running it

```bash
pip install -r requirements.txt
python src/evaluation/benchmark_baselines.py
```

To retrain (needs the leaked corpora locally — they are not in this repo):

```bash
python src/training/train_model.py
```

## Known gap: two binary artifacts were not moved by the automated PR

`password_strength_model.joblib` (1.4 MB) and `leaked_passwords.txt.gz`
(6.3 MB) still live under the old `ml/models/exports/` path on `main`, because
the GitHub file API used to prepare this change cannot move binary files. If
you want the research tree to be self-contained, move them locally:

```bash
git mv ml/models/exports/password_strength_model.joblib research/ml-baseline/models/exports/
git mv ml/models/exports/leaked_passwords.txt.gz research/ml-baseline/models/exports/
git rm -r ml   # once nothing else remains under ml/
```

Until then, `predictor.py` / `train_model.py` will look for the artifacts under
`research/ml-baseline/models/exports/` and fail loudly if they are absent —
which is the correct behaviour: the model must never silently reappear in the
production path.
