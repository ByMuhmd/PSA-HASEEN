import { useState } from 'react';
import { Play } from 'lucide-react';
import { ML_API_BASE, predictWithMlModel } from '../../services/mlApiService';

export function DeveloperPlayground() {
  const [testInput, setTestInput] = useState('Summer2026!');
  const [apiOutput, setApiOutput] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testPredictHashed = async () => {
    setLoading(true);
    const res = await predictWithMlModel(testInput);
    setApiOutput(
      res
        ? JSON.stringify(res, null, 2)
        : 'ML API unreachable or empty input.',
    );
    setLoading(false);
  };

  return (
    <div className="details-card">
      <h2 className="details-heading">Developer API Playground (Hashed)</h2>
      <p className="more-copy">
        Test <code>POST {ML_API_BASE}/predict-hashed</code> — sends only 25
        numeric features + SHA-1 hash (zero plaintext).
      </p>

      <input
        type="text"
        value={testInput}
        onChange={(e) => setTestInput(e.target.value)}
        placeholder="Test string (hashed & featurized locally)…"
        className="glass-input inspector-input"
        aria-label="Developer API test input"
      />

      <button
        type="button"
        className="btn btn-glass-primary"
        disabled={loading || !testInput}
        onClick={() => void testPredictHashed()}
      >
        <Play size={15} aria-hidden="true" />
        <span>{loading ? 'Calling API…' : 'POST /predict-hashed'}</span>
      </button>

      {apiOutput && (
        <pre className="api-output-pre" role="status">
          {apiOutput}
        </pre>
      )}
    </div>
  );
}
