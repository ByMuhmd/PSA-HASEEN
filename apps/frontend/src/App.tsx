import { useState } from 'react';
import { KeyRound, MoreHorizontal, Shield } from 'lucide-react';
import { AnalysisDetailsView } from './components/AnalysisDetailsView';
import { BreachCheckView } from './components/BreachCheckView';
import { CheckerView } from './components/CheckerView';
import { HaseenLogo } from './components/HaseenLogo';
import { MoreView } from './components/MoreView';
import { PasswordGeneratorView } from './components/PasswordGeneratorView';
import { usePasswordAdvisor } from './hooks/usePasswordAdvisor';

type ActiveTab = 'checker' | 'generator' | 'more';
type CheckerSubView = 'home' | 'analysis' | 'breach';

export function App() {
  const {
    password,
    setPassword,
    clearAll,
    assessment,
    autoCheckOnBlur,
    setAutoCheckOnBlur,
    localOnlyMode,
    setLocalOnlyMode,
    runBreachCheck,
    handleInputBlur,
  } = usePasswordAdvisor();

  const [activeTab, setActiveTab] = useState<ActiveTab>('checker');
  const [checkerView, setCheckerView] = useState<CheckerSubView>('home');
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState<number>(30);
  const [defaultGenMode, setDefaultGenMode] = useState<'random' | 'passphrase'>('random');
  const [defaultGenLength, setDefaultGenLength] = useState<number>(16);

  const handleOpenBreachCheck = () => {
    setActiveTab('checker');
    setCheckerView('breach');
    void runBreachCheck();
  };

  const handleTryAnother = () => {
    clearAll();
    setCheckerView('home');
  };

  const handleUseGeneratedInChecker = (generated: string) => {
    setPassword(generated);
    setActiveTab('checker');
    setCheckerView('analysis');
  };

  return (
    <div className="app-shell">
      <header className="top-brand-bar">
        <div className="brand-row">
          <HaseenLogo size={36} />
          <div>
            <span className="brand-kicker">HASEEN · حصين</span>
            <span className="brand-sub">Privacy-First Password Advisor</span>
          </div>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'checker' && checkerView === 'home' && (
          <CheckerView
            password={password}
            assessment={assessment}
            autoCheckOnBlur={autoCheckOnBlur}
            onPasswordChange={setPassword}
            onInputBlur={handleInputBlur}
            onClear={clearAll}
            onToggleAutoCheck={setAutoCheckOnBlur}
            onOpenAnalysis={() => setCheckerView('analysis')}
            onOpenBreachCheck={handleOpenBreachCheck}
          />
        )}

        {activeTab === 'checker' && checkerView === 'analysis' && (
          <AnalysisDetailsView
            assessment={assessment}
            onBack={() => setCheckerView('home')}
            onTryAnother={handleTryAnother}
            onCheckBreach={handleOpenBreachCheck}
          />
        )}

        {activeTab === 'checker' && checkerView === 'breach' && (
          <BreachCheckView
            breach={assessment.breach}
            onBack={() => setCheckerView('home')}
            onCheckAnother={handleTryAnother}
            onRetry={() => void runBreachCheck()}
          />
        )}

        {activeTab === 'generator' && (
          <PasswordGeneratorView
            defaultMode={defaultGenMode}
            defaultLength={defaultGenLength}
            clipboardClearSeconds={clipboardClearSeconds}
            onUseInChecker={handleUseGeneratedInChecker}
          />
        )}

        {activeTab === 'more' && (
          <MoreView
            autoCheckOnBlur={autoCheckOnBlur}
            onToggleAutoCheck={setAutoCheckOnBlur}
            localOnlyMode={localOnlyMode}
            onToggleLocalOnly={setLocalOnlyMode}
            hasActivePassword={Boolean(password)}
            onPurgeAll={clearAll}
            clipboardClearSeconds={clipboardClearSeconds}
            onChangeClipboardClear={setClipboardClearSeconds}
            defaultGenMode={defaultGenMode}
            onChangeDefaultGenMode={setDefaultGenMode}
            defaultGenLength={defaultGenLength}
            onChangeDefaultGenLength={setDefaultGenLength}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        <button
          type="button"
          className={`nav-item ${activeTab === 'checker' ? 'active' : ''}`}
          aria-current={activeTab === 'checker' ? 'page' : undefined}
          onClick={() => {
            setActiveTab('checker');
            setCheckerView('home');
          }}
        >
          <Shield size={20} aria-hidden="true" />
          <span>Checker</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeTab === 'generator' ? 'active' : ''}`}
          aria-current={activeTab === 'generator' ? 'page' : undefined}
          onClick={() => setActiveTab('generator')}
        >
          <KeyRound size={20} aria-hidden="true" />
          <span>Generator</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeTab === 'more' ? 'active' : ''}`}
          aria-current={activeTab === 'more' ? 'page' : undefined}
          onClick={() => setActiveTab('more')}
        >
          <MoreHorizontal size={20} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
