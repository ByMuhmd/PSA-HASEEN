import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { DetectedPattern } from '../types/assessment';

interface PatternBreakdownProps {
  status: 'empty' | 'analyzed';
  patterns: DetectedPattern[];
  reasons: string[];
  suggestions: string[];
}

export function PatternBreakdown({
  status,
  patterns,
  reasons,
  suggestions,
}: PatternBreakdownProps) {
  if (status === 'empty') {
    return null;
  }

  return (
    <section className="card" aria-labelledby="patterns-heading">
      <h2 id="patterns-heading" className="section-title">
        Explainable Pattern Findings & Guidance
      </h2>

      {reasons.length > 0 ? (
        <div className="findings-block">
          <h3 className="subsection-title">Top predictable patterns</h3>
          <ul className="reason-list">
            {patterns.slice(0, 3).map((pattern) => (
              <li key={pattern.id} className={`reason-item severity-${pattern.severity}`}>
                <AlertTriangle className="inline-icon" size={18} aria-hidden="true" />
                <div>
                  <strong>{pattern.label}</strong>
                  <span className="severity-pill">{pattern.severity}</span>
                  <p className="reason-text">{pattern.explanation}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="no-patterns-box">
          <CheckCircle2 className="inline-icon" size={18} aria-hidden="true" />
          <p>
            No common dictionary words, keyboard walks, dates, or predictable
            substitutions were detected by local pattern rules.
          </p>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="suggestions-block">
          <h3 className="subsection-title">Recommended improvements</h3>
          <ul className="suggestion-list">
            {suggestions.map((item, idx) => (
              <li key={idx} className="suggestion-item">
                <Info className="inline-icon" size={16} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
