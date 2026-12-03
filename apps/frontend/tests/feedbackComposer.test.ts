import { describe, expect, it } from 'vitest';
import {
  evaluatePassword,
  mergeWithoutDuplicatePenalties,
} from '../src/services/feedbackComposer';

describe('evaluatePassword & feedbackComposer', () => {
  it('returns empty status for empty string', () => {
    const res = evaluatePassword('');
    expect(res.status).toBe('empty');
    expect(res.reasons).toEqual([]);
  });

  it('does not classify Summer2026! as strong despite mixed character classes, and explains its patterns', () => {
    const res = evaluatePassword('Summer2026!');
    expect(res.category).not.toBe('strong');
    expect(res.patterns.some((p) => p.type === 'date_suffix')).toBe(true);
    expect(res.patterns.some((p) => p.type === 'dictionary')).toBe(true);
    expect(res.reasons.length).toBeGreaterThan(0);
    expect(res.reasons.length).toBeLessThanOrEqual(3);
  });

  it('classifies multi-word unrelated passphrase as strong', () => {
    const res = evaluatePassword('canyon-velvet-orbit-lantern');
    expect(res.category).toBe('strong');
    expect(res.guessesLog10).toBeGreaterThanOrEqual(10);
  });

  it('never suggests appending "!" or "123" or claiming guaranteed safety', () => {
    const samples = ['123456', 'password', 'Summer2026!', 'canyon-velvet-orbit-lantern'];
    for (const pw of samples) {
      const res = evaluatePassword(pw);
      const joined = [...res.reasons, ...res.suggestions].join(' ').toLowerCase();
      expect(joined).not.toContain('append "!"');
      expect(joined).not.toContain('add "123"');
      expect(joined).not.toContain('guaranteed safe');
    }
  });

  it('merges zxcvbn and detector patterns without duplicate types', () => {
    const merged = mergeWithoutDuplicatePenalties(
      [
        {
          id: 'z1',
          type: 'date_suffix',
          label: 'zxcvbn date',
          explanation: 'z',
          severity: 'medium',
        },
        {
          id: 'z2',
          type: 'dictionary',
          label: 'zxcvbn dict',
          explanation: 'd',
          severity: 'high',
        },
      ],
      [
        {
          id: 'd1',
          type: 'date_suffix',
          label: 'detector date',
          explanation: 'det',
          severity: 'high',
        },
      ],
    );

    const datePatterns = merged.filter((p) => p.type === 'date_suffix');
    expect(datePatterns).toHaveLength(1);
    expect(datePatterns[0].id).toBe('d1');
    expect(merged.some((p) => p.type === 'dictionary')).toBe(true);
  });

  it('overrides advice with "Do not use" warning when breach is found while keeping numeric estimate intact', () => {
    const withoutBreach = evaluatePassword('canyon-velvet-orbit-lantern');
    const withBreach = evaluatePassword('canyon-velvet-orbit-lantern', {
      status: 'found',
      count: 42,
      message: 'Found in breach corpus',
    });

    expect(withBreach.guessesLog10).toBe(withoutBreach.guessesLog10);
    expect(withBreach.category).toBe(withoutBreach.category);
    expect(withBreach.suggestions[0]).toMatch(/Do not use this password/i);
  });
});
