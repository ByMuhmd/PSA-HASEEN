import { useState } from 'react';
import { Play } from 'lucide-react';
import { evaluatePassword } from '../../services/feedbackComposer';
import { sha1HexUpper } from '../../services/hibpService';

export function DeveloperPlayground() {
  const [testInput, setTestInput] = useState('Summer2026!');
  const [output, setOutput] = useState<string>('');

  const runContractTest = async () => {
    if (!testInput) return;
    const sha1 = await sha1HexUpper(testInput);
    const assessment = evaluatePassword(testInput);
    setOutput(
      JSON.stringify(
        {
          contract: 'PasswordAssessmentResult (Client-First)',
          hibp_k_anonymity_prefix: sha1.slice(0, 5),
          category: assessment.category,
          guessesLog10: assessment.guessesLog10,
          charsetEntropyBits: assessment.charsetEntropyBits,
          patterns: assessment.patterns.map((p) => p.type),
          analysisTimeMs: assessment.analysisTimeMs,
        },
        null,
        2,
      ),
    );
  };

  return (
    <div className="details-card">
      <h2 className="details-heading">Client-First Contract Playground</h2>
      <p className="more-copy">
        Inspect the typed <code>PasswordAssessmentResult</code> contract and
        5-char HIBP prefix locally in the browser (no backend required).
      </p>

      <input
        type="text"
        value={testInput}
        onChange={(e) => setTestInput(e.target.value)}
        placeholder="Test string…"
        className="glass-input inspector-input"
        aria-label="Developer contract test input"
      />

      <button
        type="button"
        className="btn btn-glass-primary"
        disabled={!testInput}
        onClick={() => void runContractTest()}
      >
        <Play size={15} aria-hidden="true" />
        <span>Run Local Contract Evaluation</span>
      </button>

      {output && (
        <pre className="api-output-pre" role="status">
          {output}
        </pre>
      )}
    </div>
  );
}
