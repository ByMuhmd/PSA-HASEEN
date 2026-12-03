import { useState } from 'react';
import { Play } from 'lucide-react';
import { ML_API_BASE, predictWithMlModel } from '../../services/mlApiService';

export function DeveloperPlayground() {
  const [testInput, setTestInput] = useState('Summer2026!');
  const [apiOutput, setApiOutput] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testHealth = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${ML_API_BASE}/health`);
      const json = await res.json();
      setApiOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setApiOutput(String(err));
    } finally {
      setLoading(false);
    }
  };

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
        Endpoint: <code>{ML_API_BASE}/predict-hashed</code>
      </p>

      <input
        type="text"
        value={testInput}
        onChange={(e) => setTestInput(e.target.value)}
        placeholder="Test string (hashed & featurized locally)…"
        className="glass-input inspector-input"
        aria-label="Developer API test input"
      />

      <div className="mode-tabs">
        <button
          type="button"
          className="btn btn-glass-secondary"
          disabled={loading}
          onClick={() => void testHealth()}
        >
          <Play size={15} aria-hidden="true" />
          <span>GET /health</span>
        </button>
        <button
          type="button"
          className="btn btn-glass-primary"
          disabled={loading || !testInput}
          onClick={() => void testPredictHashed()}
        >
          <Play size={15} aria-hidden="true" />
          <span>POST /predict-hashed</span>
        </button>
      </div>

      {apiOutput && (
        <pre className="api-output-pre" role="status">
          {apiOutput}
        </pre>
      )}
    </div>
  );
}
