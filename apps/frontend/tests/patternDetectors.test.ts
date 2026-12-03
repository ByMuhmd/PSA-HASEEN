import { describe, expect, it } from 'vitest';
import { runExplainablePatternDetectors } from '../src/services/patternDetectors';

describe('runExplainablePatternDetectors', () => {
  it('returns empty array for empty password', () => {
    expect(runExplainablePatternDetectors('')).toEqual([]);
  });

  it('detects keyboard walks forward and backward', () => {
    const forward = runExplainablePatternDetectors('myqwerty!pass');
    expect(forward.some((p) => p.type === 'keyboard_walk')).toBe(true);

    const reverse = runExplainablePatternDetectors('lkjhgf99');
    expect(reverse.some((p) => p.type === 'keyboard_walk')).toBe(true);
  });

  it('detects repeated characters and repeated blocks', () => {
    const charRepeat = runExplainablePatternDetectors('passaaaa1');
    expect(charRepeat.some((p) => p.type === 'repetition')).toBe(true);

    const blockRepeat = runExplainablePatternDetectors('abcabc99');
    expect(blockRepeat.some((p) => p.type === 'repetition')).toBe(true);
  });

  it('detects ascending and descending sequences', () => {
    const asc = runExplainablePatternDetectors('token1234xyz');
    expect(asc.some((p) => p.type === 'sequence')).toBe(true);

    const desc = runExplainablePatternDetectors('zyxw9876');
    expect(desc.some((p) => p.type === 'sequence')).toBe(true);
  });

  it('detects date-like suffixes and embedded years', () => {
    const yearSuffix = runExplainablePatternDetectors('Summer2026!');
    expect(yearSuffix.some((p) => p.type === 'date_suffix')).toBe(true);

    const dateSuffix = runExplainablePatternDetectors('BlueSky14051999');
    expect(dateSuffix.some((p) => p.type === 'date_suffix')).toBe(true);
  });

  it('detects predictable leetspeak substitutions on common words', () => {
    const leet = runExplainablePatternDetectors('P@ssw0rd');
    expect(leet.some((p) => p.type === 'leetspeak')).toBe(true);

    const summerLeet = runExplainablePatternDetectors('Summ3r!2026');
    expect(summerLeet.some((p) => p.type === 'leetspeak')).toBe(true);
  });

  it('does not flag a strong random passphrase with false pattern hits', () => {
    const strong = runExplainablePatternDetectors('canyon-velvet-orbit-lantern');
    expect(strong).toEqual([]);
  });
});
