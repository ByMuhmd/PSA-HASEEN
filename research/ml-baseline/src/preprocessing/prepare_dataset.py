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
