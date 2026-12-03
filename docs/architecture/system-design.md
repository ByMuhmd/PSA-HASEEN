# System Architecture & Threat Model

## Client-First Data Flow

1. **Password Input**: Transient React state (`usePasswordAdvisor`), cleared on reset and `pagehide` / `beforeunload`.
2. **Local Analysis (Web Worker)**: `analyzer.worker.ts` executes `evaluatePassword()` off the main thread.
3. **Feedback Composer**: Maps `guessesLog10` to four calibrated categories (`very_weak`, `weak`, `fair`, `strong`) and surfaces up to 3 explainable pattern reasons.
4. **Optional Breach Checker**: Triggered only on explicit click or blur consent. Sends 5-char SHA-1 prefix over HTTPS with `Add-Padding: true`.

## Telemetry Boundary & Mitigations

- **Zero password telemetry**: No plaintext password, hash, prefix, or pattern data is logged or sent to analytics/crash-reporting.
- **Strict Content Security Policy**: Configured in `apps/frontend/index.html` (`connect-src 'self' https://api.pwnedpasswords.com; form-action 'none'; object-src 'none'`).
- **Failure semantics**: Network or API errors display `Could not check` / `unavailable`, never `not_found`.
