# Password Security Advisor (PSA-HASEEN) — Final Project Report

**Title:** Password Security Advisor: A Privacy-Preserving, Pattern-Aware Password Strength and Breach Assessment Tool  
**Department:** Computer Science  
**Architecture:** Client-First Web Application (React + TypeScript + Web Worker) & Python Research Evaluation Pipeline

---

## 1. Executive Summary & Contribution

Password Security Advisor (HASEEN) is a browser-first web application that estimates how easily a user-created password may be guessed, explains predictable human patterns, and optionally checks whether the password appears in a known compromised-password corpus using k-anonymity.

**Defensible Contribution Statement:**  
This project does not claim a new cryptographic primitive or a novel password-guessing algorithm. Its contribution is the design, implementation, and controlled evaluation of a reproducible, client-first prototype that unifies:
1. Pattern-aware guessability estimation (`@zxcvbn-ts/core` in a Web Worker),
2. Independent explainable pattern detectors without duplicate arbitrary score penalties,
3. Privacy-conscious compromised-password lookup (HIBP Pwned Passwords v3 range API with 5-char SHA-1 prefix and `Add-Padding: true`),
4. Accessible real-time guidance (keyboard navigation, screen-reader live regions, high-contrast glassmorphic UI, and a CSPRNG Random/Passphrase generator).

---

## 2. Literature Synthesis

| Study | Method | Key Insight for PSA-HASEEN |
| --- | --- | --- |
| Castelluccia et al. (NDSS 2012) [1] | Character n-gram Markov models | Models password likelihood; sensitive to training-corpus drift. Used as a research baseline (`3-gram Markov`). |
| Wheeler (USENIX Security 2016) [2] | `zxcvbn` ranked dictionaries + DP | Lightweight, interpretable, millisecond-scale guessability estimation. Selected as primary local estimator. |
| Li et al. (ACM CCS 2019) [3] | Compromised-credential checking (C3) | Hash-prefix k-anonymity reduces direct disclosure but still leaks prefix metadata; never query per keystroke. |
| Wang et al. (USENIX Security 2023) [4] | Cross-meter evaluation (12 meters) | No single meter dominates all online/offline scenarios; report rank correlations and distribution metrics rather than one universal accuracy. |
| Reaz & Wunder (arXiv 2024, preprint) [5] | Expectation entropy proposal | Motivates distinguishing combinatorial entropy ($H_{\max}$) from guess rank; not used as a validated meter. |

---

## 3. System Architecture & Privacy Boundary

- **Password Input (`CheckerView.tsx`, `usePasswordAdvisor.ts`)**: Stored strictly in volatile React/ref memory; cleared on Clear button click, `pagehide`, and `beforeunload`. Zero password telemetry.
- **Local Analysis Engine (`analyzer.worker.ts`, `zxcvbnEngine.ts`, `patternDetectors.ts`, `feedbackComposer.ts`)**: Runs off the main thread in a Web Worker. Combines `zxcvbn` sequence decomposition with deterministic explainable detectors (`keyboard_walk`, `repetition`, `sequence`, `date_suffix`, `leetspeak`, `short_length`). Raw character-set entropy ($H_{\max}$) is computed solely as an educational baseline.
- **Breach Checker (`hibpService.ts`, `BreachCheckView.tsx`)**: Triggered only on explicit button click or opt-in blur. Computes `SHA-1(UTF-8(password))` locally, transmits only the 5-hex-char prefix over HTTPS to `https://api.pwnedpasswords.com/range/{prefix}` with `Add-Padding: true`, and compares the remaining 35-char suffix locally. Distinguishes `checking`, `found`, `not_found` ("Not found in this dataset"), `offline`, and `unavailable` ("Could not check").
- **Password Generator (`PasswordGeneratorView.tsx`, `passwordGenerator.ts`)**: Uses `crypto.getRandomValues()` for both Random Character passwords and 4–8 word Passphrases.
- **Content Security Policy (`index.html`)**: Restricts `connect-src` to `'self'` and `https://api.pwnedpasswords.com`, with `form-action 'none'` and `object-src 'none'`.

---

## 4. Measured Experimental & Verification Results

### 4.1 Frontend Automated Tests & Build
- **Unit & Integration Tests (`vitest run`)**: **22 / 22 passing** across 4 test suites (`patternDetectors.test.ts`, `feedbackComposer.test.ts`, `hibpService.test.ts`, `App.test.tsx`).
- **End-to-End, Network Privacy (RQ3), Failure Modes & Latency (`playwright test`)**: **8 / 8 passing** across **Desktop Chromium** and **Mobile Chromium**:
  - Verified zero external network requests during typing and exact 5-char prefix transmission (`5BAA6`) on explicit check.
  - Verified HTTP 503 failure renders `Could Not Check` rather than `Not Found in This Dataset`.
  - Verified warm UI + Worker round-trip latency `p95 < 500 ms` on both Desktop and Mobile profiles.
- **Production Build (`tsc -b && vite build`)**: Compiled with zero TypeScript or bundler errors.
- **Live HIBP v3 Verification**: Tested `"123456"` against `https://api.pwnedpasswords.com/range/7C4A8` (`HTTP 200 OK`), displaying `Exposed in breach corpus` (`210,463,629 occurrences`).

### 4.2 ML & Cross-Source Research Baselines (`ml/`)
- **Supervised ML Classifier (`HistGradientBoostingClassifier`, 25 lexical/structural/entropy features)**:
  - Dataset: 400,000 stratified rows (`rockyou.txt` top/tail + synthetic medium/strong controls; 1,000,000 leaked passwords indexed).
  - Held-out test split (20%): **Accuracy = 0.8732**, **Macro F1 = 0.7642**, **Weighted F1 = 0.8430**.
- **Cross-Source Generalization (`rockyou.txt` 100k train -> `10millionPasswords.csv` 5,000 deduplicated non-overlapping held-out)**:
  - Composition-rule heuristic: `spearman_rho = 0.2373`, `weighted_spearman = 0.3312`, `kl_divergence_bits = 12.2831`.
  - 3-gram Markov baseline: `spearman_rho = 0.0511`, `weighted_spearman = 0.0458`, `kl_divergence_bits = 12.2831`.
  - ML classifier (1k subset): `spearman_rho = -0.0153`, `weighted_spearman = 0.0646`.
  - *Interpretation*: Confirms distribution drift across distinct password corpora, validating the literature conclusion [1, 4] that corpus-trained models do not transfer universally without adaptation.
- **Pattern Detector Benchmark (16-case synthetic set, RQ2)**:
  - `keyboard_walk`: Precision `1.0000`, Recall `1.0000`, F1 `1.0000`
  - `date_suffix`: Precision `1.0000`, Recall `1.0000`, F1 `1.0000`
  - `repetition`: Precision `0.6667`, Recall `1.0000`, F1 `0.8000`
  - `sequence`: Precision `0.6000`, Recall `1.0000`, F1 `0.7500`
  - `leetspeak`: Precision `0.5000`, Recall `1.0000`, F1 `0.6667`
- **Feature Extraction Latency (RQ5)**: `p50 = 0.0467 ms`, `p95 = 0.0999 ms`.

---

## 5. Limitations & Pending Human Usability Study

1. **Usability Study (RQ4)**: System Usability Scale (SUS), task completion rate, time-on-task, and comprehension questions are designed and documented in the protocol (`MoreView.tsx` -> Usability Study), awaiting participant recruitment and IRB/supervisor approval. No real user credentials may be collected.
2. **Language & Keyboard Coverage**: Current dictionaries and spatial graphs target English and US QWERTY; localized names and Arabic/international layouts remain future work.
3. **Browser Runtime Trust**: Client-side processing protects against server-side logging, but cannot defend against a compromised browser extension or XSS in a modified runtime.

---

## 6. References

1. C. Castelluccia, M. Dürmuth, and D. Perito, "Adaptive Password-Strength Meters from Markov Models," *NDSS*, 2012.
2. D. L. Wheeler, "zxcvbn: Low-Budget Password Strength Estimation," *USENIX Security*, 2016.
3. L. Li et al., "Protocols for Checking Compromised Credentials," *ACM CCS*, 2019, pp. 1387–1403.
4. D. Wang et al., "No Single Silver Bullet: Measuring the Accuracy of Password Strength Meters," *USENIX Security*, 2023, pp. 947–964.
5. K. Reaz and G. Wunder, "Expectation Entropy as a Password Strength Metric," *arXiv:2404.16853*, 2024 (preprint).
6. Have I Been Pwned, "Pwned Passwords API – Range Search and k-Anonymity," https://haveibeenpwned.com/API/v3#PwnedPasswords.
