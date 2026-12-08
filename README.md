# Password Security Advisor (PSA-HASEEN)

A privacy-preserving, pattern-aware password strength and breach assessment tool.

## Architecture Overview (Client-First)

The production app is **client-only**: strength analysis runs entirely in
the browser (zxcvbn + explainable pattern detectors), and breach lookup uses
the HIBP k-anonymity range API (only the first 5 SHA-1 hex characters leave
the browser). There is no backend service and no ML model runs in
production. The trained ML classifier is research-only and lives under
`research/ml-baseline/` — it is not imported by any app code, not deployed,
and not part of the production CI path.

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
- **Research & Baseline Evaluation (`research/ml-baseline/`)**:
  - Feature engineering, training, and baseline/ablation evaluation (`research/ml-baseline/src/evaluation/benchmark_baselines.py`) comparing composition-rule heuristics, Markov n-gram baselines, pattern detectors, and the ML classifier.
  - Offline research only — see `research/ml-baseline/README.md`.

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
python research/ml-baseline/src/evaluation/benchmark_baselines.py
```
