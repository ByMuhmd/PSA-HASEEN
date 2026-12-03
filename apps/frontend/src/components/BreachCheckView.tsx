import {
  AlertOctagon,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Database,
  Loader2,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { BreachCheckResult } from '../types/assessment';

interface BreachCheckViewProps {
  breach: BreachCheckResult;
  onBack: () => void;
  onCheckAnother: () => void;
  onRetry: () => void;
}

const HEADING_BY_STATUS: Record<BreachCheckResult['status'], string> = {
  not_checked: 'Ready to Check',
  checking: 'Checking Corpus…',
  found: 'Breach Found',
  not_found: 'Not Found in This Dataset',
  offline: 'Offline',
  unavailable: 'Could Not Check',
};

export function BreachCheckView({
  breach,
  onBack,
  onCheckAnother,
  onRetry,
}: BreachCheckViewProps) {
  const renderShieldIcon = () => {
    switch (breach.status) {
      case 'checking':
        return <Loader2 size={44} className="spin" aria-hidden="true" />;
      case 'found':
        return <AlertOctagon size={44} aria-hidden="true" />;
      case 'not_found':
        return <ShieldCheck size={44} aria-hidden="true" />;
      case 'offline':
        return <WifiOff size={44} aria-hidden="true" />;
      default:
        return <AlertOctagon size={44} aria-hidden="true" />;
    }
  };

  return (
    <section className="screen-section" aria-labelledby="breach-view-title">
      <div className="subview-topbar">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          aria-label="Back to Checker"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h1 id="breach-view-title" className="subview-title">
          Breach Check
        </h1>
        <span className="topbar-spacer" aria-hidden="true" />
      </div>

      <div className="breach-hero" aria-live="polite">
        <div className={`breach-shield-badge shield-${breach.status}`}>
          {renderShieldIcon()}
        </div>
        <h2 className="breach-status-heading">
          {HEADING_BY_STATUS[breach.status]}
        </h2>
        <p className="breach-status-lead">
          {breach.status === 'found'
            ? 'This password was found in known data breaches. Do not use it.'
            : breach.status === 'not_found'
              ? 'No match was found in this breach corpus.'
              : breach.status === 'checking'
                ? 'Sending only the first 5 SHA-1 hex characters with padding…'
                : 'Breach membership could not be verified right now.'}
        </p>
      </div>

      <div className={`breach-alert-banner banner-${breach.status}`} role="status">
        {breach.status === 'not_found' ? (
          <CheckCircle2 size={20} className="inline-icon" aria-hidden="true" />
        ) : (
          <AlertOctagon size={20} className="inline-icon" aria-hidden="true" />
        )}
        <p>{breach.message}</p>
      </div>

      <div className="glass-card details-card">
        <h3 className="details-heading">Details</h3>
        <div className="meta-row">
          <Database size={18} className="icon-teal" aria-hidden="true" />
          <div>
            <span className="meta-label">Checked against</span>
            <strong className="meta-val">
              HIBP Pwned Passwords v3 (k-anonymity)
            </strong>
          </div>
        </div>
        <div className="meta-row">
          <Clock size={18} className="icon-teal" aria-hidden="true" />
          <div>
            <span className="meta-label">Last checked</span>
            <strong className="meta-val">
              {breach.checkedAt
                ? new Date(breach.checkedAt).toLocaleTimeString()
                : breach.status === 'checking'
                  ? 'In progress…'
                  : 'Not completed'}
            </strong>
          </div>
        </div>
      </div>

      <div className="action-stack">
        {(breach.status === 'offline' || breach.status === 'unavailable') && (
          <button
            type="button"
            className="btn btn-glass-primary"
            onClick={onRetry}
          >
            Retry Breach Check
          </button>
        )}
        <button
          type="button"
          className="btn btn-glass-secondary"
          onClick={onCheckAnother}
        >
          Check Another Password
        </button>
      </div>
    </section>
  );
}
