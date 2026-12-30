"""ASCII lexical feature extraction matching the Haseen_Advisor 20-feature model."""

from __future__ import annotations

import math
from collections import Counter
from typing import List, Sequence

import numpy as np

FEATURE_NAMES: List[str] = [
    "length",
    "lower",
    "upper",
    "digits",
    "other",
    "classes",
    "unique_ratio",
    "entropy_per_char",
    "repeat_run",
    "repeat_block",
    "sequence_triples",
    "keyboard_hits",
    "year_suffix",
    "upper_then_digits",
    "digit_run",
    "alpha_run",
    "transitions",
    "digit_fraction",
    "alpha_fraction",
    "common_word_flag",
]

_KEYBOARD = (
    "qwerty", "asdf", "zxcv", "qazwsx", "12345", "54321",
    "98765", "56789", "poiuy", "lkjh", "mnbv",
)
_COMMON = (
    "password", "welcome", "admin", "letmein", "changeme",
    "iloveyou", "football", "login", "qwerty",
)


def _max_run(s: str, predicate) -> int:
    best = cur = 0
    for ch in s:
        cur = cur + 1 if predicate(ch) else 0
        best = max(best, cur)
    return best


def extract_password_features(password: str) -> List[float]:
    """Extract the 20 ASCII lexical features expected by the v2.0 model."""
    n = len(password)
    if not n:
        return [0.0] * len(FEATURE_NAMES)

    lo = lambda c: "a" <= c <= "z"
    up = lambda c: "A" <= c <= "Z"
    di = lambda c: "0" <= c <= "9"
    al = lambda c: lo(c) or up(c)

    classes = [0 if lo(c) else 1 if up(c) else 2 if di(c) else 3 for c in password]
    counts = Counter(password)
    lower, upper, digit, other = [classes.count(i) for i in range(4)]
    entropy = -sum((v / n) * math.log2(v / n) for v in counts.values())

    rep = cur = 1
    for a, b in zip(password, password[1:]):
        cur = cur + 1 if a == b else 1
        rep = max(rep, cur)

    block = any(
        n >= 2 * k and any(password[i : i + k] == password[i + k : i + 2 * k] for i in range(n - 2 * k + 1))
        for k in (2, 3, 4, 5, 6)
    )
    q = password.lower()
    seq = 0
    for a, b, c in zip(q, q[1:], q[2:]):
        if (lo(a) and lo(b) and lo(c)) or (di(a) and di(b) and di(c)):
            if ord(b) - ord(a) == ord(c) - ord(b) and abs(ord(b) - ord(a)) == 1:
                seq += 1

    yr = int(password[-4:]) if n >= 4 and all(di(c) for c in password[-4:]) else 0

    return [
        float(n),
        float(lower),
        float(upper),
        float(digit),
        float(other),
        float(len(set(classes))),
        float(len(counts) / n),
        float(entropy),
        float(rep),
        float(int(block)),
        float(seq),
        float(sum(k in q for k in _KEYBOARD)),
        float(int(1950 <= yr <= 2099)),
        float(int(up(password[0]) and di(password[-1]))),
        float(_max_run(password, di)),
        float(_max_run(password, al)),
        float(sum(a != b for a, b in zip(classes, classes[1:]))),
        float(digit / n),
        float((lower + upper) / n),
        float(int(any(k in q for k in _COMMON))),
    ]


def extract_feature_matrix(passwords: Sequence[str]) -> np.ndarray:
    """Extract a 2D float32 feature matrix for a batch of passwords."""
    return np.asarray([extract_password_features(p) for p in passwords], dtype=np.float32)
