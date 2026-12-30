import type { MlPredictionResult } from '../types/assessment';
import { extractPasswordFeatures } from './featureExtractor';
import { sha1HexUpper } from './hibpService';

const rawEnvMlUrl = import.meta.env.VITE_ML_API_URL?.replace(/^\uFEFF/, '').trim().replace(/\/+$/, '');

export const ML_API_BASE =
  import.meta.env.PROD && (!rawEnvMlUrl || rawEnvMlUrl.includes('.hf.space'))
    ? '/api/v1'
    : rawEnvMlUrl || 'http://127.0.0.1:8000/api/v1';

/**
 * Sends ONLY the 25 extracted numeric features + SHA-1 hash to the ML backend
 * (/predict-hashed) so the raw plaintext password never leaves the browser.
 */
export async function predictWithMlModel(
  password: string,
  signal?: AbortSignal,
): Promise<MlPredictionResult | null> {
  if (!password) return null;

  try {
    const features = extractPasswordFeatures(password);
    const sha1_hash = await sha1HexUpper(password);

    const response = await fetch(`${ML_API_BASE}/predict-hashed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features, sha1_hash }),
      signal,
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as MlPredictionResult;
  } catch {
    return null;
  }
}
