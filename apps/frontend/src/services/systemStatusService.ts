import { ML_API_BASE } from './mlApiService';

export type ComponentHealth = 'connected' | 'offline' | 'unavailable' | 'checking';

export interface ComponentStatus {
  id: 'local_engine' | 'pwa_cache' | 'ml_api' | 'hibp_api';
  name: string;
  status: ComponentHealth;
  detail: string;
}

export interface SystemStatusReport {
  overall: 'all_connected' | 'partial' | 'offline';
  checkedAt: string;
  components: ComponentStatus[];
}

export async function checkSystemStatus(): Promise<SystemStatusReport> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  // 1. Local Analysis Engine (always ready, even offline)
  const localEngine: ComponentStatus = {
    id: 'local_engine',
    name: 'Local Analysis Engine (zxcvbn + Patterns)',
    status: 'connected',
    detail: 'Ready in browser (works 100% offline)',
  };

  // 2. PWA Service Worker Cache
  let pwaCache: ComponentStatus = {
    id: 'pwa_cache',
    name: 'PWA Offline Cache (Service Worker)',
    status: 'unavailable',
    detail: 'Not registered in this environment',
  };
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && (reg.active || reg.installing || reg.waiting)) {
        pwaCache = {
          id: 'pwa_cache',
          name: 'PWA Offline Cache (Service Worker)',
          status: 'connected',
          detail: reg.active ? 'Active — app shell cached for offline use' : 'Installing offline cache…',
        };
      }
    } catch {
      // Keep default unavailable
    }
  }

  // 3. ML Backend API (/health)
  let mlApi: ComponentStatus;
  if (!isOnline) {
    mlApi = {
      id: 'ml_api',
      name: 'ML Backend API (HistGradientBoosting)',
      status: 'offline',
      detail: 'Browser is offline — using local zxcvbn fallback',
    };
  } else {
    const t0 = performance.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${ML_API_BASE}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timer);
      const ms = Math.round(performance.now() - t0);
      if (res.ok) {
        const data = (await res.json()) as { model_loaded?: boolean };
        mlApi = {
          id: 'ml_api',
          name: 'ML Backend API (HistGradientBoosting)',
          status: data.model_loaded ? 'connected' : 'unavailable',
          detail: data.model_loaded
            ? `Connected (${ms} ms) — RockYou model loaded`
            : 'API reachable, model not loaded',
        };
      } else {
        mlApi = {
          id: 'ml_api',
          name: 'ML Backend API (HistGradientBoosting)',
          status: 'unavailable',
          detail: `HTTP ${res.status} — using local zxcvbn fallback`,
        };
      }
    } catch {
      mlApi = {
        id: 'ml_api',
        name: 'ML Backend API (HistGradientBoosting)',
        status: 'unavailable',
        detail: 'Unreachable — using local zxcvbn fallback',
      };
    }
  }

  // 4. HIBP v3 Breach Lookup (no password data sent)
  let hibpApi: ComponentStatus;
  if (!isOnline) {
    hibpApi = {
      id: 'hibp_api',
      name: 'HIBP v3 Breach API (k-Anonymity)',
      status: 'offline',
      detail: 'Browser is offline — breach lookup unavailable',
    };
  } else {
    const t0 = performance.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch('https://api.pwnedpasswords.com/range/00000', {
        method: 'GET',
        headers: { 'Add-Padding': 'true' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      const ms = Math.round(performance.now() - t0);
      hibpApi = res.ok
        ? {
            id: 'hibp_api',
            name: 'HIBP v3 Breach API (k-Anonymity)',
            status: 'connected',
            detail: `Connected (${ms} ms)`,
          }
        : {
            id: 'hibp_api',
            name: 'HIBP v3 Breach API (k-Anonymity)',
            status: 'unavailable',
            detail: `HTTP ${res.status}`,
          };
    } catch {
      hibpApi = {
        id: 'hibp_api',
        name: 'HIBP v3 Breach API (k-Anonymity)',
        status: 'unavailable',
        detail: 'Unreachable right now',
      };
    }
  }

  const components = [localEngine, pwaCache, mlApi, hibpApi];
  const overall = !isOnline
    ? 'offline'
    : mlApi.status === 'connected' && hibpApi.status === 'connected'
      ? 'all_connected'
      : 'partial';

  return {
    overall,
    checkedAt: new Date().toLocaleTimeString(),
    components,
  };
}
