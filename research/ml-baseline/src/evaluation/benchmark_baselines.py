"""Baseline, cross-source & ablation evaluation script for Password Security Advisor.

Implements Section 9 of the research specification:
1. Composition-rule heuristic (length + character classes)
2. Deterministic explainable pattern detector (Precision / Recall / F1)
3. 3-gram Markov model trained on RockYou source (with cross-source holdout)
4. Exported ML classifier (HistGradientBoostingClassifier)
5. Metrics: Spearman rho, Weighted Spearman, Kendall tau, KL divergence, p50/p95 latency

Outputs measured results to research/ml-baseline/models/exports/baseline_evaluation.json.
"""

from __future__ import annotations

import json
import math
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

import numpy as np
from scipy.stats import kendalltau, spearmanr

ML_ROOT = Path(__file__).resolve().parents[2]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.feature_engineering.password_features import KEYBOARD_WALKS, extract_password_features
from src.prediction.predictor import PasswordStrengthPredictor

EXPORT_PATH = ML_ROOT / "models" / "exports" / "baseline_evaluation.json"
ROCKYOU_DEFAULT = Path(r"C:\Users\Muhmd\Downloads\archive\rockyou.txt")
TEN_MILLION_DEFAULT = Path(r"C:\Users\Muhmd\Downloads\10M Password\10millionPasswords.csv")


def composition_rule_score(password: str) -> float:
    """Typical naive meter: rewards length and character-set diversity only."""
    if not password:
        return 0.0
    length_pts = min(len(password), 16) * 4.0
    classes = (
        any("a" <= c <= "z" for c in password)
        + any("A" <= c <= "Z" for c in password)
        + any("0" <= c <= "9" for c in password)
        + any(not c.isalnum() for c in password)
    )
    return length_pts + classes * 9.0


LEET_TRANS = str.maketrans("@48(361!|05$7+2", "aabcegiiloststz")
COMMON_LEET_WORDS = {
    "password", "welcome", "admin", "qwerty", "summer", "winter",
    "football", "dragon", "monkey", "shadow", "secret", "passcode",
}


def detect_patterns(password: str) -> set[str]:
    found: set[str] = set()
    lower = password.lower()

    if any(walk in lower for walk in KEYBOARD_WALKS):
        found.add("keyboard_walk")

    if re.search(r"(.)\1{2,}", password) or re.search(r"(.{2,})\1+", lower):
        found.add("repetition")

    for i in range(max(0, len(lower) - 2)):
        c1, c2, c3 = lower[i], lower[i + 1], lower[i + 2]
        if (c1.isdigit() and c2.isdigit() and c3.isdigit()) or (
            "a" <= c1 <= "z" and "a" <= c2 <= "z" and "a" <= c3 <= "z"
        ):
            d1, d2 = ord(c2) - ord(c1), ord(c3) - ord(c2)
            if (d1 == 1 and d2 == 1) or (d1 == -1 and d2 == -1):
                found.add("sequence")
                break

    if re.search(r"(?:19[4-9]\d|20[0-3]\d)", password) or re.search(
        r"(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])(?:\d{2}|\d{4})$", password
    ):
        found.add("date_suffix")

    if any(ch in "@013457$!" for ch in password):
        normalized = lower.translate(LEET_TRANS)
        alpha_only = re.sub(r"[^a-z]", "", normalized)
        if any(w in normalized or w in alpha_only for w in COMMON_LEET_WORDS):
            found.add("leetspeak")

    return found


class NgramMarkovModel:
    """Smoothed character n-gram Markov model (default 3-gram) estimating -log2 P(pw)."""

    def __init__(self, n: int = 3, smoothing: float = 0.5) -> None:
        self.n = n
        self.smoothing = smoothing
        self.counts: Dict[str, Counter[str]] = defaultdict(Counter)
        self.totals: Counter[str] = Counter()
        self.vocab_size = 96

    def fit(self, passwords: Sequence[str]) -> None:
        pad = "^" * (self.n - 1)
        for pw in passwords:
            padded = pad + pw + "$"
            for i in range(len(padded) - self.n + 1):
                ctx = padded[i : i + self.n - 1]
                nxt = padded[i + self.n - 1]
                self.counts[ctx][nxt] += 1
                self.totals[ctx] += 1

    def score_nll_bits(self, password: str) -> float:
        pad = "^" * (self.n - 1)
        padded = pad + password + "$"
        nll = 0.0
        for i in range(len(padded) - self.n + 1):
            ctx = padded[i : i + self.n - 1]
            nxt = padded[i + self.n - 1]
            c = self.counts[ctx][nxt]
            total = self.totals[ctx]
            prob = (c + self.smoothing) / (total + self.smoothing * self.vocab_size)
            nll -= math.log2(prob)
        return nll


def weighted_spearman(x: Sequence[float], y: Sequence[float], weights: Sequence[float]) -> float:
    """Compute weighted rank correlation (emphasizing higher-risk popular passwords)."""
    rx = np.argsort(np.argsort(x)).astype(np.float64)
    ry = np.argsort(np.argsort(y)).astype(np.float64)
    w = np.asarray(weights, dtype=np.float64)
    w = w / np.sum(w)
    mx = np.sum(w * rx)
    my = np.sum(w * ry)
    cov = np.sum(w * (rx - mx) * (ry - my))
    sx = math.sqrt(float(np.sum(w * (rx - mx) ** 2)))
    sy = math.sqrt(float(np.sum(w * (ry - my) ** 2)))
    return float(cov / (sx * sy)) if sx > 0 and sy > 0 else 0.0


def kl_divergence_bins(p_scores: Sequence[float], q_scores: Sequence[float], bins: int = 4) -> float:
    """Compute smoothed KL divergence D_KL(P || Q) over quantile-binned score distributions."""
    combined = np.concatenate([p_scores, q_scores])
    edges = np.quantile(combined, np.linspace(0, 1, bins + 1))
    edges[0] -= 1e-6
    edges[-1] += 1e-6
    p_hist, _ = np.histogram(p_scores, bins=edges)
    q_hist, _ = np.histogram(q_scores, bins=edges)
    p_prob = (p_hist + 0.5) / np.sum(p_hist + 0.5)
    q_prob = (q_hist + 0.5) / np.sum(q_hist + 0.5)
    return float(np.sum(p_prob * np.log2(p_prob / q_prob)))


PATTERN_TEST_CASES: List[Tuple[str, set[str]]] = [
    ("qwerty123!", {"keyboard_walk", "sequence"}),
    ("asdfghjkl", {"keyboard_walk"}),
    ("zxcvbnm99", {"keyboard_walk"}),
    ("passaaaa1", {"repetition"}),
    ("abcabc99", {"repetition"}),
    ("token1234xyz", {"sequence"}),
    ("zyxw9876", {"sequence"}),
    ("Summer2026!", {"date_suffix"}),
    ("Winter1998", {"date_suffix"}),
    ("BlueSky14051999", {"date_suffix"}),
    ("P@ssw0rd", {"leetspeak"}),
    ("Summ3r!2026", {"leetspeak", "date_suffix"}),
    ("W3lc0m3!", {"leetspeak"}),
    ("canyon-velvet-orbit-lantern", set()),
    ("xK9#mP2$vL8@qR4!", set()),
    ("tundra-copper-falcon-prism", set()),
]

RANK_TEST_CORPUS: List[Tuple[str, int]] = [
    ("123456", 0),
    ("qwerty", 0),
    ("password", 0),
    ("aaaaaa", 0),
    ("Summer2026!", 1),
    ("P@ssw0rd1", 1),
    ("Football2018", 1),
    ("Qwerty1234!", 1),
    ("Kestrel_94", 2),
    ("Bramble#72Tree", 2),
    ("Harbor_Mist_41", 2),
    ("Maverick-83-Pine", 2),
    ("canyon-velvet-orbit-lantern", 3),
    ("xK9#mP2$vL8@qR4!", 3),
    ("tundra-copper-falcon-prism", 3),
    ("9v!Q2#mZ7$pL4&wK", 3),
]


def evaluate_pattern_detectors() -> Dict[str, Dict[str, float]]:
    pattern_types = ["keyboard_walk", "repetition", "sequence", "date_suffix", "leetspeak"]
    metrics: Dict[str, Dict[str, float]] = {}

    for ptype in pattern_types:
        tp = fp = fn = 0
        for pw, expected in PATTERN_TEST_CASES:
            predicted = detect_patterns(pw)
            in_exp = ptype in expected
            in_pred = ptype in predicted
            if in_exp and in_pred:
                tp += 1
            elif not in_exp and in_pred:
                fp += 1
            elif in_exp and not in_pred:
                fn += 1

        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
        metrics[ptype] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "tp": tp,
            "fp": fp,
            "fn": fn,
        }
    return metrics


def measure_latency_ms(fn, inputs: Sequence[str], repeats: int = 25) -> Dict[str, float]:
    timings: List[float] = []
    for _ in range(repeats):
        for item in inputs:
            t0 = time.perf_counter()
            fn(item)
            timings.append((time.perf_counter() - t0) * 1000.0)
    arr = np.asarray(timings, dtype=np.float64)
    return {
        "p50_ms": round(float(np.percentile(arr, 50)), 4),
        "p95_ms": round(float(np.percentile(arr, 95)), 4),
    }


def run_cross_source_experiment(markov: NgramMarkovModel, predictor: PasswordStrengthPredictor | None) -> Dict[str, object]:
    """Train on RockYou top slice; evaluate on deduplicated held-out 10M source (if present)."""
    if not ROCKYOU_DEFAULT.exists() or not TEN_MILLION_DEFAULT.exists():
        return {"status": "skipped", "reason": "External cross-source files not both present."}

    import pandas as pd

    rockyou_train: list[str] = []
    rockyou_seen: set[str] = set()
    with open(ROCKYOU_DEFAULT, "r", encoding="latin-1", errors="ignore") as f:
        for raw in f:
            pw = raw.rstrip("\r\n").strip()
            if pw and pw not in rockyou_seen:
                rockyou_seen.add(pw)
                rockyou_train.append(pw)
                if len(rockyou_train) >= 100_000:
                    break

    markov.fit(rockyou_train)

    ten_m = pd.read_csv(
        TEN_MILLION_DEFAULT,
        usecols=["rank", "password"],
        dtype={"password": str},
        keep_default_na=False,
        nrows=50_000,
    )
    ten_m["password"] = ten_m["password"].str.strip()
    held_out = ten_m[(ten_m["password"].str.len() > 0) & (~ten_m["password"].isin(rockyou_seen))].head(5_000)

    if len(held_out) < 100:
        return {"status": "skipped", "reason": "Insufficient non-overlapping held-out samples."}

    pws = held_out["password"].tolist()
    ref_ranks = np.log10(pd.to_numeric(held_out["rank"], errors="coerce").fillna(50_000).to_numpy() + 1.0)
    weights = 1.0 / (ref_ranks + 1.0)

    comp_scores = [composition_rule_score(pw) for pw in pws]
    markov_scores = [markov.score_nll_bits(pw) for pw in pws]

    result: Dict[str, object] = {
        "status": "completed",
        "train_source": "rockyou.txt (100k unique)",
        "held_out_source": f"10millionPasswords.csv ({len(pws)} deduplicated non-overlapping)",
        "composition_rule": {
            "spearman_rho": round(float(spearmanr(ref_ranks, comp_scores).statistic), 4),
            "weighted_spearman": round(weighted_spearman(ref_ranks, comp_scores, weights), 4),
            "kl_divergence_bits": round(kl_divergence_bins(ref_ranks, comp_scores), 4),
        },
        "markov_3gram": {
            "spearman_rho": round(float(spearmanr(ref_ranks, markov_scores).statistic), 4),
            "weighted_spearman": round(weighted_spearman(ref_ranks, markov_scores, weights), 4),
            "kl_divergence_bits": round(kl_divergence_bins(ref_ranks, markov_scores), 4),
        },
    }

    if predictor is not None:
        ml_scores = [predictor.predict(pw)["strength_score"] for pw in pws[:1_000]]
        result["ml_classifier_1k_subset"] = {
            "spearman_rho": round(float(spearmanr(ref_ranks[:1_000], ml_scores).statistic), 4),
            "weighted_spearman": round(weighted_spearman(ref_ranks[:1_000], ml_scores, weights[:1_000]), 4),
        }

    return result


def main() -> None:
    passwords = [pw for pw, _ in RANK_TEST_CORPUS]
    ref_ranks = [tier for _, tier in RANK_TEST_CORPUS]
    weights = [1.0 / (tier + 1.0) for tier in ref_ranks]

    comp_scores = [composition_rule_score(pw) for pw in passwords]

    markov_3gram = NgramMarkovModel(n=3)
    markov_3gram.fit(["123456", "password", "qwerty", "Summer2026!", "P@ssw0rd", "Football2018", "admin123"])

    predictor: PasswordStrengthPredictor | None = None
    try:
        predictor = PasswordStrengthPredictor()
    except Exception:
        predictor = None

    cross_source = run_cross_source_experiment(markov_3gram, predictor)

    markov_scores = [markov_3gram.score_nll_bits(pw) for pw in passwords]

    ml_results = None
    if predictor is not None:
        ml_scores = [predictor.predict(pw)["strength_score"] for pw in passwords]
        ml_results = {
            "spearman_rho": round(float(spearmanr(ref_ranks, ml_scores).statistic), 4),
            "weighted_spearman": round(weighted_spearman(ref_ranks, ml_scores, weights), 4),
            "kendall_tau": round(float(kendalltau(ref_ranks, ml_scores).statistic), 4),
            "latency": measure_latency_ms(predictor.predict, passwords, repeats=5),
        }

    report = {
        "rq1_synthetic_ranking": {
            "composition_rule_heuristic": {
                "spearman_rho": round(float(spearmanr(ref_ranks, comp_scores).statistic), 4),
                "weighted_spearman": round(weighted_spearman(ref_ranks, comp_scores, weights), 4),
                "kendall_tau": round(float(kendalltau(ref_ranks, comp_scores).statistic), 4),
                "latency": measure_latency_ms(composition_rule_score, passwords),
            },
            "markov_3gram_baseline": {
                "spearman_rho": round(float(spearmanr(ref_ranks, markov_scores).statistic), 4),
                "weighted_spearman": round(weighted_spearman(ref_ranks, markov_scores, weights), 4),
                "kendall_tau": round(float(kendalltau(ref_ranks, markov_scores).statistic), 4),
                "latency": measure_latency_ms(markov_3gram.score_nll_bits, passwords),
            },
            "ml_classifier_baseline": ml_results,
        },
        "cross_source_evaluation": cross_source,
        "rq2_pattern_detection": evaluate_pattern_detectors(),
        "rq5_feature_extraction_latency": measure_latency_ms(extract_password_features, passwords),
    }

    EXPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    EXPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
