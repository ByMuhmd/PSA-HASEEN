import { AlertOctagon, CheckCircle, Loader2, ShieldAlert, WifiOff } from 'lucide-react';
import type { BreachCheckResult } from '../types/assessment';

interface BreachAlertProps {
  hasPassword: boolean;
  breach: BreachCheckResult;
  autoCheckOnBlur: boolean;
  onToggleAutoCheck: (enabled: boolean) => void;
  onCheckNow: () => void;
}

const STATUS_LABELS: Record<BreachCheckResult['status'], string> = {
  not_checked: 'Not checked',
  checking: 'Checking…',
  found: 'Exposed in breach corpus',
  not_found: 'Not found in this dataset',
  offline: 'Offline',
  unavailable: 'Could not check',
};

export function BreachAlert({
  hasPassword,
  breach,
  autoCheckOnBlur,
  onToggleAutoCheck,
  onCheckNow,
}: BreachAlertProps) {
  const isChecking = breach.status === 'checking';

  const renderIcon = () => {
    switch (breach.status) {
      case 'checking':
        return <Loader2 className="inline-icon spin" size={20} aria-hidden="true" />;
      case 'found':
        return <AlertOctagon className="inline-icon" size={20} aria-hidden="true" />;
      case 'not_found':
        return <CheckCircle className="inline-icon" size={20} aria-hidden="true" />;
      case 'offline':
        return <WifiOff className="inline-icon" size={20} aria-hidden="true" />;
      default:
        return <ShieldAlert className="inline-icon" size={20} aria-hidden="true" />;
    }
  };

  return (
    <section
      className={`card breach-card breach-${breach.status}`}
      aria-labelledby="breach-heading"
      aria-live="polite"
    >
      <div className="breach-header">
        <div>
          <h2 id="breach-heading" className="section-title">
            Optional Breach Corpus Check (k-Anonymity)
          </h2>
          <p className="breach-subtitle">
            Only the first 5 characters of a local SHA-1 hash are sent to Have I
            Been Pwned. Plaintext and full hashes never leave your browser.
          </p>
        </div>
        <span className={`breach-badge badge-breach-${breach.status}`}>
          {STATUS_LABELS[breach.status]}
        </span>
      </div>

      <div className="breach-status-box" role="status">
        {renderIcon()}
        <p>{breach.message}</p>
      </div>

      <div className="breach-controls">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!hasPassword || isChecking}
          onClick={onCheckNow}
        >
          {isChecking ? 'Checking…' : 'Check breach exposure'}
        </button>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={autoCheckOnBlur}
            onChange={(e) => onToggleAutoCheck(e.target.checked)}
          />
          <span>Automatically check after leaving input field (on blur)</span>
        </label>
      </div>
    </section>
  );
}
