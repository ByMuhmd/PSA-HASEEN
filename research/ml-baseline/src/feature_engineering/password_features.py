"""Fast lexical, structural, and entropy feature extraction for password security."""

from __future__ import annotations

import math
from collections import Counter
from typing import Iterable, List

import numpy as np

KEYBOARD_WALKS = (
    "qwerty", "qwert", "werty", "ertyu", "rtyui", "tyuio", "yuiop",
    "asdfg", "sdfgh", "dfghj", "fghjk", "ghjkl",
    "zxcvb", "xcvbn", "cvbnm",
    "qazwsx", "1qaz", "2wsx", "3edc", "qwe", "asd", "zxc",
    "12345", "23456", "34567", "45678", "56789", "67890",
    "09876", "98765", "87654", "76543", "65432", "54321",
)

LEET_CHARS = set("@013457$!")

FEATURE_NAMES: List[str] = [
    "length",
    "num_lower",
    "num_upper",
    "num_digits",
    "num_special",
    "ratio_lower",
    "ratio_upper",
    "ratio_digits",
    "ratio_special",
    "char_classes",
    "unique_chars",
    "unique_ratio",
    "shannon_entropy_bits",
    "max_consecutive_repeat",
    "max_digit_run",
    "max_alpha_run",
    "sequential_digit_runs",
    "sequential_alpha_runs",
    "keyboard_walk_hits",
    "starts_upper_ends_digit",
    "ends_with_year",
    "digit_only",
    "alpha_only",
    "leet_count",
    "char_class_transitions",
]


def _char_class(ch: str) -> int:
    if "a" <= ch <= "z":
        return 0
    if "A" <= ch <= "Z":
        return 1
    if "0" <= ch <= "9":
        return 2
    return 3


def extract_password_features(password: str) -> List[float]:
    """Extract 25 security-relevant features from a single password string."""
    n = len(password)
    if n == 0:
        return [0.0] * len(FEATURE_NAMES)

    num_lower = 0
    num_upper = 0
    num_digits = 0
    num_special = 0
    leet_count = 0

    max_repeat = 1
    curr_repeat = 1
    max_digit_run = 0
    curr_digit_run = 0
    max_alpha_run = 0
    curr_alpha_run = 0
    transitions = 0

    prev_ch = ""
    prev_cls = -1

    for idx, ch in enumerate(password):
        if "a" <= ch <= "z":
            num_lower += 1
            cls = 0
            curr_alpha_run += 1
            if curr_alpha_run > max_alpha_run:
                max_alpha_run = curr_alpha_run
            curr_digit_run = 0
        elif "A" <= ch <= "Z":
            num_upper += 1
            cls = 1
            curr_alpha_run += 1
            if curr_alpha_run > max_alpha_run:
                max_alpha_run = curr_alpha_run
            curr_digit_run = 0
        elif "0" <= ch <= "9":
            num_digits += 1
            cls = 2
            curr_digit_run += 1
            if curr_digit_run > max_digit_run:
                max_digit_run = curr_digit_run
            curr_alpha_run = 0
        else:
            num_special += 1
            cls = 3
            curr_digit_run = 0
            curr_alpha_run = 0

        if ch in LEET_CHARS:
            leet_count += 1

        if idx > 0:
            if ch == prev_ch:
                curr_repeat += 1
                if curr_repeat > max_repeat:
                    max_repeat = curr_repeat
            else:
                curr_repeat = 1
            if cls != prev_cls:
                transitions += 1

        prev_ch = ch
        prev_cls = cls

    counts = Counter(password)
    unique_chars = len(counts)
    entropy_per_char = -sum((c / n) * math.log2(c / n) for c in counts.values())
    shannon_entropy_bits = entropy_per_char * n

    char_classes = int(num_lower > 0) + int(num_upper > 0) + int(num_digits > 0) + int(num_special > 0)

    # Sequential 3+ digit or alpha runs (ascending or descending)
    seq_digit_runs = 0
    seq_alpha_runs = 0
    lower_pw = password.lower()
    if n >= 3:
        for i in range(n - 2):
            c1, c2, c3 = lower_pw[i], lower_pw[i + 1], lower_pw[i + 2]
            o1, o2, o3 = ord(c1), ord(c2), ord(c3)
            if "0" <= c1 <= "9" and "0" <= c2 <= "9" and "0" <= c3 <= "9":
                if (o2 - o1 == 1 and o3 - o2 == 1) or (o1 - o2 == 1 and o2 - o3 == 1):
                    seq_digit_runs += 1
            elif "a" <= c1 <= "z" and "a" <= c2 <= "z" and "a" <= c3 <= "z":
                if (o2 - o1 == 1 and o3 - o2 == 1) or (o1 - o2 == 1 and o2 - o3 == 1):
                    seq_alpha_runs += 1

    keyboard_hits = sum(1 for walk in KEYBOARD_WALKS if walk in lower_pw)
    starts_upper_ends_digit = float(("A" <= password[0] <= "Z") and ("0" <= password[-1] <= "9"))

    ends_with_year = 0.0
    if n >= 4 and password[-4:].isascii() and password[-4:].isdigit():
        year_val = int(password[-4:])
        if 1950 <= year_val <= 2030:
            ends_with_year = 1.0

    digit_only = float(num_digits == n)
    alpha_only = float((num_lower + num_upper) == n)

    return [
        float(n),
        float(num_lower),
        float(num_upper),
        float(num_digits),
        float(num_special),
        num_lower / n,
        num_upper / n,
        num_digits / n,
        num_special / n,
        float(char_classes),
        float(unique_chars),
        unique_chars / n,
        shannon_entropy_bits,
        float(max_repeat),
        float(max_digit_run),
        float(max_alpha_run),
        float(seq_digit_runs),
        float(seq_alpha_runs),
        float(keyboard_hits),
        starts_upper_ends_digit,
        ends_with_year,
        digit_only,
        alpha_only,
        float(leet_count),
        float(transitions),
    ]


def extract_feature_matrix(passwords: Iterable[str]) -> np.ndarray:
    """Convert an iterable of passwords into a 2D float32 numpy array."""
    rows = [extract_password_features(pw) for pw in passwords]
    return np.asarray(rows, dtype=np.float32)
