import { useState } from 'react';
import { Copy } from 'lucide-react';
import { sha256HexUpper } from '../../services/featureExtractor';

const SUS_ITEMS = [
  'I think that I would like to use this system frequently.',
  'I found the system unnecessarily complex.',
  'I thought the system was easy to use.',
  'I think that I would need technical support to use this system.',
  'I found the various functions in this system were well integrated.',
  'I thought there was too much inconsistency in this system.',
  'I would imagine that most people would learn to use this system very quickly.',
  'I found the system very cumbersome to use.',
  'I felt very confident using the system.',
  'I needed to learn a lot of things before I could get going with this system.',
];

export function UsabilityStudyTool() {
  const [participantId, setParticipantId] = useState('P-01');
  const [scores, setScores] = useState<number[]>(() => new Array(10).fill(3));
  const [exportedHash, setExportedHash] = useState<string | null>(null);

  // Standard Brooke (1996) SUS scoring: odd items (idx even) = score - 1; even items = 5 - score
  const susScore =
    scores.reduce((acc, val, idx) => {
      return acc + (idx % 2 === 0 ? val - 1 : 5 - val);
    }, 0) * 2.5;

  const grade =
    susScore >= 80
      ? 'Excellent'
      : susScore >= 68
        ? 'Above Average (Good)'
        : susScore >= 50
          ? 'Marginal'
          : 'Needs Improvement';

  const handleExportHashed = async () => {
    const hashedParticipant = await sha256HexUpper(
      `haseen-sus:${participantId}:${Date.now()}`,
    );
    const payload = JSON.stringify(
      {
        participant_sha256: hashedParticipant,
        sus_score: susScore,
        grade,
        responses: scores,
        timestamp: new Date().toISOString(),
      },
      null,
      2,
    );
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload).catch(() => {});
    }
    setExportedHash(hashedParticipant.slice(0, 16) + '…');
  };

  return (
    <div className="details-card">
      <h2 className="details-heading">Interactive SUS Usability Study (RQ4)</h2>
      <p className="more-copy">
        Rate each item from 1 (Strongly Disagree) to 5 (Strongly Agree). Exported
        sessions use a <strong>SHA-256 hashed</strong> ID with zero PII.
      </p>

      <label className="field-label" htmlFor="sus-pid">
        Participant Label (hashed on export)
      </label>
      <input
        id="sus-pid"
        type="text"
        value={participantId}
        onChange={(e) => setParticipantId(e.target.value)}
        className="glass-input inspector-input"
      />

      <div className="sus-list">
        {SUS_ITEMS.map((q, idx) => (
          <div key={idx} className="sus-item">
            <span className="sus-q">
              {idx + 1}. {q}
            </span>
            <input
              type="range"
              min={1}
              max={5}
              value={scores[idx]}
              onChange={(e) => {
                const next = [...scores];
                next[idx] = Number(e.target.value);
                setScores(next);
              }}
              aria-label={`Question ${idx + 1} rating`}
              className="range-slider"
            />
            <span className="sus-val">{scores[idx]} / 5</span>
          </div>
        ))}
      </div>

      <div className="stats-grid">
        <div className="stat-item">
          <dt>SUS Score</dt>
          <dd>{susScore.toFixed(1)} / 100</dd>
        </div>
        <div className="stat-item">
          <dt>Rating</dt>
          <dd>{grade}</dd>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-glass-primary"
        onClick={() => void handleExportHashed()}
      >
        <Copy size={16} aria-hidden="true" />
        <span>Copy Hashed SUS Session JSON</span>
      </button>

      {exportedHash && (
        <p className="helper-note" role="status">
          Copied anonymized JSON with SHA-256 ID <code>{exportedHash}</code>.
        </p>
      )}
    </div>
  );
}
