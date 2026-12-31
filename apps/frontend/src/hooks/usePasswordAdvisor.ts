import { useCallback, useEffect, useRef, useState } from 'react';
import {
  evaluatePassword,
  INITIAL_BREACH_STATE,
} from '../services/feedbackComposer';
import { checkPasswordBreach } from '../services/hibpService';
import { predictWithMlModel } from '../services/mlApiService';
import { capMlPredictionByLength } from '../services/lengthGuardrail';
import type {
  BreachCheckResult,
  MlPredictionResult,
  PasswordAssessmentResult,
  StrengthCategory,
} from '../types/assessment';
import type {
  WorkerAnalyzeRequest,
  WorkerAnalyzeResponse,
} from '../workers/analyzer.worker';

const EMPTY_RESULT: PasswordAssessmentResult = evaluatePassword('');

function mapMlLabelToCategory(
  label: MlPredictionResult['strength_label'],
): StrengthCategory {
  if (label === 'medium') return 'fair';
  return label;
}

export function usePasswordAdvisor() {
  const [password, setPasswordState] = useState<string>('');
  const [autoCheckOnBlur, setAutoCheckOnBlur] = useState<boolean>(true);
  const [localOnlyMode, setLocalOnlyModeState] = useState<boolean>(false);
  const [assessment, setAssessment] =
    useState<PasswordAssessmentResult>(EMPTY_RESULT);
  const [breach, setBreach] = useState<BreachCheckResult>(INITIAL_BREACH_STATE);
  const [mlPrediction, setMlPrediction] =
    useState<MlPredictionResult | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);
  const passwordRef = useRef<string>('');
  const mlAbortRef = useRef<AbortController | null>(null);
  const mlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hibpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHibpCheckedPwRef = useRef<string>('');

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(
        new URL('../workers/analyzer.worker.ts', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = (event: MessageEvent<WorkerAnalyzeResponse>) => {
        const { id, result } = event.data;
        if (id === requestIdRef.current) {
          setAssessment(result);
        }
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearAll = useCallback(() => {
    passwordRef.current = '';
    lastHibpCheckedPwRef.current = '';
    requestIdRef.current += 1;
    mlAbortRef.current?.abort();
    if (mlTimerRef.current) clearTimeout(mlTimerRef.current);
    if (hibpTimerRef.current) clearTimeout(hibpTimerRef.current);
    setPasswordState('');
    setAssessment(EMPTY_RESULT);
    setBreach(INITIAL_BREACH_STATE);
    setMlPrediction(null);
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      clearAll();
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      passwordRef.current = '';
      mlAbortRef.current?.abort();
      if (mlTimerRef.current) clearTimeout(mlTimerRef.current);
      if (hibpTimerRef.current) clearTimeout(hibpTimerRef.current);
    };
  }, [clearAll]);

  const runBreachCheckFor = useCallback(async (targetPassword: string) => {
    if (!targetPassword) return;
    lastHibpCheckedPwRef.current = targetPassword;

    setBreach({
      status: 'checking',
      message: 'Checking 5-character SHA-1 prefix against HIBP range API…',
    });

    const result = await checkPasswordBreach(targetPassword);
    if (passwordRef.current === targetPassword) {
      setBreach(result);
    }
  }, []);

  const runBreachCheck = useCallback(async () => {
    await runBreachCheckFor(passwordRef.current);
  }, [runBreachCheckFor]);

  const setPassword = useCallback(
    (nextPassword: string) => {
      passwordRef.current = nextPassword;
      lastHibpCheckedPwRef.current = '';
      setPasswordState(nextPassword);
      setBreach(INITIAL_BREACH_STATE);
      setMlPrediction(null);
      mlAbortRef.current?.abort();
      if (mlTimerRef.current) clearTimeout(mlTimerRef.current);
      if (hibpTimerRef.current) clearTimeout(hibpTimerRef.current);

      if (!nextPassword) {
        requestIdRef.current += 1;
        setAssessment(EMPTY_RESULT);
        return;
      }

      const nextId = ++requestIdRef.current;
      if (workerRef.current) {
        const msg: WorkerAnalyzeRequest = { id: nextId, password: nextPassword };
        workerRef.current.postMessage(msg);
      } else {
        setAssessment(evaluatePassword(nextPassword));
      }

      // Query local trained ML backend (debounced 150ms) unless Local-Only Mode is active
      if (!localOnlyMode) {
        mlTimerRef.current = setTimeout(() => {
          const controller = new AbortController();
          mlAbortRef.current = controller;
          void predictWithMlModel(nextPassword, controller.signal).then((res) => {
            if (passwordRef.current === nextPassword && res) {
              setMlPrediction(res);
            }
          });
        }, 150);
      }

      // Automatically run k-anonymity breach check after typing pauses (650ms debounce)
      if (autoCheckOnBlur) {
        hibpTimerRef.current = setTimeout(() => {
          if (
            passwordRef.current === nextPassword &&
            lastHibpCheckedPwRef.current !== nextPassword
          ) {
            void runBreachCheckFor(nextPassword);
          }
        }, 650);
      }
    },
    [autoCheckOnBlur, localOnlyMode, runBreachCheckFor],
  );

  const setLocalOnlyMode = useCallback((enabled: boolean) => {
    setLocalOnlyModeState(enabled);
    mlAbortRef.current?.abort();
    if (mlTimerRef.current) clearTimeout(mlTimerRef.current);
    if (enabled) {
      setMlPrediction(null);
    } else if (passwordRef.current) {
      const current = passwordRef.current;
      const controller = new AbortController();
      mlAbortRef.current = controller;
      void predictWithMlModel(current, controller.signal).then((res) => {
        if (passwordRef.current === current && res) {
          setMlPrediction(res);
        }
      });
    }
  }, []);

  const handleInputBlur = useCallback(() => {
    if (
      autoCheckOnBlur &&
      passwordRef.current &&
      lastHibpCheckedPwRef.current !== passwordRef.current
    ) {
      if (hibpTimerRef.current) clearTimeout(hibpTimerRef.current);
      void runBreachCheckFor(passwordRef.current);
    }
  }, [autoCheckOnBlur, runBreachCheckFor]);

  const cappedMlPrediction = mlPrediction
    ? capMlPredictionByLength(mlPrediction, password.length)
    : null;

  const effectiveCategory: StrengthCategory = cappedMlPrediction
    ? mapMlLabelToCategory(cappedMlPrediction.strength_label)
    : assessment.category;

  const combinedResult: PasswordAssessmentResult =
    assessment.status === 'empty'
      ? EMPTY_RESULT
      : {
          ...assessment,
          category: effectiveCategory,
          mlPrediction: cappedMlPrediction,
          breach,
          suggestions:
            breach.status === 'found'
              ? [
                  'Do not use this password. It appears in a known compromised-password corpus and is likely targeted in automated credential-stuffing attacks.',
                  ...assessment.suggestions,
                ].slice(0, 3)
              : assessment.suggestions,
        };

  return {
    password,
    setPassword,
    clearAll,
    assessment: combinedResult,
    autoCheckOnBlur,
    setAutoCheckOnBlur,
    localOnlyMode,
    setLocalOnlyMode,
    runBreachCheck,
    handleInputBlur,
  };
}
