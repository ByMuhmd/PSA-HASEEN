import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import type { PasswordAssessmentResult } from '../types/assessment';

interface CheckerViewProps {
  password: string;
  assessment: PasswordAssessmentResult;
  autoCheckOnBlur: boolean;
  onPasswordChange: (value: string) => void;
  onInputBlur: () => void;
  onClear: () => void;
  onToggleAutoCheck: (enabled: boolean) => void;
  onOpenAnalysis: () => void;
  onOpenBreachCheck: () => void;
}

const CATEGORY_LABEL: Record<PasswordAssessmentResult['category'], string> = {
  very_weak: 'Very weak',
  weak: 'Weak',
  fair: 'Fair',
  strong: 'Strong',
};

export function CheckerView({
  password,
  assessment,
  autoCheckOnBlur,
  onPasswordChange,
  onInputBlur,
  onClear,
  onToggleAutoCheck,
  onOpenAnalysis,
  onOpenBreachCheck,
}: CheckerViewProps) {
  const [revealed, setRevealed] = useState(false);

  const handleClear = () => {
    setRevealed(false);
    onClear();
  };

  return (
    <section className="screen-section" aria-labelledby="checker-title">
      <div className="hero-block">
        <h1 id="checker-title" className="hero-title">
          Password Security Checker
        </h1>
        <p className="hero-subtitle">
          Check the guessability of your password locally in your browser and
          optionally inspect known breach exposure.
        </p>
      </div>

      <div className="glass-card input-panel">
        <label htmlFor="password-input" className="field-label">
          Password
        </label>
        <div className="input-wrap">
          <input
            id="password-input"
            type={revealed ? 'text' : 'password'}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            onBlur={onInputBlur}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Enter a password or passphrase…"
            aria-describedby="password-help"
            className="glass-input"
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setRevealed((prev) => !prev)}
            aria-pressed={revealed}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            title={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? (
              <EyeOff size={20} aria-hidden="true" />
            ) : (
              <Eye size={20} aria-hidden="true" />
            )}
          </button>
          {password && (
            <button
              type="button"
              className="icon-btn"
              onClick={handleClear}
              aria-label="Clear password and reset results"
              title="Clear password"
            >
              <RotateCcw size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {assessment.status === 'analyzed' && (
          <div className="live-preview-row" aria-live="polite">
            <span className={`strength-badge badge-${assessment.category}`}>
              {CATEGORY_LABEL[assessment.category]}
            </span>
            <span className="live-meta">
              {assessment.mlPrediction
                ? `ML Score: ${assessment.mlPrediction.strength_score.toFixed(1)}/100 · `
                : ''}
              log10: {assessment.guessesLog10.toFixed(2)} ·{' '}
              {assessment.crackTimeDisplay}
            </span>
          </div>
        )}

        <div className="action-stack">
          <button
            type="button"
            className="btn btn-glass-primary"
            disabled={!password}
            onClick={onOpenAnalysis}
          >
            <ScanSearch size={18} aria-hidden="true" />
            <span>Analyze Password</span>
          </button>

          <button
            type="button"
            className="btn btn-glass-secondary"
            disabled={!password}
            onClick={onOpenBreachCheck}
          >
            <ShieldAlert size={18} aria-hidden="true" />
            <span>Check Breach Exposure (k-Anonymity)</span>
          </button>
        </div>

        <label className="checkbox-row" style={{ marginTop: '0.9rem' }}>
          <input
            type="checkbox"
            checked={autoCheckOnBlur}
            onChange={(e) => onToggleAutoCheck(e.target.checked)}
            className="custom-checkbox-input"
          />
          <span className="custom-checkbox-box" aria-hidden="true" />
          <span className="checkbox-text">
            Automatically check breach exposure after typing pauses or on blur
          </span>
        </label>

        <p id="password-help" className="helper-note">
          Input stays in volatile browser memory and is cleared on reset or page
          navigation. Zero password telemetry.
        </p>
      </div>

      {assessment.status === 'analyzed' && (
        <>
          <div
            className={`breach-alert-banner banner-${assessment.breach.status}`}
            role="status"
            aria-live="polite"
          >
            {assessment.breach.status === 'checking' ? (
              <Loader2 size={20} className="inline-icon spin" aria-hidden="true" />
            ) : assessment.breach.status === 'not_found' ? (
              <CheckCircle2 size={20} className="inline-icon" aria-hidden="true" />
            ) : assessment.breach.status === 'offline' ? (
              <WifiOff size={20} className="inline-icon" aria-hidden="true" />
            ) : (
              <AlertOctagon size={20} className="inline-icon" aria-hidden="true" />
            )}
            <p>
              <strong>Breach Status: </strong>
              {assessment.breach.message}
            </p>
          </div>

          <div className="glass-card details-card" aria-live="polite">
            {assessment.patterns.length > 0 && (
              <div className="details-group">
                <h2 className="details-heading">Detected Patterns</h2>
                <ul className="details-list">
                  {assessment.patterns.slice(0, 3).map((pattern) => (
                    <li key={pattern.id} className="details-item warning">
                      <AlertTriangle
                        size={18}
                        className="icon-amber"
                        aria-hidden="true"
                      />
                      <div>
                        <strong>{pattern.label}:</strong> {pattern.explanation}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="details-group">
              <h2 className="details-heading">Recommendations</h2>
              <ul className="details-list">
                {assessment.suggestions.map((suggestion, idx) => (
                  <li key={`rec-${idx}`} className="details-item suggestion">
                    <CheckCircle2
                      size={18}
                      className="icon-teal"
                      aria-hidden="true"
                    />
                    <span>{suggestion}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
