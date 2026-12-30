# HASEEN — Password Security Advisor
### Technical Project Documentation & System Specification

**Live Web Application:** https://haseen-psa.vercel.app  
**ML Inference Space:** https://huggingface.co/spaces/unshreif/psa-haseen-api  
**Repository:** `ByMuhmd/PSA-HASEEN`  

---

## 1. Introduction

**HASEEN (Password Security Advisor)** is a privacy-preserving, pattern-aware password strength evaluation and breach assessment platform. It is designed to help users understand how vulnerable a password is to modern guessing attacks, identify the exact human patterns that weaken it, optionally verify whether it has appeared in known data breaches using k-anonymity, and generate cryptographically strong passwords and passphrases.

The platform combines a **Client-First Web Application** (React, TypeScript, Web Workers) with a **Zero-Plaintext Machine Learning Inference API** (FastAPI, scikit-learn, Hugging Face Spaces), ensuring that raw plaintext passwords never leave the user's browser.

---

## 2. Motivation

Conventional password strength meters and online password checkers suffer from four critical limitations:

1. **False Confidence from Checklist Rules:** Traditional meters rely on rigid character-class rules (e.g., *"at least 8 characters, 1 uppercase, 1 digit, 1 symbol"*). Predictable passwords such as `P@ssw0rd2024!` pass these checks despite being trivial for modern rule-based and dictionary cracking tools.
2. **Privacy Exposure on Remote Servers:** Many online password checkers transmit the user's raw password over the network to a backend server for evaluation, creating unnecessary interception, logging, and trust risks.
3. **Opaque Scoring Without Guidance:** Most meters output only a generic label or percentage without explaining *which* structural habit (keyboard walk, repetition, year suffix, leetspeak) caused the weakness or how to fix it.
4. **Data Leakage & Length Bias in ML Models:** Naive machine learning password classifiers often split datasets randomly—allowing near-duplicate patterns (e.g., `ahmed123` and `ahmed456`) to leak between training and test sets—or rely on password length alone rather than genuine structural patterns.

HASEEN was built to solve all four problems in a unified, verifiable, and user-friendly system.

---

## 3. Contribution

HASEEN delivers five concrete engineering and research contributions:

1. **Client-First Zero-Knowledge Analysis:** Executes 100% of parsing, `zxcvbn` sequence decomposition, deterministic pattern detection, and feature extraction locally inside a browser Web Worker (`analyzer.worker.ts`), with volatile memory cleared on reset, `pagehide`, and `beforeunload`.
2. **Zero-Plaintext ML Inference (`/api/v1/predict-hashed`):** Integrates a trained `HistGradientBoostingClassifier` without ever transmitting the plaintext password. The browser extracts 20 numeric lexical features and a local SHA-1 hash, sending only those signals over HTTPS.
3. **Opt-In k-Anonymity Breach Verification:** Integrates the Have I Been Pwned (HIBP) Pwned Passwords v3 range API using only a 5-character SHA-1 prefix with `Add-Padding: true`, triggered strictly on explicit user action or opt-in blur (never per keystroke), with fail-closed error handling (`Could not check` on network failure).
4. **Leak-Free ML Training & Benchmarking Methodology:** Trains and evaluates the ML model (`v2.0`) using `GroupShuffleSplit` over case-and-digit-normalized groups (`re.sub(r'\d', '#', p.lower())`), 1:1 length-matched synthetic controls, and validation-based model selection across `Length baseline`, `Decision Tree`, and `HistGradientBoosting` (`93.82%` held-out test accuracy).
5. **Accessible UX & Built-In Transparency Tools:** Provides a responsive, keyboard- and screen-reader-accessible interface alongside built-in inspection tabs (`Methodology Inspector`, `Privacy Audit`, `Developer Playground`, and `Usability Study`).

---

## 4. How the Product Was Built (System Architecture)

HASEEN is organized into three decoupled layers:

### 4.1 Frontend Application (`apps/frontend`)
- **Stack:** React 18, TypeScript 5.7, Vite 6, Lucide Icons, custom responsive CSS, and PWA Service Worker support.
- **Hosted On:** Vercel (`https://haseen-psa.vercel.app`) with strict Content Security Policy (CSP) in `index.html` restricting `connect-src` to `'self'`, `https://api.pwnedpasswords.com`, and `https://*.hf.space`.
- **Core Modules:**
  - `usePasswordAdvisor.ts`: Manages volatile password state, Web Worker messaging, debounced evaluation, and automatic memory wiping on navigation/unload.
  - `analyzer.worker.ts` & `zxcvbnEngine.ts`: Runs `@zxcvbn-ts/core` (`language-common`, `language-en`) off the main UI thread.
  - `patternDetectors.ts` & `feedbackComposer.ts`: Independently detects `keyboard_walk`, `repetition`, `sequence`, `date_suffix`, `leetspeak`, and `short_length`, mapping `guessesLog10` into four calibrated tiers (`Very Weak`, `Weak`, `Fair`, `Strong`) and surfacing up to 3 prioritized remediation tips.
  - `featureExtractor.ts`: Computes the exact 20 ASCII lexical features in the browser for zero-plaintext ML inference.
  - `hibpService.ts`: Performs local SHA-1 hashing, sends the 5-char prefix to HIBP v3 with `Add-Padding: true`, and matches suffixes locally.
  - `passwordGenerator.ts`: Generates Random Passwords and 4–8 word Passphrases using `window.crypto.getRandomValues()`.

### 4.2 Machine Learning Pipeline (`ml/`)
- **Algorithm & Artifact:** `HistGradientBoostingClassifier` (`v2.0`, `211 KB` serialized in `ml/models/exports/password_strength_model.joblib`).
- **Dataset & Splitting:** Built on 80,000 ASCII passwords (length 8–64) from `bhavikbb/password-strength-classifier-dataset` paired 1:1 by length with 80,000 synthetic uniform random reference controls (`160,000` total samples: `96,242` train, `31,714` validation, `32,044` test).
- **Anti-Leakage Strategy:** Grouped by normalized pattern (`re.sub(r'\d', '#', p.lower())`) via `GroupShuffleSplit` so no pattern group overlaps between train, validation, and test splits.
- **20 Extracted Features:** `length`, `lower`, `upper`, `digits`, `other`, `classes`, `unique_ratio`, `entropy_per_char`, `repeat_run`, `repeat_block`, `sequence_triples`, `keyboard_hits`, `year_suffix`, `upper_then_digits`, `digit_run`, `alpha_run`, `transitions`, `digit_fraction`, `alpha_fraction`, and `common_word_flag`.
- **Model Selection Results:** Outperformed `Length baseline` (`50.00%` accuracy) and `Decision Tree`, achieving **`93.82%` accuracy** and **`0.9382` Macro F1** on the held-out test set.

### 4.3 Backend Inference API (`apps/backend` & `app.py`)
- **Stack:** FastAPI, Uvicorn, Pydantic v2, Joblib, NumPy, Gradio 5.
- **Hosted On:** Hugging Face Spaces (`https://huggingface.co/spaces/unshreif/psa-haseen-api`) via `app.py` and `infrastructure/huggingface/app.py`.
- **Endpoints:**
  - `GET /api/v1/health`: Verifies model readiness (`model_loaded: true`).
  - `POST /api/v1/predict`: Accepts password input (`1–256` chars) for direct demo/API testing.
  - `POST /api/v1/predict-hashed`: Accepts the 20 numeric features + 40-char uppercase `SHA-1` hash (zero plaintext), runs `predict_proba` via `PasswordStrengthPredictor`, checks the local leaked-password SHA-1 index, and returns class probabilities, score (`0–100`), and inference latency.

---

## 5. How Everything Works (End-to-End Runtime Flow)

1. **User Enters Password:** Input is held in volatile React state only; zero keystrokes are logged or sent to any server.
2. **Local Off-Thread Analysis (< 500 ms):** The Web Worker runs `zxcvbn` + deterministic pattern detectors and immediately updates the 4-tier Strength Meter, crack-time estimate, and up to 3 explainable weakness reasons.
3. **Zero-Plaintext ML Enrichment:** `mlApiService.ts` extracts the 20 numeric features + SHA-1 hash locally and calls `POST /api/v1/predict-hashed` on the Hugging Face FastAPI endpoint (`VITE_ML_API_URL`) to return the ML risk classification and probability score.
4. **Opt-In Breach Check:** Only when the user clicks *Check Breach Exposure* (or enables blur auto-check), `hibpService.ts` hashes the password locally with SHA-1, sends only the first 5 hex characters to `api.pwnedpasswords.com/range/{prefix}` with `Add-Padding: true`, and checks the full 35-char suffix locally.
5. **Password Generation & Cleanup:** Users can generate strong random passwords or passphrases locally via `crypto.getRandomValues()`. All sensitive input is wiped on Clear or page exit.

---

## 6. Verification & Quality Assurance

| Layer | Test Suite / Method | Measured Result |
| :--- | :--- | :--- |
| **Frontend Unit & Integration** | Vitest + React Testing Library | **22 / 22 passing** (detectors, feedback composer, HIBP k-anonymity, UI state) |
| **Backend ML API** | Pytest + FastAPI `TestClient` | **4 / 4 passing** (`/health`, `/predict`, `/predict-hashed`) |
| **End-to-End & Privacy** | Playwright (Desktop & Mobile Chromium) | **8 / 8 passing** (zero network leak on typing, 5-char prefix isolation, HTTP 503 fail-safe) |
| **Production Build** | TypeScript + Vite (`tsc -b && vite build`) | **0 errors**, deployed to `https://haseen-psa.vercel.app` |
| **ML Evaluation** | Held-out `GroupShuffleSplit` (`32,044` samples) | **93.82% Accuracy**, **0.9382 Macro F1** |

---

## 7. Future AI Integration (Requirements & Recommendations)

To evolve HASEEN from a 20-feature tabular classifier into an adaptive, next-generation AI security advisor while preserving zero-knowledge privacy:

### 7.1 Requirements
1. **Data Requirements:** Multi-corpus deduplicated datasets with regional/cultural coverage (including Franco-Arabic / Arabizi transliterations and bilingual keyboard layouts), strictly sanitized of PII.
2. **Model Requirements:** Compact quantized architecture (INT8/FP16, `< 5–10 MB`) with `< 100 ms` inference latency and explainability (SHAP or character-span attribution).
3. **Privacy Requirements:** In-browser inference via **ONNX Runtime Web** / **WebGPU** inside `analyzer.worker.ts`; any cloud LLM coaching must receive **metadata tags only**, never plaintext passwords.
4. **Evaluation Requirements:** Cross-corpus generalization benchmarks and rank-correlation calibration (Spearman $\rho$) against realistic attacker guess budgets.

### 7.2 Strategic Recommendations
1. **In-Browser Quantized AI (ONNX Runtime Web):** Run quantized neural/GBDT models directly inside the Web Worker for offline, zero-server-cost inference.
2. **Hybrid Ensemble Scoring:** Combine `zxcvbn` + AI estimator + HIBP k-anonymity with calibrated weights.
3. **Metadata-Only LLM Security Coach:** Translate anonymized structural tags into tailored Arabic/English remediation guidance.
4. **Local-Only Personal Context Guard:** Allow users to enter optional personal hints in volatile memory to catch OSINT-guessable passwords.
5. **Franco-Arabic & Bilingual Keyboard Intelligence:** Train detectors on Arabic-to-English QWERTY mappings and regional naming patterns.
