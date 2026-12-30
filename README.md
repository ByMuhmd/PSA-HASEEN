---
title: PSA-HASEEN ML Inference API
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: gradio
sdk_version: 5.20.0
app_file: app.py
pinned: false
---

# Password Security Advisor (PSA-HASEEN)

A privacy-preserving, pattern-aware password strength and breach assessment tool.

## Architecture Overview (Client-First MVP)

- **Browser-Only Strength & Pattern Analysis (`apps/frontend`)**:
  - Uses `@zxcvbn-ts/core` (with `language-common` and `language-en`) inside a **Web Worker** (`src/workers/analyzer.worker.ts`) for non-blocking guessability estimation.
  - Runs independent explainable pattern detectors (`src/services/patternDetectors.ts`) for keyboard walks, repetitions, ascending/descending sequences, date-like suffixes, and predictable leetspeak substitutions—used for clear explanations without duplicate numeric penalties.
  - Composes feedback (`src/services/feedbackComposer.ts`) with the top 1–3 reasons and actionable guidance (suggesting longer unrelated passphrases or unique random passwords, never suggesting appending `!` or `123`).
- **Privacy-Preserving Breach Lookup (`src/services/hibpService.ts`)**:
  - Computes `SHA-1(UTF-8(password))` locally in volatile browser memory.
  - Sends **only the first 5 hex characters** to `https://api.pwnedpasswords.com/range/{prefix}` with `Add-Padding: true`.
  - Compares the remaining 35-character suffix locally.
  - Runs only on explicit user action or optional blur (never per keystroke), and distinguishes `found`, `not_found` ("Not found in this dataset"), `offline`, and `unavailable`.
- **Shared Contracts (`packages/contracts`)**:
  - JSON Schema (`schemas/password-assessment.schema.json`) and TypeScript types (`types/assessment.ts`).
- **Research & Baseline Evaluation (`ml/`)**:
  - Feature engineering, training, and baseline/ablation evaluation (`ml/src/evaluation/benchmark_baselines.py`) comparing composition-rule heuristics, Markov n-gram baselines, pattern detectors, and the ML classifier.

## Quick Start

### Frontend (React + TypeScript + Vite)

```bash
cd apps/frontend
npm install
npm run dev
```

Run tests and production build:

```bash
cd apps/frontend
npm test
npm run build
```

### Python Research & Baseline Evaluation

```bash
.venv\Scripts\python.exe ml/src/evaluation/benchmark_baselines.py
```
