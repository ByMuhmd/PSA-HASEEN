/**
 * Client-side 25-feature extractor matching ml/src/feature_engineering/password_features.py
 * plus SHA-1 / SHA-256 local hashing so raw plaintext passwords never need to leave the browser.
 */

const KEYBOARD_WALKS = [
  'qwerty', 'qwert', 'werty', 'ertyu', 'rtyui', 'tyuio', 'yuiop',
  'asdfg', 'sdfgh', 'dfghj', 'fghjk', 'ghjkl',
  'zxcvb', 'xcvbn', 'cvbnm',
  'qazwsx', '1qaz', '2wsx', '3edc', 'qwe', 'asd', 'zxc',
  '12345', '23456', '34567', '45678', '56789', '67890',
  '09876', '98765', '87654', '76543', '65432', '54321',
];

const LEET_CHARS = new Set(['@', '0', '1', '3', '4', '5', '7', '$', '!']);

export const ML_FEATURE_NAMES = [
  'length',
  'num_lower',
  'num_upper',
  'num_digits',
  'num_special',
  'ratio_lower',
  'ratio_upper',
  'ratio_digits',
  'ratio_special',
  'char_classes',
  'unique_chars',
  'unique_ratio',
  'shannon_entropy_bits',
  'max_consecutive_repeat',
  'max_digit_run',
  'max_alpha_run',
  'sequential_digit_runs',
  'sequential_alpha_runs',
  'keyboard_walk_hits',
  'starts_upper_ends_digit',
  'ends_with_year',
  'digit_only',
  'alpha_only',
  'leet_count',
  'char_class_transitions',
] as const;

export function extractPasswordFeatures(password: string): number[] {
  const n = password.length;
  if (n === 0) return new Array(ML_FEATURE_NAMES.length).fill(0);

  let numLower = 0;
  let numUpper = 0;
  let numDigits = 0;
  let numSpecial = 0;
  let leetCount = 0;

  let maxRepeat = 1;
  let currRepeat = 1;
  let maxDigitRun = 0;
  let currDigitRun = 0;
  let maxAlphaRun = 0;
  let currAlphaRun = 0;
  let transitions = 0;

  let prevCh = '';
  let prevCls = -1;
  const counts = new Map<string, number>();

  for (let idx = 0; idx < n; idx++) {
    const ch = password[idx];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);

    let cls = 3;
    if (ch >= 'a' && ch <= 'z') {
      numLower++;
      cls = 0;
      currAlphaRun++;
      if (currAlphaRun > maxAlphaRun) maxAlphaRun = currAlphaRun;
      currDigitRun = 0;
    } else if (ch >= 'A' && ch <= 'Z') {
      numUpper++;
      cls = 1;
      currAlphaRun++;
      if (currAlphaRun > maxAlphaRun) maxAlphaRun = currAlphaRun;
      currDigitRun = 0;
    } else if (ch >= '0' && ch <= '9') {
      numDigits++;
      cls = 2;
      currDigitRun++;
      if (currDigitRun > maxDigitRun) maxDigitRun = currDigitRun;
      currAlphaRun = 0;
    } else {
      numSpecial++;
      cls = 3;
      currDigitRun = 0;
      currAlphaRun = 0;
    }

    if (LEET_CHARS.has(ch)) leetCount++;

    if (idx > 0) {
      if (ch === prevCh) {
        currRepeat++;
        if (currRepeat > maxRepeat) maxRepeat = currRepeat;
      } else {
        currRepeat = 1;
      }
      if (cls !== prevCls) transitions++;
    }

    prevCh = ch;
    prevCls = cls;
  }

  const uniqueChars = counts.size;
  let entropyPerChar = 0;
  for (const c of counts.values()) {
    const p = c / n;
    entropyPerChar -= p * Math.log2(p);
  }
  const shannonEntropyBits = entropyPerChar * n;

  const charClasses =
    (numLower > 0 ? 1 : 0) +
    (numUpper > 0 ? 1 : 0) +
    (numDigits > 0 ? 1 : 0) +
    (numSpecial > 0 ? 1 : 0);

  let seqDigitRuns = 0;
  let seqAlphaRuns = 0;
  const lowerPw = password.toLowerCase();
  if (n >= 3) {
    for (let i = 0; i < n - 2; i++) {
      const c1 = lowerPw[i];
      const c2 = lowerPw[i + 1];
      const c3 = lowerPw[i + 2];
      const o1 = c1.charCodeAt(0);
      const o2 = c2.charCodeAt(0);
      const o3 = c3.charCodeAt(0);
      if (c1 >= '0' && c1 <= '9' && c2 >= '0' && c2 <= '9' && c3 >= '0' && c3 <= '9') {
        if ((o2 - o1 === 1 && o3 - o2 === 1) || (o1 - o2 === 1 && o2 - o3 === 1)) {
          seqDigitRuns++;
        }
      } else if (c1 >= 'a' && c1 <= 'z' && c2 >= 'a' && c2 <= 'z' && c3 >= 'a' && c3 <= 'z') {
        if ((o2 - o1 === 1 && o3 - o2 === 1) || (o1 - o2 === 1 && o2 - o3 === 1)) {
          seqAlphaRuns++;
        }
      }
    }
  }

  let keyboardHits = 0;
  for (const walk of KEYBOARD_WALKS) {
    if (lowerPw.includes(walk)) keyboardHits++;
  }

  const startsUpperEndsDigit =
    password[0] >= 'A' &&
    password[0] <= 'Z' &&
    password[n - 1] >= '0' &&
    password[n - 1] <= '9'
      ? 1
      : 0;

  let endsWithYear = 0;
  if (n >= 4) {
    const tail4 = password.slice(-4);
    if (/^\d{4}$/.test(tail4)) {
      const yr = Number.parseInt(tail4, 10);
      if (yr >= 1940 && yr <= 2035) endsWithYear = 1;
    }
  }

  const digitOnly = numDigits === n ? 1 : 0;
  const alphaOnly = numLower + numUpper === n ? 1 : 0;

  return [
    n,
    numLower,
    numUpper,
    numDigits,
    numSpecial,
    numLower / n,
    numUpper / n,
    numDigits / n,
    numSpecial / n,
    charClasses,
    uniqueChars,
    uniqueChars / n,
    shannonEntropyBits,
    maxRepeat,
    maxDigitRun,
    maxAlphaRun,
    seqDigitRuns,
    seqAlphaRuns,
    keyboardHits,
    startsUpperEndsDigit,
    endsWithYear,
    digitOnly,
    alphaOnly,
    leetCount,
    transitions,
  ];
}

export async function sha256HexUpper(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}
