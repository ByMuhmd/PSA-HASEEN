import { useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileText,
  Settings,
  ShieldCheck,
  Smile,
} from 'lucide-react';

type MoreSection =
  | 'menu'
  | 'methodology'
  | 'privacy'
  | 'evaluation'
  | 'usability'
  | 'developers'
  | 'settings';

interface MoreViewProps {
  autoCheckOnBlur: boolean;
  onToggleAutoCheck: (enabled: boolean) => void;
}

const MENU_ITEMS: {
  id: Exclude<MoreSection, 'menu'>;
  title: string;
  subtitle: string;
  icon: typeof FileText;
}[] = [
  {
    id: 'methodology',
    title: 'Analysis & Methodology',
    subtitle: 'Learn how we analyze passwords locally',
    icon: FileText,
  },
  {
    id: 'privacy',
    title: 'Privacy Audit',
    subtitle: 'Inspect our zero-telemetry & k-anonymity boundary',
    icon: ShieldCheck,
  },
  {
    id: 'evaluation',
    title: 'Evaluation Dashboard',
    subtitle: 'View measured model & baseline metrics',
    icon: Activity,
  },
  {
    id: 'usability',
    title: 'Usability Study',
    subtitle: 'SUS & comprehension protocol',
    icon: Smile,
  },
  {
    id: 'developers',
    title: 'Developers',
    subtitle: 'Client-first architecture & contracts',
    icon: Code2,
  },
  {
    id: 'settings',
    title: 'Settings',
    subtitle: 'Customize your breach-check preference',
    icon: Settings,
  },
];

export function MoreView({
  autoCheckOnBlur,
  onToggleAutoCheck,
}: MoreViewProps) {
  const [section, setSection] = useState<MoreSection>('menu');

  if (section !== 'menu') {
    const current = MENU_ITEMS.find((m) => m.id === section)!;
    return (
      <section className="screen-section" aria-labelledby="more-sub-title">
        <div className="subview-topbar">
          <button
            type="button"
            className="back-btn"
            onClick={() => setSection('menu')}
            aria-label="Back to More menu"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <h1 id="more-sub-title" className="subview-title">
            {current.title}
          </h1>
          <span className="topbar-spacer" aria-hidden="true" />
        </div>

        <div className="glass-card details-card">
          {section === 'methodology' && (
            <>
              <h2 className="details-heading">Hybrid Client-First Pipeline</h2>
              <p className="more-copy">
                1. <strong>zxcvbn-style Decomposition</strong> runs in a Web
                Worker to estimate guess rank (<code>guessesLog10</code>) across
                ranked dictionaries, spatial keyboard graphs, dates, sequences,
                and repetitions.
              </p>
              <p className="more-copy">
                2. <strong>Independent Explainable Detectors</strong> surface up
                to 3 human-readable reasons (keyboard walks, leetspeak, date
                suffixes) without applying duplicate numeric penalties.
              </p>
              <p className="more-copy">
                3. <strong>Calibrated Thresholds</strong>: Very weak (&lt;
                10^4), Weak (10^4–10^6), Fair (10^6–10^10), Strong (&gt;=
                10^10).
              </p>
            </>
          )}

          {section === 'privacy' && (
            <>
              <h2 className="details-heading">Zero-Telemetry Boundary</h2>
              <ul className="details-list">
                <li className="details-item">
                  <span>
                    <strong>Volatile memory only:</strong> Passwords are never
                    written to localStorage, cookies, or logs, and are cleared on
                    reset/pagehide.
                  </span>
                </li>
                <li className="details-item">
                  <span>
                    <strong>k-Anonymity lookup:</strong> Only the first 5 hex
                    characters of SHA-1(UTF-8(password)) are sent to{' '}
                    <code>api.pwnedpasswords.com/range/</code> with{' '}
                    <code>Add-Padding: true</code>.
                  </span>
                </li>
                <li className="details-item">
                  <span>
                    <strong>Strict CSP:</strong> Connects only to{' '}
                    <code>'self'</code> and{' '}
                    <code>https://api.pwnedpasswords.com</code>.
                  </span>
                </li>
              </ul>
            </>
          )}

          {section === 'evaluation' && (
            <>
              <h2 className="details-heading">Measured Research Baselines</h2>
              <p className="more-copy">
                ML Classifier (<code>HistGradientBoostingClassifier</code>,
                trained on 400k stratified rows from RockYou + synthetic
                controls):
              </p>
              <div className="stats-grid">
                <div className="stat-item">
                  <dt>Accuracy (held-out)</dt>
                  <dd>87.32%</dd>
                </div>
                <div className="stat-item">
                  <dt>Weighted F1</dt>
                  <dd>0.8430</dd>
                </div>
                <div className="stat-item">
                  <dt>Frontend Unit Tests</dt>
                  <dd>22 / 22 Passing</dd>
                </div>
              </div>
              <p className="model-disclaimer">
                Note: Prior-study figures in the literature review are not
                transferred; only measured project outputs are shown here.
              </p>
            </>
          )}

          {section === 'usability' && (
            <>
              <h2 className="details-heading">Usability Evaluation Protocol</h2>
              <p className="more-copy">
                Planned evaluation measures System Usability Scale (SUS), task
                completion rate, time-on-task, and comprehension of pattern
                explanations vs. composition-rule-only meters.
              </p>
            </>
          )}

          {section === 'developers' && (
            <>
              <h2 className="details-heading">Open Architecture</h2>
              <p className="more-copy">
                Built with React, TypeScript, Vite, Web Workers, and{' '}
                <code>@zxcvbn-ts/core</code>. No backend server is required for
                the MVP; shared JSON Schema &amp; TypeScript contracts live in{' '}
                <code>packages/contracts</code>.
              </p>
            </>
          )}

          {section === 'settings' && (
            <>
              <h2 className="details-heading">Breach Check Preferences</h2>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoCheckOnBlur}
                  onChange={(e) => onToggleAutoCheck(e.target.checked)}
                  className="custom-checkbox-input"
                />
                <span className="custom-checkbox-box" aria-hidden="true" />
                <span className="checkbox-text">
                  Automatically run k-anonymity breach check on input blur
                </span>
              </label>
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="screen-section" aria-labelledby="more-title">
      <div className="more-header">
        <Settings size={24} className="icon-amber" aria-hidden="true" />
        <h1 id="more-title" className="hero-title" style={{ fontSize: '1.65rem' }}>
          More
        </h1>
      </div>

      <div className="more-menu-list">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className="glass-menu-item"
              onClick={() => setSection(item.id)}
            >
              <span className="menu-item-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className="menu-item-text">
                <strong>{item.title}</strong>
                <span>{item.subtitle}</span>
              </span>
              <ChevronRight size={18} className="menu-chevron" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
