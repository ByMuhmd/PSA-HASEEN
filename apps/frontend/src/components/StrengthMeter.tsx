import type { StrengthCategory } from '../types/assessment';

interface StrengthMeterProps {
  status: 'empty' | 'analyzed';
  category: StrengthCategory;
  guessesLog10: number;
  crackTimeDisplay: string;
  analysisTimeMs: number;
}

const CATEGORY_META: Record<
  StrengthCategory,
  { label: string; segments: number; description: string }
> = {
  very_weak: {
    label: 'Very weak',
    segments: 1,
    description: 'Easily guessed (< 10^4 estimated guesses)',
  },
  weak: {
    label: 'Weak',
    segments: 2,
    description: 'Vulnerable to targeted guessing (10^4 – 10^6 guesses)',
  },
  fair: {
    label: 'Fair',
    segments: 3,
    description: 'Moderate resistance (10^6 – 10^10 guesses)',
  },
  strong: {
    label: 'Strong',
    segments: 4,
    description: 'High resistance (>= 10^10 estimated guesses)',
  },
};

export function StrengthMeter({
  status,
  category,
  guessesLog10,
  crackTimeDisplay,
  analysisTimeMs,
}: StrengthMeterProps) {
  const meta = CATEGORY_META[category];
  const activeSegments = status === 'empty' ? 0 : meta.segments;

  return (
    <section
      className="card meter-card"
      aria-labelledby="strength-heading"
      aria-live="polite"
    >
      <div className="meter-header">
        <h2 id="strength-heading" className="section-title">
          Guessability Estimate
        </h2>
        {status === 'analyzed' ? (
          <span className={`strength-badge badge-${category}`}>
            {meta.label}
          </span>
        ) : (
          <span className="strength-badge badge-empty">Waiting for input</span>
        )}
      </div>

      <div
        className="meter-bars"
        role="progressbar"
        aria-label="Password strength level"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={activeSegments}
        aria-valuetext={status === 'empty' ? 'No password entered' : meta.label}
      >
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`meter-segment ${
              step <= activeSegments ? `segment-active-${category}` : ''
            }`}
          />
        ))}
      </div>

      {status === 'analyzed' ? (
        <div className="meter-stats">
          <p className="meter-description">{meta.description}</p>
          <dl className="stats-grid">
            <div className="stat-item">
              <dt>Estimated guess rank (log10)</dt>
              <dd>{guessesLog10.toFixed(2)}</dd>
            </div>
            <div className="stat-item">
              <dt>Offline slow-hash model</dt>
              <dd>{crackTimeDisplay}</dd>
            </div>
            <div className="stat-item">
              <dt>Local analysis time</dt>
              <dd>{analysisTimeMs.toFixed(2)} ms</dd>
            </div>
          </dl>
          <p className="model-note">
            Note: Guessability is an attacker-model estimate, not a cryptographic
            guarantee.
          </p>
        </div>
      ) : (
        <p className="empty-hint">
          Type a password above to run local pattern-aware guessability analysis
          in your browser.
        </p>
      )}
    </section>
  );
}
