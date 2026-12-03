import type { MlPredictionResult } from '../types/assessment';

export const ML_API_BASE =
  import.meta.env.VITE_ML_API_URL?.replace(/^\uFEFF/, '').trim().replace(/\/+$/, '') ||
  'http://127.0.0.1:8000/api/v1';

export async function predictWithMlModel(
  password: string,
  signal?: AbortSignal,
): Promise<MlPredictionResult | null> {
  if (!password) return null;

  try {
    const response = await fetch(`${ML_API_BASE}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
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
