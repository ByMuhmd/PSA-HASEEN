import { describe, expect, it } from 'vitest';
import {
  capCategoryByLength,
  capMlPredictionByLength,
} from '../src/services/lengthGuardrail';
import { evaluatePassword } from '../src/services/feedbackComposer';
import type { MlPredictionResult } from '../src/types/assessment';

const strongMl: MlPredictionResult = {
  strength_label: 'strong',
  ml_predicted_label: 'strong',
  strength_score: 92,
  is_leaked: false,
  class_probabilities: { strong: 0.99 },
  inference_time_ms: 1,
};

describe('length guardrail', () => {
  it('never lets a 3-character password be strong, even if the ML model says so', () => {
    const capped = capMlPredictionByLength(strongMl, 3);
    expect(capped.strength_label).toBe('very_weak');
    expect(capped.ml_predicted_label).toBe('very_weak');
    expect(capped.strength_score).toBeLessThanOrEqual(20);
    expect(capCategoryByLength('strong', 3)).toBe('very_weak');
    expect(evaluatePassword('aB!').category).toBe('very_weak');
  });

  it('caps 8-9 characters at weak and 10-11 at fair', () => {
    expect(capMlPredictionByLength(strongMl, 8).strength_label).toBe('weak');
    expect(capMlPredictionByLength(strongMl, 9).strength_score).toBeLessThanOrEqual(40);
    expect(capMlPredictionByLength(strongMl, 10).strength_label).toBe('medium');
    expect(capMlPredictionByLength(strongMl, 11).strength_score).toBeLessThanOrEqual(70);
    expect(capCategoryByLength('strong', 11)).toBe('fair');
  });

  it('allows strong only from 12 characters up, and never raises a low verdict', () => {
    expect(capMlPredictionByLength(strongMl, 12)).toEqual(strongMl);
    expect(capCategoryByLength('strong', 12)).toBe('strong');
    expect(capCategoryByLength('weak', 20)).toBe('weak');
  });
});
