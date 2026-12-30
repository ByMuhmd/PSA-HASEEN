/**
 * Client-side 20-feature extractor matching ml/src/feature_engineering/password_features.py
 * (v2.0 model) so raw plaintext passwords never need to leave the browser.
 */

const KEYBOARD_PATTERNS = [
  'qwerty', 'asdf', 'zxcv', 'qazwsx', '12345', '54321',
  '98765', '56789', 'poiuy', 'lkjh', 'mnbv',
] as const;

const COMMON_WORDS = [
  'password', 'welcome', 'admin', 'letmein', 'changeme',
  'iloveyou', 'football', 'login', 'qwerty',
] as const;

export const ML_FEATURE_NAMES = [
  'length',
  'lower',
  'upper',
  'digits',
  'other',
  'classes',
  'unique_ratio',
  'entropy_per_char',
  'repeat_run',
  'repeat_block',
  'sequence_triples',
  'keyboard_hits',
  'year_suffix',
  'upper_then_digits',
  'digit_run',
  'alpha_run',
  'transitions',
  'digit_fraction',
  'alpha_fraction',
  'common_word_flag',
] as const;

export function extractPasswordFeatures(password: string): number[] {
  const n = password.length;
  if (n === 0) return new Array(ML_FEATURE_NAMES.length).fill(0);

  const isLower = (c: string) => c >= 'a' && c <= 'z';
  const isUpper = (c: string) => c >= 'A' && c <= 'Z';
  const isDigit = (c: string) => c >= '0' && c <= '9';

  const classes: number[] = [];
  const counts = new Map<string, number>();
  let lower = 0;
  let upper = 0;
  let digit = 0;
  let other = 0;

  let digitRun = 0;
  let currDigitRun = 0;
  let alphaRun = 0;
  let currAlphaRun = 0;

  for (let i = 0; i < n; i++) {
    const ch = password[i];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
    if (isLower(ch)) {
      classes.push(0);
      lower++;
      currAlphaRun++;
      if (currAlphaRun > alphaRun) alphaRun = currAlphaRun;
      currDigitRun = 0;
    } else if (isUpper(ch)) {
      classes.push(1);
      upper++;
      currAlphaRun++;
      if (currAlphaRun > alphaRun) alphaRun = currAlphaRun;
      currDigitRun = 0;
    } else if (isDigit(ch)) {
      classes.push(2);
      digit++;
      currDigitRun++;
      if (currDigitRun > digitRun) digitRun = currDigitRun;
      currAlphaRun = 0;
    } else {
      classes.push(3);
      other++;
      currDigitRun = 0;
      currAlphaRun = 0;
    }
  }

  let entropy = 0;
  for (const v of counts.values()) {
    const p = v / n;
    entropy -= p * Math.log2(p);
  }

  let repeatRun = 1;
  let curRepeat = 1;
  for (let i = 1; i < n; i++) {
    if (password[i] === password[i - 1]) {
      curRepeat++;
      if (curRepeat > repeatRun) repeatRun = curRepeat;
    } else {
      curRepeat = 1;
    }
  }

  let repeatBlock = 0;
  for (const k of [2, 3, 4, 5, 6]) {
    if (n >= 2 * k) {
      let found = false;
      for (let i = 0; i <= n - 2 * k; i++) {
        if (password.slice(i, i + k) === password.slice(i + k, i + 2 * k)) {
          found = true;
          break;
        }
      }
      if (found) {
        repeatBlock = 1;
        break;
      }
    }
  }

  const q = password.toLowerCase();
  let seqTriples = 0;
  for (let i = 0; i <= q.length - 3; i++) {
    const a = q[i];
    const b = q[i + 1];
    const c = q[i + 2];
    if ((isLower(a) && isLower(b) && isLower(c)) || (isDigit(a) && isDigit(b) && isDigit(c))) {
      const d1 = b.charCodeAt(0) - a.charCodeAt(0);
      const d2 = c.charCodeAt(0) - b.charCodeAt(0);
      if (d1 === d2 && Math.abs(d1) === 1) {
        seqTriples++;
      }
    }
  }

  let keyboardHits = 0;
  for (const k of KEYBOARD_PATTERNS) {
    if (q.includes(k)) keyboardHits++;
  }

  let yearSuffix = 0;
  if (n >= 4) {
    const tail = password.slice(-4);
    if ([...tail].every(isDigit)) {
      const yr = Number(tail);
      if (yr >= 1950 && yr <= 2099) yearSuffix = 1;
    }
  }

  const upperThenDigits = isUpper(password[0]) && isDigit(password[n - 1]) ? 1 : 0;

  let transitions = 0;
  for (let i = 1; i < classes.length; i++) {
    if (classes[i] !== classes[i - 1]) transitions++;
  }

  const commonWordFlag = COMMON_WORDS.some((w) => q.includes(w)) ? 1 : 0;

  return [
    n,
    lower,
    upper,
    digit,
    other,
    new Set(classes).size,
    counts.size / n,
    entropy,
    repeatRun,
    repeatBlock,
    seqTriples,
    keyboardHits,
    yearSuffix,
    upperThenDigits,
    digitRun,
    alphaRun,
    transitions,
    digit / n,
    (lower + upper) / n,
    commonWordFlag,
  ];
}

export async function sha256HexUpper(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}
