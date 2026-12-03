import { Lock } from 'lucide-react';

export function PrivacyNotice() {
  return (
    <aside className="card privacy-card" aria-labelledby="privacy-heading">
      <div className="privacy-header">
        <Lock size={18} aria-hidden="true" />
        <h2 id="privacy-heading" className="section-title">
          Privacy & Telemetry Boundary
        </h2>
      </div>
      <ul className="privacy-list">
        <li>
          <strong>Volatile memory only:</strong> Your input stays in browser
          memory and is cleared on reset or page navigation.
        </li>
        <li>
          <strong>Zero password telemetry:</strong> No password, hash, prefix,
          or derived pattern data is sent to analytics, logs, or crash reports.
        </li>
        <li>
          <strong>k-Anonymity breach lookup:</strong> Runs only when you click
          Check or enable check-on-blur, transmitting only a 5-hex-char SHA-1
          prefix with padding enabled.
        </li>
      </ul>
    </aside>
  );
}
