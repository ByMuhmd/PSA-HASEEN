import { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import {
  generatePassphrase,
  generateRandomPassword,
  type PassphraseOptions,
  type RandomGeneratorOptions,
} from '../services/passwordGenerator';

interface PasswordGeneratorViewProps {
  defaultMode?: 'random' | 'passphrase';
  defaultLength?: number;
  clipboardClearSeconds?: number;
  onUseInChecker?: (generated: string) => void;
}

export function PasswordGeneratorView({
  defaultMode = 'random',
  defaultLength = 16,
  clipboardClearSeconds = 30,
  onUseInChecker,
}: PasswordGeneratorViewProps) {
  const [mode, setMode] = useState<'random' | 'passphrase'>(defaultMode);
  const [randomOpts, setRandomOpts] = useState<RandomGeneratorOptions>({
    length: defaultLength,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
  });
  const [phraseOpts, setPhraseOpts] = useState<PassphraseOptions>({
    wordCount: 4,
    separator: '-',
    capitalize: false,
  });

  const [generated, setGenerated] = useState<string>(() =>
    defaultMode === 'random'
      ? generateRandomPassword({
          length: defaultLength,
          uppercase: true,
          lowercase: true,
          numbers: true,
          symbols: true,
        })
      : generatePassphrase({
          wordCount: 4,
          separator: '-',
          capitalize: false,
        }),
  );
  const [copiedModalOpen, setCopiedModalOpen] = useState(false);

  const handleGenerate = (
    nextMode = mode,
    nextRandom = randomOpts,
    nextPhrase = phraseOpts,
  ) => {
    const next =
      nextMode === 'random'
        ? generateRandomPassword(nextRandom)
        : generatePassphrase(nextPhrase);
    setGenerated(next);
  };

  const handleModeSwitch = (nextMode: 'random' | 'passphrase') => {
    setMode(nextMode);
    handleGenerate(nextMode, randomOpts, phraseOpts);
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generated);
        if (clipboardClearSeconds > 0) {
          setTimeout(() => {
            void navigator.clipboard?.writeText('').catch(() => {});
          }, clipboardClearSeconds * 1000);
        }
      }
      setCopiedModalOpen(true);
    } catch {
      setCopiedModalOpen(true);
    }
  };

  return (
    <section className="screen-section" aria-labelledby="generator-title">
      <div className="subview-topbar">
        <span className="topbar-spacer" aria-hidden="true" />
        <h1 id="generator-title" className="subview-title">
          Password Generator
        </h1>
        <span className="topbar-spacer" aria-hidden="true" />
      </div>

      <div className="mode-tabs" role="tablist" aria-label="Generator mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'random'}
          className={`mode-tab ${mode === 'random' ? 'active' : ''}`}
          onClick={() => handleModeSwitch('random')}
        >
          Random Characters
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'passphrase'}
          className={`mode-tab ${mode === 'passphrase' ? 'active' : ''}`}
          onClick={() => handleModeSwitch('passphrase')}
        >
          Passphrase (4+ Words)
        </button>
      </div>

      <div className="glass-card generated-box">
        <code className="generated-output" aria-live="polite">
          {generated}
        </code>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void handleCopy()}
          aria-label="Copy generated password"
          title="Copy password"
        >
          <Copy size={19} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className="btn btn-glass-secondary"
        onClick={() => handleGenerate()}
      >
        <RefreshCw size={18} aria-hidden="true" />
        <span>Generate New</span>
      </button>

      {mode === 'random' ? (
        <div className="glass-card options-card">
          <h2 className="details-heading">Options</h2>
          <div className="slider-header">
            <label htmlFor="length-slider" className="field-label">
              Length
            </label>
            <strong className="slider-value">{randomOpts.length}</strong>
          </div>
          <input
            id="length-slider"
            type="range"
            min={8}
            max={32}
            value={randomOpts.length}
            onChange={(e) => {
              const updated = {
                ...randomOpts,
                length: Number(e.target.value),
              };
              setRandomOpts(updated);
              handleGenerate('random', updated, phraseOpts);
            }}
            className="range-slider"
          />

          <div className="checkbox-stack">
            {(
              [
                ['uppercase', 'Include Uppercase Letters'],
                ['lowercase', 'Include Lowercase Letters'],
                ['numbers', 'Include Numbers'],
                ['symbols', 'Include Symbols'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={randomOpts[key]}
                  onChange={(e) => {
                    const updated = { ...randomOpts, [key]: e.target.checked };
                    setRandomOpts(updated);
                    handleGenerate('random', updated, phraseOpts);
                  }}
                  className="custom-checkbox-input"
                />
                <span className="custom-checkbox-box" aria-hidden="true" />
                <span className="checkbox-text">{label}</span>
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="glass-card options-card">
          <h2 className="details-heading">Passphrase Options</h2>
          <div className="slider-header">
            <label htmlFor="words-slider" className="field-label">
              Word Count
            </label>
            <strong className="slider-value">{phraseOpts.wordCount}</strong>
          </div>
          <input
            id="words-slider"
            type="range"
            min={4}
            max={8}
            value={phraseOpts.wordCount}
            onChange={(e) => {
              const updated = {
                ...phraseOpts,
                wordCount: Number(e.target.value),
              };
              setPhraseOpts(updated);
              handleGenerate('passphrase', randomOpts, updated);
            }}
            className="range-slider"
          />

          <label className="checkbox-row" style={{ marginTop: '0.75rem' }}>
            <input
              type="checkbox"
              checked={phraseOpts.capitalize}
              onChange={(e) => {
                const updated = {
                  ...phraseOpts,
                  capitalize: e.target.checked,
                };
                setPhraseOpts(updated);
                handleGenerate('passphrase', randomOpts, updated);
              }}
              className="custom-checkbox-input"
            />
            <span className="custom-checkbox-box" aria-hidden="true" />
            <span className="checkbox-text">Capitalize Each Word</span>
          </label>
        </div>
      )}

      <div className="action-stack">
        <button
          type="button"
          className="btn btn-glass-primary"
          onClick={() => void handleCopy()}
        >
          <Copy size={18} aria-hidden="true" />
          <span>Copy to Clipboard</span>
        </button>

        {onUseInChecker && (
          <button
            type="button"
            className="btn btn-glass-secondary"
            onClick={() => onUseInChecker(generated)}
          >
            Test in Checker
          </button>
        )}
      </div>

      {copiedModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="copied-modal-title"
        >
          <div className="glass-modal">
            <div className="modal-check-badge" aria-hidden="true">
              <Check size={28} strokeWidth={3} />
            </div>
            <h2 id="copied-modal-title" className="modal-title">
              Password Copied!
            </h2>
            <p className="modal-body">
              Your password has been copied to clipboard.
              {clipboardClearSeconds > 0
                ? ` Auto-clear scheduled in ${clipboardClearSeconds}s.`
                : ' Clear your clipboard after pasting it.'}
            </p>
            <button
              type="button"
              className="btn btn-glass-secondary modal-btn"
              onClick={() => setCopiedModalOpen(false)}
              autoFocus
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
