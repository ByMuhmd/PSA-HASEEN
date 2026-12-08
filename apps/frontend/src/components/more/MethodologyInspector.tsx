import { useState } from 'react';
import {
  extractPasswordFeatures,
  ML_FEATURE_NAMES,
  sha256HexUpper,
} from '../../services/featureExtractor';
import { evaluatePassword } from '../../services/feedbackComposer';
import { sha1HexUpper } from '../../services/hibpService';

export function MethodologyInspector() {
  const [sample, setSample] = useState('Summer2026!');
  const [sha1, setSha1] = useState('');
  const [sha256, setSha256] = useState('');
  const [features, setFeatures] = useState<number[]>(() =>
    extractPasswordFeatures('Summer2026!'),
  );
  const [evalRes, setEvalRes] = useState(() => evaluatePassword('Summer2026!'));

  const handleInspect = async (val: string) => {
    setSample(val);
    if (!val) {
      setSha1('');
      setSha256('');
      setFeatures(new Array(25).fill(0));
      setEvalRes(evaluatePassword(''));
      return;
    }
    setFeatures(extractPasswordFeatures(val));
    setEvalRes(evaluatePassword(val));
    const [h1, h256] = await Promise.all([
      sha1HexUpper(val),
      sha256HexUpper(val),
    ]);
    setSha1(h1);
    setSha256(h256);
  };

  return (
    <div className="details-card">
      <h2 className="details-heading">Live Hashed Pipeline Inspector</h2>
      <p className="more-copy">
        Test how HASEEN hashes inputs and extracts 25 numeric features locally
        (zero plaintext transmitted):
      </p>

      <input
        type="text"
        value={sample}
        onChange={(e) => void handleInspect(e.target.value)}
        placeholder="Type a sample string to inspect…"
        className="glass-input inspector-input"
        aria-label="Sample string for pipeline inspection"
      />

      {sample && (
        <>
          <div className="hash-box">
            <div>
              <span className="meta-label">SHA-1 Prefix (Sent to HIBP)</span>
              <code className="hash-code">
                {sha1 ? `${sha1.slice(0, 5)} (5 hex chars)` : 'Click/type to hash…'}
              </code>
            </div>
            <div>
              <span className="meta-label">SHA-256 Digest (Local Only)</span>
              <code className="hash-code">
                {sha256 || 'Computing…'}
              </code>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-item">
              <dt>zxcvbn Category</dt>
              <dd>{evalRes.category}</dd>
            </div>
            <div className="stat-item">
              <dt>guessesLog10</dt>
              <dd>{evalRes.guessesLog10.toFixed(2)}</dd>
            </div>
            <div className="stat-item">
              <dt>H_max Baseline</dt>
              <dd>{evalRes.charsetEntropyBits.toFixed(1)} bits</dd>
            </div>
          </div>

          <h3 className="details-heading">
            Extracted Local Lexical Features (In-Browser Only)
          </h3>
          <div className="feature-grid">
            {ML_FEATURE_NAMES.slice(0, 12).map((name, idx) => (
              <div key={name} className="feature-chip">
                <span>{name}</span>
                <strong>{Number(features[idx]).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
