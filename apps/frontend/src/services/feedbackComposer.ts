import type {
  BreachCheckResult,
  DetectedPattern,
  PasswordAssessmentResult,
  StrengthCategory,
} from '../types/assessment';
import { runExplainablePatternDetectors } from './patternDetectors';
import { runZxcvbnEstimate } from './zxcvbnEngine';
import { capCategoryByLength } from './lengthGuardrail';

const SEVERITY_ORDER: Record<DetectedPattern['severity'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Merges zxcvbn sequence matches with independent explainable pattern detectors
 * without duplicating pattern types or applying duplicate numeric penalties.
 */
export function mergeWithoutDuplicatePenalties(
  zxcvbnPatterns: DetectedPattern[],
  detectorPatterns: DetectedPattern[],
): DetectedPattern[] {
  const byType = new Map<DetectedPattern['type'], DetectedPattern>();

  // Prefer independent detector explanations when available (more user-friendly),
  // then fill in any additional types discovered by zxcvbn (e.g. dictionary).
  for (const pattern of detectorPatterns) {
    if (!byType.has(pattern.type)) {
      byType.set(pattern.type, pattern);
    }
  }
  for (const pattern of zxcvbnPatterns) {
    if (!byType.has(pattern.type)) {
      byType.set(pattern.type, pattern);
    }
  }

  return Array.from(byType.values()).sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
}

function buildSuggestions(
  category: StrengthCategory,
  patterns: DetectedPattern[],
): string[] {
  const suggestions: string[] = [];
  const types = new Set(patterns.map((p) => p.type));

  if (category === 'very_weak' || category === 'weak' || types.has('short_length')) {
    suggestions.push(
      'Use a longer passphrase of 4 or more unrelated words (e.g., "canyon-velvet-orbit-lantern"), or generate a unique random password with a password manager.',
    );
  }

  if (types.has('dictionary') || types.has('leetspeak')) {
    suggestions.push(
      'Avoid familiar words, names, or predictable character substitutions like "@" for "a" or "0" for "o"—modern crackers test these automatically.',
    );
  }

  if (types.has('date_suffix')) {
    suggestions.push(
      'Remove years or date-like numbers; appending a year to a word adds very little resistance against targeted guessing.',
    );
  }

  if (types.has('keyboard_walk') || types.has('sequence') || types.has('repetition')) {
    suggestions.push(
      'Replace adjacent keyboard runs, repeated characters, and alphabetical/numeric sequences with unpredictable words or random characters.',
    );
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Keep this password unique to this account and store it in a reputable password manager. No meter can guarantee absolute safety.',
    );
  }

  return suggestions.slice(0, 3);
}

export const INITIAL_BREACH_STATE: BreachCheckResult = {
  status: 'not_checked',
  message:
    'Optional check not run yet. After you finish typing, you can check whether this password appears in a known breach corpus using k-anonymity.',
};

/**
 * Computes raw character-set combinatorial entropy H_max = L * log2(|A|).
 * Shown strictly as an educational baseline, never as the primary strength label.
 */
export function computeCharsetEntropyBits(password: string): number {
  if (!password) return 0;
  let alphabet = 0;
  if (/[a-z]/.test(password)) alphabet += 26;
  if (/[A-Z]/.test(password)) alphabet += 26;
  if (/[0-9]/.test(password)) alphabet += 10;
  if (/[^a-zA-Z0-9]/.test(password)) alphabet += 32;
  if (alphabet === 0) return 0;
  return Number((password.length * Math.log2(alphabet)).toFixed(1));
}

export function evaluatePassword(
  password: string,
  breach: BreachCheckResult = INITIAL_BREACH_STATE,
): PasswordAssessmentResult {
  const start = performance.now();

  if (!password) {
    return {
      status: 'empty',
      category: 'very_weak',
      guesses: 0,
      guessesLog10: 0,
      charsetEntropyBits: 0,
      crackTimeDisplay: '—',
      patterns: [],
      reasons: [],
      suggestions: [],
      breach: INITIAL_BREACH_STATE,
      analysisTimeMs: 0,
    };
  }

  const estimate = runZxcvbnEstimate(password);
  const detectorPatterns = runExplainablePatternDetectors(password);
  const mergedPatterns = mergeWithoutDuplicatePenalties(
    estimate.matchedPatterns,
    detectorPatterns,
  );

  const category = capCategoryByLength(estimate.category, password.length);
  const reasons = mergedPatterns.slice(0, 3).map((p) => `${p.label}: ${p.explanation}`);
  const suggestions = buildSuggestions(category, mergedPatterns);

  // Per design rule: Keep breach membership separate from the numeric estimate,
  // but a positive breach match overrides normal advice with a clear "do not use" warning.
  const finalSuggestions =
    breach.status === 'found'
      ? [
          'Do not use this password. It appears in a known compromised-password corpus and is likely targeted in automated credential-stuffing attacks.',
          ...suggestions,
        ].slice(0, 3)
      : suggestions;

  const analysisTimeMs = Number((performance.now() - start).toFixed(2));

  return {
    status: 'analyzed',
    category,
    guesses: estimate.guesses,
    guessesLog10: estimate.guessesLog10,
    charsetEntropyBits: computeCharsetEntropyBits(password),
    crackTimeDisplay: estimate.crackTimeDisplay,
    patterns: mergedPatterns,
    reasons,
    suggestions: finalSuggestions,
    breach,
    analysisTimeMs,
  };
}
