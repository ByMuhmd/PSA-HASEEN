import { describe, expect, it, vi } from 'vitest';
import {
  checkPasswordBreach,
  findSuffixInRangeResponse,
  sha1HexUpper,
} from '../src/services/hibpService';

describe('hibpService (k-anonymity privacy & lookup)', () => {
  it('computes standard SHA-1 uppercase hex for "password"', async () => {
    // Known SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    const hash = await sha1HexUpper('password');
    expect(hash).toBe('5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');
  });

  it('sends ONLY the 5-character SHA-1 prefix and Add-Padding header (never plaintext or full hash)', async () => {
    const suffix = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => `${suffix}:3861493\r\n00000000000000000000000000000000000:0\r\n`,
    });

    const result = await checkPasswordBreach('password', mockFetch as unknown as typeof fetch);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(calledUrl.endsWith('/range/5BAA6')).toBe(true);
    expect(calledUrl).not.toContain(suffix);
    expect(calledInit?.headers).toEqual({ 'Add-Padding': 'true' });

    expect(result.status).toBe('found');
    expect(result.count).toBe(3861493);
  });

  it('ignores padded 0-count entries and reports not_found with caveat', async () => {
    const suffix = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => `${suffix}:0\r\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:12\r\n`,
    });

    const result = await checkPasswordBreach('password', mockFetch as unknown as typeof fetch);
    expect(result.status).toBe('not_found');
    expect(result.message).toMatch(/not proof/i);
  });

  it('reports unavailable on HTTP/network failure rather than not_found', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network down'));
    const result = await checkPasswordBreach('password', mockFetch as unknown as typeof fetch);
    expect(result.status).toBe('unavailable');
    expect(result.message).not.toMatch(/not found/i);
  });

  it('matches suffix locally in range response', () => {
    const body = 'ABCDE12345:10\nFFFFF00000:0\n';
    expect(findSuffixInRangeResponse('ABCDE12345', body)).toEqual({
      found: true,
      count: 10,
      bucketSize: 1,
    });
    expect(findSuffixInRangeResponse('FFFFF00000', body)).toEqual({
      found: false,
      count: 0,
      bucketSize: 1,
    });
  });
});
