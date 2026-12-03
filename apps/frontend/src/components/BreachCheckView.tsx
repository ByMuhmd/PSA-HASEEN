import {
  AlertOctagon,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Database,
  Loader2,
  Lock,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { BreachCheckResult, PasswordAssessmentResult } from '../types/assessment';

interface BreachCheckViewProps {
  assessment: PasswordAssessmentResult;
  onBack: () => void;
  onCheckAnother: () => void;
  onRetry: () => void;
}

const HEADING_BY_STATUS: Record<BreachCheckResult['status'], string> = {
  not_checked: 'Ready to Check',
  checking: 'Checking Corpora…',
  found: 'Breach Found',
  not_found: 'Not Found in Checked Datasets',
  offline: 'Offline',
  unavailable: 'Could Not Check',
};

function getPrevalenceTier(count?: number): string {
  if (!count || count <= 0) return 'None observed in checked prefix bucket';
  if (count >= 1_000_000) return 'Critical — Top-tier compromised password';
  if (count >= 1_000) return 'High — Frequently targeted in credential stuffing';
  return 'Exposed — Present in known breach corpus';
}

export function BreachCheckView({
  assessment,
  onBack,
  onCheckAnother,
  onRetry,
}: BreachCheckViewProps) {
  const { breach, mlPrediction, patterns } = assessment;

  const hasLocalDictMatch = patterns.some(
    (p) => p.type === 'dictionary' || p.type === 'leetspeak',
  );

  const overallExposed =
    breach.status === 'found' || Boolean(mlPrediction?.is_leaked);

  const renderShieldIcon = () => {
    switch (breach.status) {
      case 'checking':
        return <Loader2 size={44} className="spin" aria-hidden="true" />;
      case 'found':
        return <AlertOctagon size={44} aria-hidden="true" />;
      case 'not_found':
        return overallExposed ? (
          <AlertOctagon size={44} aria-hidden="true" />
        ) : (
          <ShieldCheck size={44} aria-hidden="true" />
        );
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
          Multi-Source Breach Check
        </h1>
        <span className="topbar-spacer" aria-hidden="true" />
      </div>

      <div className="breach-hero" aria-live="polite">
        <div
          className={`breach-shield-badge shield-${
            overallExposed ? 'found' : breach.status
          }`}
        >
          {renderShieldIcon()}
        </div>
        <h2 className="breach-status-heading">
          {overallExposed && breach.status !== 'found'
            ? 'Exposed in RockYou Corpus'
            : HEADING_BY_STATUS[breach.status]}
        </h2>
        <p className="breach-status-lead">
          {overallExposed
            ? getPrevalenceTier(breach.count)
            : breach.status === 'not_found'
              ? 'No exact match found across queried corpora.'
              : breach.status === 'checking'
                ? 'Querying HIBP 5-char SHA-1 prefix with padding…'
                : 'Online breach lookup could not be completed.'}
        </p>
      </div>

      <div
        className={`breach-alert-banner banner-${
          overallExposed ? 'found' : breach.status
        }`}
        role="status"
      >
        {breach.status === 'not_found' && !overallExposed ? (
          <CheckCircle2 size={20} className="inline-icon" aria-hidden="true" />
        ) : (
          <AlertOctagon size={20} className="inline-icon" aria-hidden="true" />
        )}
        <p>{breach.message}</p>
      </div>

      {/* Multi-Source Breakdown */}
      <div className="glass-card details-card">
        <h3 className="details-heading">Multi-Source Corpus Results</h3>
        <ul className="details-list">
          <li className="status-item-row">
            <Database size={18} className="icon-teal" aria-hidden="true" />
            <div className="status-item-body">
              <strong>HIBP Pwned Passwords v3 (Online)</strong>
              <span>
                {breach.status === 'found'
                  ? `Exposed (${breach.count?.toLocaleString()} occurrences)`
                  : breach.status === 'not_found'
                    ? 'Not found in HIBP range'
                    : breach.status === 'checking'
                      ? 'Checking…'
                      : 'Offline / Unavailable'}
              </span>
            </div>
            <span
              className={`status-pill ${
                breach.status === 'found'
                  ? 'pill-danger'
                  : breach.status === 'not_found'
                    ? 'pill-connected'
                    : 'pill-unavailable'
              }`}
            >
              {breach.status === 'found'
                ? 'exposed'
                : breach.status === 'not_found'
                  ? 'clear'
                  : breach.status}
            </span>
          </li>

          <li className="status-item-row">
            <Database size={18} className="icon-teal" aria-hidden="true" />
            <div className="status-item-body">
              <strong>RockYou Top 1M Index (SHA-1 Hash)</strong>
              <span>
                {mlPrediction
                  ? mlPrediction.is_leaked
                    ? 'Matched in top 1,000,000 RockYou breaches'
                    : 'Not in top 1,000,000 index'
                  : 'Skipped (Local-Only mode or offline)'}
              </span>
            </div>
            <span
              className={`status-pill ${
                mlPrediction?.is_leaked
                  ? 'pill-danger'
                  : mlPrediction
                    ? 'pill-connected'
                    : 'pill-unavailable'
              }`}
            >
              {mlPrediction?.is_leaked
                ? 'exposed'
                : mlPrediction
                  ? 'clear'
                  : 'skipped'}
            </span>
          </li>

          <li className="status-item-row">
            <Database size={18} className="icon-teal" aria-hidden="true" />
            <div className="status-item-body">
              <strong>Local Offline Dictionary (zxcvbn)</strong>
              <span>
                {hasLocalDictMatch
                  ? 'Contains ranked common word or leetspeak variant'
                  : 'No common dictionary match'}
              </span>
            </div>
            <span
              className={`status-pill ${
                hasLocalDictMatch ? 'pill-unavailable' : 'pill-connected'
              }`}
            >
              {hasLocalDictMatch ? 'flagged' : 'clear'}
            </span>
          </li>
        </ul>
      </div>

      {/* k-Anonymity Privacy Inspector */}
      <div className="glass-card details-card">
        <h3 className="details-heading">k-Anonymity Privacy Inspector</h3>
        <div className="meta-row">
          <Lock size={18} className="icon-teal" aria-hidden="true" />
          <div>
            <span className="meta-label">Transmitted Hash Prefix (Only)</span>
            <code className="hash-code">
              {breach.prefix
                ? `${breach.prefix}***********************************`
                : 'Pending / Local only'}
            </code>
          </div>
        </div>
        <div className="stats-grid">
          <div className="stat-item">
            <dt>Anonymity Set (k)</dt>
            <dd>
              {breach.bucketSize !== undefined
                ? `${breach.bucketSize} hashes`
                : '—'}
            </dd>
          </div>
          <div className="stat-item">
            <dt>Padding</dt>
            <dd>{breach.paddingEnabled ? 'Add-Padding: true' : '—'}</dd>
          </div>
          <div className="stat-item">
            <dt>Lookup Latency</dt>
            <dd>
              {breach.latencyMs !== undefined ? `${breach.latencyMs} ms` : '—'}
            </dd>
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
