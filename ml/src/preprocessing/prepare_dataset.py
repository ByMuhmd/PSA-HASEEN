"""Dataset loading, deduplication, and balanced training set preparation."""

from __future__ import annotations

import gzip
import random
import string
from pathlib import Path
from typing import Tuple

import pandas as pd


STRENGTH_LABELS = {
    0: "very_weak",
    1: "weak",
    2: "medium",
    3: "strong",
}

_SYLLABLE_BANK = [
    "kor", "ven", "tal", "mar", "zen", "pul", "dri", "fex", "gal", "hun",
    "jor", "kel", "lum", "nor", "pix", "qua", "rax", "sol", "tor", "vex",
    "wren", "yul", "zib", "brim", "clov", "dusk", "fern", "glint", "harb",
    "iron", "jade", "kestrel", "larch", "moss", "nebula", "oak", "pine",
    "quartz", "ridge", "slate", "thorn", "umber", "vale", "willow", "zephyr",
]

_SEPARATORS = ["-", "_", ".", "!", "#", "$", "%", "@", "&", "+"]


def load_rockyou_dataset(
    rockyou_path: str | Path,
    max_rows: int | None = None,
) -> pd.DataFrame:
    """Load newline-delimited RockYou passwords ordered by frequency rank."""
    passwords: list[str] = []
    ranks: list[int] = []
    seen: set[str] = set()

    with open(rockyou_path, "r", encoding="latin-1", errors="ignore") as f:
        for rank, raw in enumerate(f, start=1):
            pw = raw.rstrip("\r\n").strip()
            if not pw or pw in seen:
                continue
            seen.add(pw)
            passwords.append(pw)
            ranks.append(rank)
            if max_rows is not None and len(passwords) >= max_rows:
                break

    return pd.DataFrame({"password": passwords, "rank": ranks})


def load_all_leaked_datasets(
    common_path: str | Path | None = None,
    ten_million_path: str | Path | None = None,
    rockyou_path: str | Path | None = None,
    max_rockyou_rows: int | None = None,
) -> pd.DataFrame:
    """Load and merge all available leaked-password corpora, keeping lowest rank."""
    frames: list[pd.DataFrame] = []

    if common_path is not None and Path(common_path).exists():
        common_df = pd.read_csv(
            common_path,
            usecols=["password"],
            dtype={"password": str},
            keep_default_na=False,
        )
        common_df["password"] = common_df["password"].str.strip()
        common_df = common_df[common_df["password"].str.len() > 0].copy()
        common_df["rank"] = range(1, len(common_df) + 1)
        frames.append(common_df[["password", "rank"]])

    if ten_million_path is not None and Path(ten_million_path).exists():
        ten_m_df = pd.read_csv(
            ten_million_path,
            usecols=["rank", "password"],
            dtype={"password": str},
            keep_default_na=False,
        )
        ten_m_df["password"] = ten_m_df["password"].str.strip()
        ten_m_df = ten_m_df[ten_m_df["password"].str.len() > 0].copy()
        ten_m_df["rank"] = (
            pd.to_numeric(ten_m_df["rank"], errors="coerce")
            .fillna(1_000_000)
            .astype(int)
        )
        frames.append(ten_m_df[["password", "rank"]])

    if rockyou_path is not None and Path(rockyou_path).exists():
        frames.append(load_rockyou_dataset(rockyou_path, max_rows=max_rockyou_rows))

    if not frames:
        raise ValueError("No valid leaked dataset files found.")

    merged = pd.concat(frames, ignore_index=True)
    merged = merged.sort_values("rank", ascending=True).drop_duplicates(
        subset=["password"], keep="first"
    )
    return merged.reset_index(drop=True)


def load_leaked_datasets(
    common_path: str | Path,
    ten_million_path: str | Path,
) -> pd.DataFrame:
    """Load and merge both leaked-password CSV datasets, keeping best (lowest) rank."""
    common_df = pd.read_csv(
        common_path,
        usecols=["password"],
        dtype={"password": str},
        keep_default_na=False,
    )
    common_df["password"] = common_df["password"].str.strip()
    common_df = common_df[common_df["password"].str.len() > 0].copy()
    common_df["rank"] = range(1, len(common_df) + 1)

    ten_m_df = pd.read_csv(
        ten_million_path,
        usecols=["rank", "password"],
        dtype={"password": str},
        keep_default_na=False,
    )
    ten_m_df["password"] = ten_m_df["password"].str.strip()
    ten_m_df = ten_m_df[ten_m_df["password"].str.len() > 0].copy()
    ten_m_df["rank"] = pd.to_numeric(ten_m_df["rank"], errors="coerce").fillna(1_000_000).astype(int)

    merged = pd.concat([common_df[["password", "rank"]], ten_m_df[["password", "rank"]]], ignore_index=True)
    merged = merged.sort_values("rank", ascending=True).drop_duplicates(subset=["password"], keep="first")
    merged = merged.reset_index(drop=True)
    return merged


def _generate_medium_password(rng: random.Random) -> str:
    """Generate a synthetic medium-strength password (8-11 chars, 2-3 classes)."""
    mode = rng.random()
    if mode < 0.55:
        length = rng.randint(8, 11)
        pools = [string.ascii_lowercase, string.ascii_uppercase, string.digits]
        chosen_pools = rng.sample(pools, k=rng.randint(2, 3))
        chars = [rng.choice(p) for p in chosen_pools]
        all_chars = "".join(chosen_pools)
        chars.extend(rng.choice(all_chars) for _ in range(length - len(chars)))
        rng.shuffle(chars)
        return "".join(chars)
    # Two-syllable/word + digits pattern
    w1 = rng.choice(_SYLLABLE_BANK).capitalize()
    w2 = rng.choice(_SYLLABLE_BANK)
    sep = rng.choice(["", "-", "_", "."])
    digits = str(rng.randint(10, 999))
    return f"{w1}{sep}{w2}{digits}"


def _generate_strong_password(rng: random.Random) -> str:
    """Generate a synthetic strong password (12-22 chars, high entropy or passphrase)."""
    mode = rng.random()
    if mode < 0.65:
        length = rng.randint(12, 22)
        specials = "!@#$%^&*()-_=+[]{};:,.?"
        pools = [string.ascii_lowercase, string.ascii_uppercase, string.digits, specials]
        chars = [rng.choice(p) for p in pools]
        all_chars = "".join(pools)
        chars.extend(rng.choice(all_chars) for _ in range(length - len(chars)))
        rng.shuffle(chars)
        return "".join(chars)
    # Multi-word passphrase with separator, mixed case, and digits/symbols
    words = rng.sample(_SYLLABLE_BANK, k=rng.randint(3, 4))
    words = [w.capitalize() if rng.random() < 0.5 else w for w in words]
    sep = rng.choice(_SEPARATORS)
    suffix = f"{rng.randint(10, 99)}{rng.choice('!@#$%&*')}"
    return sep.join(words) + suffix


def build_training_dataset(
    common_path: str | Path | None = None,
    ten_million_path: str | Path | None = None,
    rockyou_path: str | Path | None = None,
    max_rockyou_rows: int | None = None,
    leaked_index_limit: int = 2_000_000,
    leaked_sample_size: int = 400_000,
    synthetic_medium_size: int = 200_000,
    synthetic_strong_size: int = 200_000,
    very_weak_rank_cutoff: int = 25_000,
    random_seed: int = 42,
) -> Tuple[pd.DataFrame, set[str]]:
    """Create a labeled multi-class dataset from all leaked passwords and synthetic controls."""
    merged_leaked = load_all_leaked_datasets(
        common_path=common_path,
        ten_million_path=ten_million_path,
        rockyou_path=rockyou_path,
        max_rockyou_rows=max_rockyou_rows,
    )

    leaked_set = set(merged_leaked["password"].iloc[:leaked_index_limit].tolist())

    very_weak_df = merged_leaked[merged_leaked["rank"] <= very_weak_rank_cutoff].copy()
    weak_pool_df = merged_leaked[merged_leaked["rank"] > very_weak_rank_cutoff].copy()

    half_leaked = leaked_sample_size // 2
    if len(very_weak_df) > half_leaked:
        very_weak_sample = very_weak_df.sample(n=half_leaked, random_state=random_seed)
    else:
        very_weak_sample = very_weak_df

    remaining_weak = leaked_sample_size - len(very_weak_sample)
    if len(weak_pool_df) > remaining_weak:
        weak_sample = weak_pool_df.sample(n=remaining_weak, random_state=random_seed)
    else:
        weak_sample = weak_pool_df

    very_weak_sample = very_weak_sample[["password"]].assign(label=0, source="leaked_top")
    weak_sample = weak_sample[["password"]].assign(label=1, source="leaked_tail")

    rng = random.Random(random_seed)

    medium_passwords: list[str] = []
    seen_medium: set[str] = set()
    while len(medium_passwords) < synthetic_medium_size:
        pw = _generate_medium_password(rng)
        if pw not in leaked_set and pw not in seen_medium:
            seen_medium.add(pw)
            medium_passwords.append(pw)

    strong_passwords: list[str] = []
    seen_strong: set[str] = set()
    while len(strong_passwords) < synthetic_strong_size:
        pw = _generate_strong_password(rng)
        if pw not in leaked_set and pw not in seen_strong and pw not in seen_medium:
            seen_strong.add(pw)
            strong_passwords.append(pw)

    medium_df = pd.DataFrame({"password": medium_passwords, "label": 2, "source": "synthetic_medium"})
    strong_df = pd.DataFrame({"password": strong_passwords, "label": 3, "source": "synthetic_strong"})

    dataset = pd.concat([very_weak_sample, weak_sample, medium_df, strong_df], ignore_index=True)
    dataset = dataset.sample(frac=1.0, random_state=random_seed).reset_index(drop=True)
    return dataset, leaked_set


def save_leaked_lookup(leaked_set: set[str], output_path: str | Path) -> None:
    """Save deduplicated leaked passwords as gzip-compressed newline-delimited text."""
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(output_path, "wt", encoding="utf-8") as f:
        for pw in sorted(leaked_set):
            f.write(pw + "\n")


def normalize_group_key(password: str) -> str:
    """Normalize case and digits so near-duplicate patterns stay in one split group."""
    import re

    return re.sub(r"\d", "#", password.lower())


def _generate_length_matched_control(
    length: int,
    rng: random.Random,
    strong: bool,
) -> str:
    """Generate a synthetic control password matched to `length` with varied alphabets."""
    if strong:
        pools = [
            string.ascii_lowercase + string.ascii_uppercase + string.digits + "!@#$%^&*_-+.?",
            string.ascii_letters + string.digits + "!@#$%&*",
        ]
    else:
        pools = [
            string.ascii_lowercase + string.digits,
            string.ascii_letters,
            string.ascii_letters + string.digits,
        ]
    alphabet = rng.choice(pools)
    return "".join(rng.choices(alphabet, k=max(1, length)))


def build_grouped_splits(
    common_path: str | Path | None = None,
    ten_million_path: str | Path | None = None,
    rockyou_path: str | Path | None = None,
    max_rockyou_rows: int | None = None,
    leaked_index_limit: int = 2_000_000,
    leaked_sample_size: int = 400_000,
    very_weak_rank_cutoff: int = 25_000,
    random_seed: int = 42,
) -> Tuple[dict[str, Tuple[list[str], list[int]]], set[str]]:
    """Build GroupShuffleSplit train/validation/test sets with 1:1 length-matched controls.

    Prevents pattern leakage across splits by grouping leaked passwords by
    `normalize_group_key` and generating unique, non-colliding synthetic controls
    matched 1:1 by length in each split.
    """
    import numpy as np
    from sklearn.model_selection import GroupShuffleSplit

    merged_leaked = load_all_leaked_datasets(
        common_path=common_path,
        ten_million_path=ten_million_path,
        rockyou_path=rockyou_path,
        max_rockyou_rows=max_rockyou_rows,
    )
    leaked_set = set(merged_leaked["password"].iloc[:leaked_index_limit].tolist())

    very_weak_df = merged_leaked[merged_leaked["rank"] <= very_weak_rank_cutoff].copy()
    weak_pool_df = merged_leaked[merged_leaked["rank"] > very_weak_rank_cutoff].copy()

    half_leaked = leaked_sample_size // 2
    very_weak_sample = (
        very_weak_df.sample(n=half_leaked, random_state=random_seed)
        if len(very_weak_df) > half_leaked
        else very_weak_df
    )
    remaining_weak = leaked_sample_size - len(very_weak_sample)
    weak_sample = (
        weak_pool_df.sample(n=remaining_weak, random_state=random_seed)
        if len(weak_pool_df) > remaining_weak
        else weak_pool_df
    )

    leaked_df = pd.concat(
        [
            very_weak_sample[["password"]].assign(label=0),
            weak_sample[["password"]].assign(label=1),
        ],
        ignore_index=True,
    )
    leaked_passwords = leaked_df["password"].tolist()
    leaked_labels = leaked_df["label"].tolist()
    groups = np.asarray([normalize_group_key(p) for p in leaked_passwords], dtype=object)

    trainval_idx, test_idx = next(
        GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=random_seed).split(
            leaked_passwords, groups=groups
        )
    )
    train_rel, val_rel = next(
        GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=random_seed + 1).split(
            trainval_idx, groups=groups[trainval_idx]
        )
    )
    split_indices = {
        "train": trainval_idx[train_rel],
        "validation": trainval_idx[val_rel],
        "test": test_idx,
    }

    assert not (set(groups[split_indices["train"]]) & set(groups[split_indices["test"]]))
    assert not (set(groups[split_indices["validation"]]) & set(groups[split_indices["test"]]))
    assert not (set(groups[split_indices["train"]]) & set(groups[split_indices["validation"]]))

    rng = random.Random(random_seed)
    used_groups = set(groups)
    all_leaked_corpus = set(merged_leaked["password"].tolist())
    splits: dict[str, Tuple[list[str], list[int]]] = {}

    for split_name, idxs in split_indices.items():
        pw_list = [leaked_passwords[i] for i in idxs]
        lbl_list = [leaked_labels[i] for i in idxs]
        ctrl_pws: list[str] = []
        ctrl_lbls: list[int] = []

        for j, pw in enumerate(pw_list):
            is_strong = (j % 2 == 1)
            attempts = 0
            while True:
                attempts += 1
                q = _generate_length_matched_control(len(pw), rng, strong=is_strong)
                g = normalize_group_key(q)
                if q not in all_leaked_corpus and g not in used_groups:
                    used_groups.add(g)
                    ctrl_pws.append(q)
                    ctrl_lbls.append(3 if is_strong else 2)
                    break
                if attempts > 200:
                    # Fallback for ultra-short lengths (1-3 chars) where normalized space is small
                    q = _generate_length_matched_control(max(len(pw), 6), rng, strong=is_strong)
                    g = normalize_group_key(q)
                    if q not in all_leaked_corpus and g not in used_groups:
                        used_groups.add(g)
                        ctrl_pws.append(q)
                        ctrl_lbls.append(3 if is_strong else 2)
                        break

        combined_pw = pw_list + ctrl_pws
        combined_lbl = lbl_list + ctrl_lbls
        order = rng.sample(range(len(combined_lbl)), len(combined_lbl))
        splits[split_name] = (
            [combined_pw[i] for i in order],
            [combined_lbl[i] for i in order],
        )

    return splits, leaked_set
