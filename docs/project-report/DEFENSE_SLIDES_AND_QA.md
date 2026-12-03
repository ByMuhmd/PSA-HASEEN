# Defense Presentation & Viva Q&A Guide

## 1. One-Minute Project Pitch

> **Password Security Advisor (HASEEN)** is a privacy-preserving, client-first web application that helps users create less guessable passwords. Unlike basic composition-rule meters that reward predictable choices like `Summer2026!`, HASEEN runs a `zxcvbn`-style guessability estimator and independent explainable pattern detectors inside a browser Web Worker. The raw password never leaves volatile browser memory. When the user explicitly requests a breach check (or enables check-on-blur), only the first 5 hex characters of a local SHA-1 hash are sent to the Have I Been Pwned v3 range API with padding enabled, and suffixes are compared locally. We evaluated the system with automated unit tests, Playwright privacy/latency tests across Desktop and Mobile, and cross-source Python benchmarks.

---

## 2. Suggested 10-Slide Defense Deck Outline

1. **Title Slide**: Password Security Advisor (HASEEN) — Privacy-Preserving, Pattern-Aware Password Assessment.
2. **Problem & Motivation**: Why LUDS composition rules fail (`Summer2026!` passes rules but is easily guessed) and why naive remote breach checks leak credentials.
3. **Literature Review**: Key takeaways from Castelluccia et al. (Markov), Wheeler (`zxcvbn`), Li et al. (C3 prefix leakage), Wang et al. (no single silver bullet), and Reaz & Wunder (entropy vs. guesswork).
4. **Client-First Architecture**: Diagram of Browser UI -> Web Worker (`zxcvbn` + Pattern Detectors) -> Optional HIBP k-Anonymity Range API, with strict CSP and zero telemetry.
5. **Explainable Feedback & UX**: 4 calibrated categories (`Very weak` / `Weak` / `Fair` / `Strong`), top 1–3 reasons, non-prescriptive advice (Passphrase/Random Generator), and accessibility.
6. **Live Demo**:
   - Typing `Summer2026!` -> immediate local pattern explanation (`Date or year suffix`, `Common word`).
   - Generating a 4-word Passphrase in `Generator`.
   - Running `Check Breach Exposure` on `123456` -> inspecting Network tab showing only `range/7C4A8`.
7. **Privacy & Threat Model**: What k-anonymity + `Add-Padding` protects, residual prefix metadata risks (Li et al.), and fail-closed `Could Not Check` behavior on API failure.
8. **Experimental Evaluation (Engineering & Privacy)**: Vitest (22/22), Playwright E2E (8/8 Desktop & Mobile), and `p95` local latency.
9. **Experimental Evaluation (ML & Cross-Source)**: `HistGradientBoostingClassifier` on RockYou (87.32% accuracy, 0.8430 weighted F1) vs. cross-source `10millionPasswords.csv` drift analysis (`3-gram Markov`, `Spearman`, `KL divergence`).
10. **Limitations, Future Work & Conclusion**: Pending human SUS usability study, Arabic/international keyboard support, and summary of contributions.

---

## 3. Expected Supervisor Viva Questions & Concise Answers

| Question | Concise, Evidence-Based Answer |
| --- | --- |
| **What algorithm is used?** | The MVP uses `zxcvbn`-style dynamic-programming pattern matching (`@zxcvbn-ts/core`), independent deterministic pattern detectors for explanations, and optional HIBP k-anonymity range lookup. A 3-gram Markov model and `HistGradientBoostingClassifier` are evaluated as Python research baselines. |
| **Why not entropy alone?** | Character-set entropy ($H_{\max} = L \cdot \log_2 |A|$) assumes independent, uniformly random draws. Human passwords contain dictionary words, dates, and keyboard walks. We show $H_{\max}$ only as an educational baseline, never as the main strength label. |
| **What is the accuracy of your system?** | For strength estimation, we prioritize rank correlation (`Spearman` / `Weighted Spearman`) and guessability calibration rather than a single accuracy percentage. For our supervised ML baseline trained on 400k RockYou + synthetic rows, held-out classification accuracy is **87.32%** (Weighted F1: **0.8430**), while cross-source testing confirms distribution drift across corpora. |
| **Does k-anonymity fully protect the password?** | No. Plaintext and the full SHA-1 hash never leave the browser, but the 5-char prefix still leaks bucket membership under certain threat models (Li et al., 2019). We mitigate this by never querying per keystroke, enabling `Add-Padding: true`, and never persisting prefixes. |
| **What happens if the HIBP API is down or offline?** | Local strength and pattern analysis continues working normally. The breach view explicitly displays `Offline` or `Could Not Check` (`unavailable`)—it never fails open by claiming `Not found in this dataset`. |
| **What is novel about this project?** | The novelty is the integrated, reproducible, client-first engineering and controlled evaluation across security, privacy, performance, and explainability—not a new cryptographic primitive. |
