import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import type { PasswordAssessmentResult, StrengthCategory } from '../types/assessment';

interface AnalysisDetailsViewProps {
  assessment: PasswordAssessmentResult;
  onBack: () => void;
  onTryAnother: () => void;
  onCheckBreach: () => void;
}

const CATEGORY_CONFIG: Record<
  StrengthCategory,
  { label: string; progress: number; subtitle: string; colorVar: string }
> = {
  very_weak: {
    label: 'Very weak',
    progress: 0.2,
    subtitle: 'Easily guessed (< 10^4 estimated guesses).',
    colorVar: 'var(--very-weak)',
  },
  weak: {
    label: 'Weak',
    progress: 0.45,
    subtitle: 'Vulnerable to targeted guessing (10^4 – 10^6 guesses).',
    colorVar: 'var(--weak)',
  },
  fair: {
    label: 'Fair',
    progress: 0.7,
    subtitle: 'Moderate resistance (10^6 – 10^10 guesses).',
    colorVar: 'var(--fair)',
  },
  strong: {
    label: 'Strong',
    progress: 0.92,
    subtitle: 'High estimated resistance to common guessing (>= 10^10 guesses).',
    colorVar: 'var(--strong)',
  },
};

export function AnalysisDetailsView({
  assessment,
  onBack,
  onTryAnother,
  onCheckBreach,
}: AnalysisDetailsViewProps) {
  const cfg = CATEGORY_CONFIG[assessment.category];
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - cfg.progress);

  const positives: string[] = [];
  const types = new Set(assessment.patterns.map((p) => p.type));
  if (!types.has('short_length')) {
    positives.push('Sufficient length (10+ characters)');
  }
  if (!types.has('dictionary') && !types.has('leetspeak')) {
    positives.push('No common dictionary or leetspeak words detected');
  }
  if (!types.has('keyboard_walk') && !types.has('sequence') && !types.has('repetition')) {
    positives.push('No keyboard walks, sequences, or repeated blocks');
  }

  return (
    <section className="screen-section" aria-labelledby="analysis-details-title">
      <div className="subview-topbar">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          aria-label="Back to Checker"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h1 id="analysis-details-title" className="subview-title">
          Analysis Details
        </h1>
        <span className="topbar-spacer" aria-hidden="true" />
      </div>

      <div className="gauge-hero" aria-live="polite">
        <div
          className="circular-gauge"
          role="progressbar"
          aria-label="Estimated password resistance"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(cfg.progress * 100)}
          aria-valuetext={cfg.label}
        >
          <svg width="160" height="160" viewBox="0 0 160 160">
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="12"
            />
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={cfg.colorVar}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 80 80)"
            />
          </svg>
          <div className="gauge-center">
            <Lock size={22} aria-hidden="true" />
            <span className="gauge-label">{cfg.label}</span>
          </div>
        </div>

        <p className="gauge-subtitle">{cfg.subtitle}</p>

        <div className="score-pill">
          <span className="score-pill-kicker">
            {assessment.mlPrediction
              ? 'ML MODEL SCORE (ROCKYOU) · GUESS RANK (LOG10)'
              : 'GUESS RANK (LOG10) · OFFLINE SLOW-HASH (10^4/SEC)'}
          </span>
          <strong className="score-pill-value">
            {assessment.mlPrediction
              ? `${assessment.mlPrediction.strength_score.toFixed(1)} / 100 · log10 ${assessment.guessesLog10.toFixed(2)}`
              : `${assessment.guessesLog10.toFixed(2)} · ${assessment.crackTimeDisplay}`}
          </strong>
        </div>
        <p className="model-disclaimer">
          {assessment.mlPrediction
            ? `HistGradientBoostingClassifier (${assessment.mlPrediction.inference_time_ms} ms) + zxcvbn (${assessment.crackTimeDisplay}, offline slow-hash 10^4/sec). `
            : `Attacker-model estimate (${assessment.analysisTimeMs.toFixed(2)} ms local; offline slow-hash at 10^4 guesses/sec). `}
          Educational baseline H_max = {assessment.charsetEntropyBits.toFixed(1)}{' '}
          bits.
        </p>
      </div>

      {assessment.mlPrediction && (
        <div className="glass-card details-card">
          <h2 className="details-heading">
            ML Model Breakdown (HistGradientBoostingClassifier)
          </h2>
          <div className="stats-grid">
            <div className="stat-item">
              <dt>Predicted Class</dt>
              <dd>{assessment.mlPrediction.ml_predicted_label}</dd>
            </div>
            <div className="stat-item">
              <dt>RockYou 1M Index</dt>
              <dd>
                {assessment.mlPrediction.is_leaked ? 'Leaked Match' : 'Not Indexed'}
              </dd>
            </div>
            <div className="stat-item">
              <dt>ML Score</dt>
              <dd>{assessment.mlPrediction.strength_score.toFixed(1)} / 100</dd>
            </div>
          </div>
          <div className="ml-probs-list">
            {Object.entries(assessment.mlPrediction.class_probabilities).map(
              ([label, prob]) => (
                <div key={label} className="ml-prob-row">
                  <span className="ml-prob-label">{label}</span>
                  <div className="ml-prob-track">
                    <div
                      className="ml-prob-fill"
                      style={{ width: `${Math.round(prob * 100)}%` }}
                    />
                  </div>
                  <span className="ml-prob-val">
                    {(prob * 100).toFixed(1)}%
                  </span>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      <div className="glass-card details-card">
        {positives.length > 0 && (
          <div className="details-group">
            <h2 className="details-heading">Positive signals</h2>
            <ul className="details-list">
              {positives.map((item, idx) => (
                <li key={idx} className="details-item positive">
                  <CheckCircle2 size={18} className="icon-teal" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="details-group">
          <h2 className="details-heading">
            {assessment.patterns.length > 0
              ? 'Predictable patterns & what could be better'
              : 'Recommendations'}
          </h2>
          <ul className="details-list">
            {assessment.patterns.slice(0, 3).map((pattern) => (
              <li key={pattern.id} className="details-item warning">
                <AlertTriangle size={18} className="icon-amber" aria-hidden="true" />
                <div>
                  <strong>{pattern.label}:</strong> {pattern.explanation}
                </div>
              </li>
            ))}
            {assessment.suggestions.map((suggestion, idx) => (
              <li key={`s-${idx}`} className="details-item suggestion">
                <AlertTriangle size={18} className="icon-amber" aria-hidden="true" />
                <span>{suggestion}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="action-stack">
        <button
          type="button"
          className="btn btn-glass-primary"
          onClick={onCheckBreach}
        >
          <ShieldAlert size={18} aria-hidden="true" />
          <span>Check Breach Exposure (k-Anonymity)</span>
        </button>
        <button
          type="button"
          className="btn btn-glass-secondary"
          onClick={onTryAnother}
        >
          Try Another Password
        </button>
      </div>
    </section>
  );
}
