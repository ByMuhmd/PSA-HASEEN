import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common';
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en';
import type { DetectedPattern, StrengthCategory } from '../types/assessment';

let engine: ZxcvbnFactory | null = null;

function getEngine(): ZxcvbnFactory {
  if (!engine) {
    engine = new ZxcvbnFactory({
      translations: zxcvbnEnPackage.translations,
      graphs: zxcvbnCommonPackage.adjacencyGraphs,
      dictionary: {
        ...zxcvbnCommonPackage.dictionary,
        ...zxcvbnEnPackage.dictionary,
      },
    });
  }
  return engine;
}

/**
 * Maps zxcvbn guessesLog10 to four calibrated strength categories:
 * - very_weak: < 4   (< 10^4 guesses)
 * - weak:      [4,6) (10^4 to 10^6 guesses)
 * - fair:      [6,10)(10^6 to 10^10 guesses)
 * - strong:    >= 10 (>= 10^10 guesses)
 */
export function categorizeGuessesLog10(guessesLog10: number): StrengthCategory {
  if (guessesLog10 < 4) return 'very_weak';
  if (guessesLog10 < 6) return 'weak';
  if (guessesLog10 < 10) return 'fair';
  return 'strong';
}

export interface ZxcvbnEstimate {
  guesses: number;
  guessesLog10: number;
  category: StrengthCategory;
  crackTimeDisplay: string;
  matchedPatterns: DetectedPattern[];
}

export function runZxcvbnEstimate(password: string): ZxcvbnEstimate {
  const result = getEngine().check(password);
  const guessesLog10 = Number(result.guessesLog10.toFixed(2));
  const category = categorizeGuessesLog10(guessesLog10);
  const crackTimeDisplay = String(
    result.crackTimes?.offlineSlowHashingXPerSecond?.display ?? 'unknown',
  );

  const matchedPatterns: DetectedPattern[] = [];
  for (const match of result.sequence) {
    if (match.pattern === 'dictionary') {
      matchedPatterns.push({
        id: `zxcvbn-dict-${match.i}-${match.j}`,
        type: 'dictionary',
        label: match.l33t ? 'Dictionary word with substitutions' : 'Common word or name',
        explanation:
          'Contains a word or name found in ranked password dictionaries, making it vulnerable to dictionary attacks.',
        matchedTextLength: match.token.length,
        severity: match.token.length >= 5 ? 'high' : 'medium',
      });
    } else if (match.pattern === 'spatial') {
      matchedPatterns.push({
        id: `zxcvbn-spatial-${match.i}-${match.j}`,
        type: 'keyboard_walk',
        label: 'Keyboard pattern',
        explanation:
          'Follows a spatial path across adjacent keys on a standard keyboard.',
        matchedTextLength: match.token.length,
        severity: 'high',
      });
    } else if (match.pattern === 'date') {
      matchedPatterns.push({
        id: `zxcvbn-date-${match.i}-${match.j}`,
        type: 'date_suffix',
        label: 'Date pattern',
        explanation:
          'Contains a date-like number that attackers prioritize in targeted guesses.',
        matchedTextLength: match.token.length,
        severity: 'medium',
      });
    } else if (match.pattern === 'sequence') {
      matchedPatterns.push({
        id: `zxcvbn-seq-${match.i}-${match.j}`,
        type: 'sequence',
        label: 'Character sequence',
        explanation:
          'Uses a predictable alphabetical or numeric sequence.',
        matchedTextLength: match.token.length,
        severity: 'medium',
      });
    } else if (match.pattern === 'repeat') {
      matchedPatterns.push({
        id: `zxcvbn-repeat-${match.i}-${match.j}`,
        type: 'repetition',
        label: 'Repeated segment',
        explanation:
          'Repeats characters or short blocks, reducing effective search space.',
        matchedTextLength: match.token.length,
        severity: 'medium',
      });
    }
  }

  return {
    guesses: result.guesses,
    guessesLog10,
    category,
    crackTimeDisplay,
    matchedPatterns,
  };
}
