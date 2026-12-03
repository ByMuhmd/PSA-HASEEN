import type { BreachCheckResult } from '../types/assessment';

const HIBP_RANGE_ENDPOINT = 'https://api.pwnedpasswords.com/range/';

/**
 * Computes uppercase hexadecimal SHA-1(UTF-8(password)) locally in browser memory.
 * SHA-1 is used strictly as the HIBP Pwned Passwords range lookup format, not for storage.
 */
export async function sha1HexUpper(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-1', bytes);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Parses HIBP range API response text (`SUFFIX:COUNT` per line) and compares
 * the remaining 35-character hash suffix locally.
 * Padded entries (count === 0) are ignored.
 */
export function findSuffixInRangeResponse(
  suffixUpper: string,
  responseText: string,
): { found: boolean; count: number } {
  const lines = responseText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const lineSuffix = trimmed.slice(0, colonIdx).toUpperCase();
    const count = Number.parseInt(trimmed.slice(colonIdx + 1), 10);
    if (lineSuffix === suffixUpper && Number.isFinite(count) && count > 0) {
      return { found: true, count };
    }
  }
  return { found: false, count: 0 };
}

/**
 * Performs a privacy-preserving k-anonymity breach check against Have I Been Pwned.
 * - Never sends plaintext or the full SHA-1 hash.
 * - Sends only the first 5 hex characters over HTTPS with Add-Padding: true.
 * - Never persists the prefix or password.
 * - Distinguishes offline and API failures from "not found in this dataset".
 */
export async function checkPasswordBreach(
  password: string,
  fetchFn: typeof fetch = fetch,
): Promise<BreachCheckResult> {
  if (!password) {
    return {
      status: 'not_checked',
      message: 'Enter a password before running a breach check.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      message:
        'You appear to be offline. Breach membership could not be checked; local strength analysis remains available.',
    };
  }

  try {
    const fullHash = await sha1HexUpper(password);
    const prefix = fullHash.slice(0, 5);
    const suffix = fullHash.slice(5);

    const response = await fetchFn(`${HIBP_RANGE_ENDPOINT}${prefix}`, {
      method: 'GET',
      headers: {
        'Add-Padding': 'true',
      },
    });

    if (!response.ok) {
      return {
        status: 'unavailable',
        message: `Breach service returned status ${response.status}. Could not check breach exposure right now.`,
      };
    }

    const body = await response.text();
    const match = findSuffixInRangeResponse(suffix, body);
    const checkedAt = new Date().toISOString();

    if (match.found) {
      return {
        status: 'found',
        count: match.count,
        checkedAt,
        message: `Found in known breach corpus (${match.count.toLocaleString()} occurrences). Do not use this password.`,
      };
    }

    return {
      status: 'not_found',
      count: 0,
      checkedAt,
      message:
        'Not found in this dataset. Note: absence from this corpus is not proof that a password has never been exposed.',
    };
  } catch {
    return {
      status: 'unavailable',
      message:
        'Could not reach the breach-lookup service. This is not a confirmation that the password is safe or unexposed.',
    };
  }
}
