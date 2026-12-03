import type { DetectedPattern } from '../types/assessment';

const KEYBOARD_ROWS = [
  '1234567890-=',
  'qwertyuiop[]\\',
  "asdfghjkl;'",
  'zxcvbnm,./',
  '1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik,9ol.0p;/',
  'qazwsxedcrfvtgbyhnujmikolp',
];

const LEET_MAP: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '8': 'b',
  '(': 'c',
  '3': 'e',
  '6': 'g',
  '1': 'i',
  '!': 'i',
  '|': 'l',
  '0': 'o',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
  '2': 'z',
};

const COMMON_WORDS_FOR_LEET = new Set([
  'password',
  'welcome',
  'admin',
  'qwerty',
  'letmein',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'princess',
  'sunshine',
  'iloveyou',
  'master',
  'shadow',
  'summer',
  'winter',
  'spring',
  'autumn',
  'secret',
  'access',
  'system',
  'coffee',
  'soccer',
  'jordan',
  'michael',
  'charlie',
  'hunter',
  'killer',
  'flower',
  'purple',
  'orange',
  'silver',
  'golden',
  'school',
  'college',
  'university',
  'security',
  'account',
  'login',
  'google',
  'apple',
  'samsung',
  'family',
  'friend',
  'forever',
  'change',
  'passcode',
]);

function detectKeyboardWalk(password: string): DetectedPattern | null {
  const lower = password.toLowerCase();
  if (lower.length < 3) return null;

  for (const row of KEYBOARD_ROWS) {
    const reversed = row.split('').reverse().join('');
    for (let i = 0; i <= lower.length - 3; i++) {
      for (let len = Math.min(lower.length - i, 12); len >= 3; len--) {
        const sub = lower.slice(i, i + len);
        if (row.includes(sub) || reversed.includes(sub)) {
          return {
            id: 'pattern-keyboard-walk',
            type: 'keyboard_walk',
            label: 'Keyboard walk',
            explanation:
              'Contains adjacent keys typed in a predictable keyboard sequence (e.g. "qwerty" or "12345").',
            matchedTextLength: len,
            severity: len >= 5 ? 'high' : 'medium',
          };
        }
      }
    }
  }
  return null;
}

function detectRepetition(password: string): DetectedPattern | null {
  if (password.length < 3) return null;

  // Repeated single character (3+ times)
  const charRepeatMatch = password.match(/(.)\1{2,}/);
  if (charRepeatMatch) {
    return {
      id: 'pattern-repetition',
      type: 'repetition',
      label: 'Repeated characters',
      explanation:
        'Repeats the same character multiple times in a row, which reduces effective unpredictability.',
      matchedTextLength: charRepeatMatch[0].length,
      severity: charRepeatMatch[0].length >= 4 ? 'high' : 'medium',
    };
  }

  // Repeated multi-character chunk (2+ chars repeated immediately)
  const chunkRepeatMatch = password.match(/(.{2,})\1+/i);
  if (chunkRepeatMatch) {
    return {
      id: 'pattern-repetition',
      type: 'repetition',
      label: 'Repeated pattern',
      explanation:
        'Repeats the same short sequence of characters back-to-back.',
      matchedTextLength: chunkRepeatMatch[0].length,
      severity: 'medium',
    };
  }

  return null;
}

function detectSequence(password: string): DetectedPattern | null {
  if (password.length < 3) return null;
  const lower = password.toLowerCase();

  let maxRun = 1;
  let currentRun = 1;
  let direction = 0;

  for (let i = 1; i < lower.length; i++) {
    const prev = lower.charCodeAt(i - 1);
    const curr = lower.charCodeAt(i);
    const isSameClass =
      (/[a-z]/.test(lower[i - 1]) && /[a-z]/.test(lower[i])) ||
      (/[0-9]/.test(lower[i - 1]) && /[0-9]/.test(lower[i]));

    const diff = curr - prev;
    if (isSameClass && (diff === 1 || diff === -1)) {
      if (direction === 0 || direction === diff) {
        currentRun += 1;
        direction = diff;
        if (currentRun > maxRun) {
          maxRun = currentRun;
        }
      } else {
        currentRun = 2;
        direction = diff;
      }
    } else {
      currentRun = 1;
      direction = 0;
    }
  }

  if (maxRun >= 3) {
    return {
      id: 'pattern-sequence',
      type: 'sequence',
      label: 'Ascending or descending sequence',
      explanation:
        'Contains sequential letters or digits (such as "abc" or "987"), which password crackers test early.',
      matchedTextLength: maxRun,
      severity: maxRun >= 4 ? 'high' : 'medium',
    };
  }

  return null;
}

function detectDateSuffix(password: string): DetectedPattern | null {
  // Years 1940-2039 anywhere or at the end, or 6/8-digit date-like suffixes
  const yearMatch = password.match(/(?:19[4-9]\d|20[0-3]\d)/);
  if (yearMatch) {
    const isSuffix = password.endsWith(yearMatch[0]) || /[^\d]$/.test(password) && password.slice(0, -1).endsWith(yearMatch[0]);
    return {
      id: 'pattern-date-suffix',
      type: 'date_suffix',
      label: isSuffix ? 'Date or year suffix' : 'Embedded year',
      explanation:
        'Includes a 4-digit year or date-like number. Attackers routinely append years to common words.',
      matchedTextLength: yearMatch[0].length,
      severity: isSuffix ? 'high' : 'medium',
    };
  }

  // 6 or 8 digit date patterns like DDMMYY or DDMMYYYY at end
  const dateSuffixMatch = password.match(/(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])(?:\d{2}|\d{4})$/);
  if (dateSuffixMatch) {
    return {
      id: 'pattern-date-suffix',
      type: 'date_suffix',
      label: 'Date-like suffix',
      explanation:
        'Ends with a numeric pattern resembling a day/month/year date.',
      matchedTextLength: dateSuffixMatch[0].length,
      severity: 'high',
    };
  }

  return null;
}

function detectLeetspeak(password: string): DetectedPattern | null {
  if (password.length < 4) return null;

  let hasLeetChar = false;
  let normalized = '';
  for (const ch of password.toLowerCase()) {
    if (LEET_MAP[ch]) {
      hasLeetChar = true;
      normalized += LEET_MAP[ch];
    } else {
      normalized += ch;
    }
  }

  if (!hasLeetChar) return null;

  // Check if normalized string contains a known common word
  const alphaOnly = normalized.replace(/[^a-z]/g, '');
  for (const word of COMMON_WORDS_FOR_LEET) {
    if (normalized.includes(word) || alphaOnly.includes(word)) {
      return {
        id: 'pattern-leetspeak',
        type: 'leetspeak',
        label: 'Predictable character substitution',
        explanation:
          'Uses common symbol/digit substitutions (such as "@" for "a" or "0" for "o") on a familiar word. Cracking tools reverse these automatically.',
        matchedTextLength: word.length,
        severity: 'high',
      };
    }
  }

  return null;
}

/**
 * Independent, explainable pattern detectors.
 * Per the design specification, these are used for human-readable explanations
 * without applying duplicate arbitrary penalties on top of the zxcvbn guess estimate.
 */
export function runExplainablePatternDetectors(password: string): DetectedPattern[] {
  if (!password) return [];

  const results: DetectedPattern[] = [];

  if (password.length < 10) {
    results.push({
      id: 'pattern-short-length',
      type: 'short_length',
      label: 'Short length',
      explanation: `Only ${password.length} character${password.length === 1 ? '' : 's'} long. Longer passphrases dramatically increase search space.`,
      matchedTextLength: password.length,
      severity: password.length < 8 ? 'high' : 'medium',
    });
  }

  const detectors = [
    detectLeetspeak,
    detectDateSuffix,
    detectKeyboardWalk,
    detectSequence,
    detectRepetition,
  ];

  for (const detect of detectors) {
    const match = detect(password);
    if (match) {
      results.push(match);
    }
  }

  return results;
}
