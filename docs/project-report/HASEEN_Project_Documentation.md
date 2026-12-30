# HASEEN — Password Security Advisor
### Professional Project Overview, Architecture & Future AI Roadmap

**Live Application:** https://haseen-psa.vercel.app  
**Repository:** `PSA-HASEEN`  
**Architecture Model:** Privacy-Preserving Client-First Web Application  

---

## 1. Executive Summary

**HASEEN (Password Security Advisor)** is a privacy-first, pattern-aware web application designed to help users evaluate password strength, understand *why* a password is vulnerable, optionally verify exposure in known data breaches using k-anonymity, and generate cryptographically strong passwords and passphrases.

Unlike traditional password meters that rely on simplistic character-checklist rules (e.g., *"must contain 1 uppercase, 1 symbol"*) or transmit passwords to remote servers for analysis, HASEEN performs **100% of password analysis locally inside the user's browser** using a dedicated Web Worker. No plaintext password is ever stored, logged, or transmitted over the network.

---

## 2. Core Problem & Design Philosophy

Most users create passwords using predictable human strategies: keyboard walks (`qwerty`, `asdf123`), repeated characters, sequential digits, leetspeak substitutions (`P@ssw0rd`), or appended birth years (`1998`, `2001`). Legacy meters fail in two ways:
1. **False Confidence:** A password like `P@ssw0rd2024!` satisfies typical complexity rules while remaining trivial for modern cracking tools.
2. **Privacy Risk:** Sending raw passwords to a backend API introduces unnecessary interception, logging, and trust risks.

HASEEN addresses both problems through four core principles:
- **Zero-Knowledge Local Analysis:** All parsing, scoring, and pattern detection happen in volatile browser memory off the main UI thread.
- **Explainable Feedback:** Users receive clear, actionable reasons (up to 3 prioritized weaknesses) rather than an opaque score.
- **Opt-In k-Anonymity Breach Lookup:** Breach checking is strictly separated from typing and transmits only a 5-character SHA-1 hash prefix.
- **Accessible & Modern UX:** High-contrast interface, keyboard navigation, screen-reader live regions, and responsive Desktop/Mobile layouts.

---

## 3. Current System Architecture

```mermaid
flowchart LR
    U["User Input (Volatile React State)"] --> W["Web Worker (analyzer.worker.ts)"]
    W --> Z["zxcvbn Engine (@zxcvbn-ts/core)"]
    W --> P["Deterministic Pattern Detectors"]
    Z --> F["Feedback Composer"]
    P --> F
    F --> UI["Strength Meter & Actionable Guidance"]

    U -. "Explicit Click / Opt-in Blur" .-> H["Local SHA-1 Hasher"]
    H -->|"5-Char Prefix + Add-Padding: true"| HIBP["HIBP Pwned Passwords API v3"]
    HIBP -->|"Suffix Range"| H
    H --> UI
```

### Architectural Layers
1. **Volatile Input Layer (`usePasswordAdvisor.ts`, `CheckerView.tsx`)**
   - Passwords exist solely in transient React state and are automatically wiped on reset, `pagehide`, and `beforeunload`.
   - Zero analytics or password telemetry.
2. **Off-Thread Analysis Engine (`analyzer.worker.ts`)**
   - Executes `@zxcvbn-ts/core` (ranked dictionary matching + dynamic programming) alongside independent deterministic detectors (`keyboard_walk`, `repetition`, `sequence`, `date_suffix`, `leetspeak`, `short_length`).
   - Computes combinatorial entropy ($H_{\max}$) strictly as an educational reference alongside realistic guessability (`guessesLog10`).
3. **Feedback Composer (`feedbackComposer.ts`)**
   - Maps estimated guessability into four calibrated tiers: `Very Weak`, `Weak`, `Fair`, and `Strong`.
   - Surfaces concise, human-readable remediation tips without applying duplicate score penalties.
4. **Privacy-Preserving Breach Checker (`hibpService.ts`, `BreachCheckView.tsx`)**
   - Never triggered on keystroke; runs only on explicit user action or opt-in blur.
   - Hashes the password locally with SHA-1, sends only the **first 5 hex characters** over HTTPS with `Add-Padding: true` to `api.pwnedpasswords.com`, and checks the full suffix locally.
   - Enforces fail-closed error handling: network or API failures clearly report `Could not check` rather than falsely claiming `Not found`.
5. **CSPRNG Generator (`passwordGenerator.ts`, `PasswordGeneratorView.tsx`)**
   - Generates high-entropy **Random Passwords** and **4–8 word Passphrases** using `window.crypto.getRandomValues()`.
6. **Hardened Security Boundary (`index.html`)**
   - Enforces a strict Content Security Policy (CSP): `connect-src 'self' https://api.pwnedpasswords.com`, `form-action 'none'`, `object-src 'none'`.

---

## 4. Key Features & Capabilities

| Feature | Description | Privacy / Security Guarantee |
| :--- | :--- | :--- |
| **Real-Time Strength Meter** | Calibrated 4-tier rating (`Very Weak` to `Strong`) with estimated crack-time context. | Runs 100% locally inside a Web Worker. |
| **Explainable Pattern Breakdown** | Detects keyboard walks, sequences, repetitions, leetspeak, and date suffixes. | Deterministic, zero-telemetry local inspection. |
| **k-Anonymity Breach Check** | Queries HIBP v3 range API using 5-char SHA-1 prefix + response padding. | Plaintext password and full hash never leave the browser. |
| **Password & Passphrase Generator** | Customizable CSPRNG generator supporting random characters and diceware-style passphrases. | Generated locally via Web Crypto API (`getRandomValues`). |
| **Security & Evaluation Views** | Built-in `More` tools (Methodology Inspector, Privacy Audit, Developer Playground, Usability Study protocol). | Transparent inspection of scoring logic and network boundaries. |

---

## 5. Technology Stack & Quality Assurance

- **Frontend:** React 18, TypeScript 5.7, Vite 6, Lucide Icons, Custom Glassmorphic CSS.
- **Core Analysis:** `@zxcvbn-ts/core`, `@zxcvbn-ts/language-common`, `@zxcvbn-ts/language-en`, Web Workers API, Web Crypto API.
- **Automated Testing:**
  - **Unit & Integration:** Vitest + React Testing Library (`22 / 22` passing tests covering detectors, feedback composition, HIBP k-anonymity/error semantics, and UI state).
  - **End-to-End & Privacy Verification:** Playwright across Desktop & Mobile Chromium (`8 / 8` passing tests verifying zero network calls while typing, 5-char prefix isolation, HTTP 503 fail-safe behavior, and `< 500ms` warm worker latency).
- **Hosting & Delivery:** Deployed as a static Client-First application on Vercel (`https://haseen-psa.vercel.app`).

---

## 6. Future AI Integration — Requirements & Recommendations

> **Status:** *Planned / Proposed Enhancement (Not Yet Implemented)*  
> While HASEEN's deterministic engine and `zxcvbn` dictionaries provide a fast, reliable baseline, integrating **Artificial Intelligence (AI)** can elevate the advisor from rule-based pattern matching to semantic, adaptive, and personalized security guidance—**provided it preserves HASEEN's zero-knowledge privacy promise.**

### 6.1 What We Need to Build the AI Layer

To integrate AI responsibly into HASEEN, four foundational pillars are required:

#### 1. Data Requirements
- **Multi-Corpus Training Datasets:** Large, deduplicated password corpora combining real-world leaked distributions (for modeling attacker guessing order) with high-strength synthetic passwords and passphrases (to avoid bias toward weak passwords).
- **Regional & Cultural Coverage:** Datasets capturing local naming conventions, **Franco-Arabic / Arabizi transliterations** (e.g., `Mohamed`, `Mido`, `Habibi`), regional phone/date formats, and bilingual keyboard layouts—areas where standard English dictionaries underperform.
- **Strict Ethics & Sanitization:** Removal of any personally identifiable information (emails, usernames, national IDs) before training; datasets used strictly for statistical pattern learning, never stored inside the client bundle.

#### 2. Model & Algorithmic Requirements
- **Compact, Quantized Architecture:** Whether using a character-level neural network (e.g., lightweight Transformer/LSTM), a Probabilistic Context-Free Grammar (PCFG) hybrid, or a Gradient Boosted Decision Tree (GBDT) over structural features, the model must be quantized (INT8/FP16) to fit a browser budget (**ideally `< 5–10 MB`**).
- **Sub-100ms Inference Latency:** Must execute smoothly inside `analyzer.worker.ts` without degrading real-time typing responsiveness on mobile devices.
- **Explainability (XAI):** The model cannot be a black box; it needs feature attribution (e.g., SHAP values or character-span attention weights) so HASEEN can still explain *which* segment of the password reduced its strength.

#### 3. Privacy & Security Architecture Requirements
- **Zero Plaintext Leakage:** The core rule remains non-negotiable—**no plaintext password may ever be sent to a cloud AI API.**
- **Client-Side Runtime:** AI strength scoring must run in-browser via **ONNX Runtime Web**, **TensorFlow.js**, or **WebGPU/WebAssembly** inside the existing Web Worker.
- **Metadata-Only Boundary (for Cloud LLMs):** If a generative LLM is ever used for natural-language coaching, it must receive **only anonymized structural metadata** (e.g., `{ length: 8, patterns: ["keyboard_walk", "date_suffix"], tier: "weak" }`)—never the password string itself.

#### 4. Evaluation & Calibration Requirements
- **Cross-Corpus Generalization Testing:** Models must be benchmarked across *different* held-out breach datasets (not just a random split of one file) to measure resilience against corpus drift.
- **Guess-Rank Calibration:** Output scores must align with realistic attacker guess budgets (`guessesLog10`), measured using rank correlation (Spearman $\rho$) rather than raw classification accuracy alone.

---

### 6.2 Strategic Suggestions & Recommendations

1. **In-Browser Quantized AI via ONNX Runtime Web (Top Priority)**
   - **Idea:** Train a lightweight strength/guessability model offline, export it to `.onnx` (quantized to `< 5 MB`), and load it lazily inside `analyzer.worker.ts`.
   - **Benefit:** Adds AI-powered semantic pattern recognition while keeping HASEEN **100% Client-First, offline-capable, and free of backend server costs.**

2. **Hybrid Ensemble Scoring (`zxcvbn` + AI + HIBP)**
   - **Idea:** Do not replace `zxcvbn`; combine `zxcvbn`'s fast dictionary/DP baseline with an AI probability estimator and HIBP breach status using calibrated weights.
   - **Benefit:** Deterministic rules catch exact known patterns instantly, while the AI layer catches subtle human habits (e.g., semantic word pairs, predictable passphrase structures).

3. **Privacy-Safe LLM Security Coach (Metadata-Only)**
   - **Idea:** Add an optional *"AI Security Coach"* button that sends **only abstracted tags** (never the password) to an LLM to generate tailored, easy-to-understand advice in **Arabic or English** on how to upgrade a weak strategy (e.g., turning a predictable `Name+Year` habit into a memorable 4-word diceware passphrase).
   - **Benefit:** Delivers rich conversational UX without violating zero-knowledge privacy.

4. **Local-Only Personal Context Guard**
   - **Idea:** Let users optionally type context hints (e.g., their first name, pet name, or favorite team) into a local-only field so the AI/analyzer penalizes passwords derived from personal context—and wipe those hints immediately on page close.
   - **Benefit:** Defends against targeted social-engineering and OSINT-based password guessing.

5. **Franco-Arabic & Bilingual Keyboard Intelligence**
   - **Idea:** Fine-tune the AI tokenizer/detector on Arabic-to-English keyboard mappings (when users type Arabic words on an English keyboard layout) and Arabizi patterns.
   - **Benefit:** Gives HASEEN a distinct competitive edge for Middle Eastern and bilingual users compared to generic Western password meters.
