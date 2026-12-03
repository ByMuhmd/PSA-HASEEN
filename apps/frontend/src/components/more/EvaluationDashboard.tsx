import { useState } from 'react';
import { Play } from 'lucide-react';
import { evaluatePassword } from '../../services/feedbackComposer';

const BENCHMARK_SAMPLES = [
  '123456',
  'password',
  'qwerty123!',
  'Summer2026!',
  'P@ssw0rd1',
  'Football2018',
  'Kestrel_94',
  'Harbor_Mist_41',
  'canyon-velvet-orbit-lantern',
  'xK9#mP2$vL8@qR4!',
];

export function EvaluationDashboard() {
  const [liveStats, setLiveStats] = useState<{
    p50: number;
    p95: number;
    max: number;
  } | null>(null);

  const runLiveBenchmark = () => {
    const timings: number[] = [];
    for (const pw of BENCHMARK_SAMPLES) {
      const t0 = performance.now();
      evaluatePassword(pw);
      timings.push(performance.now() - t0);
    }
    timings.sort((a, b) => a - b);
    const p50 = timings[Math.floor(timings.length * 0.5)];
    const p95 = timings[Math.min(timings.length - 1, Math.ceil(timings.length * 0.95) - 1)];
    const max = timings[timings.length - 1];
    setLiveStats({
      p50: Number(p50.toFixed(2)),
      p95: Number(p95.toFixed(2)),
      max: Number(max.toFixed(2)),
    });
  };

  return (
    <div className="details-card">
      <h2 className="details-heading">Measured ML &amp; Cross-Source Results</h2>
      <div className="stats-grid">
        <div className="stat-item">
          <dt>Merged Accuracy (160k test)</dt>
          <dd>94.37%</dd>
        </div>
        <div className="stat-item">
          <dt>Weighted F1</dt>
          <dd>0.9332</dd>
        </div>
        <div className="stat-item">
          <dt>Cross-Source Drift</dt>
          <dd>KL 12.28 bits</dd>
        </div>
      </div>

      <p className="more-copy">
        <strong>Pattern Detector F1 (RQ2):</strong> Keyboard Walk <code>1.00</code>,
        Date Suffix <code>1.00</code>, Repetition <code>0.80</code>, Sequence{' '}
        <code>0.75</code>, Leetspeak <code>0.67</code>.
      </p>

      <h3 className="details-heading">Live Device Latency Benchmark (RQ5)</h3>
      <button
        type="button"
        className="btn btn-glass-primary"
        onClick={runLiveBenchmark}
      >
        <Play size={16} aria-hidden="true" />
        <span>Run Live Benchmark (10 Samples)</span>
      </button>

      {liveStats && (
        <div className="stats-grid" role="status">
          <div className="stat-item">
            <dt>Device p50</dt>
            <dd>{liveStats.p50} ms</dd>
          </div>
          <div className="stat-item">
            <dt>Device p95</dt>
            <dd>{liveStats.p95} ms</dd>
          </div>
          <div className="stat-item">
            <dt>Max</dt>
            <dd>{liveStats.max} ms</dd>
          </div>
        </div>
      )}
    </div>
  );
}
