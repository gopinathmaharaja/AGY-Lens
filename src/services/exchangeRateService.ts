import { DEFAULT_USD_TO_INR_RATE } from './costCalculator';

export interface ExchangeRateResult {
  rate: number;
  source: 'live' | 'fallback';
  provider?: string;
  updatedAt: string;
  error?: string;
}

interface RateEndpoint {
  name: string;
  url: string;
  extract: (json: any) => number | undefined;
}

const ENDPOINTS: RateEndpoint[] = [
  {
    name: 'open.er-api.com',
    url: 'https://open.er-api.com/v6/latest/USD',
    extract: (json) => (typeof json?.rates?.INR === 'number' ? json.rates.INR : undefined)
  },
  {
    name: 'frankfurter.app',
    url: 'https://api.frankfurter.app/latest?from=USD&to=INR',
    extract: (json) => (typeof json?.rates?.INR === 'number' ? json.rates.INR : undefined)
  }
];

export class ExchangeRateService {
  /**
   * Fetches the latest USD->INR exchange rate using Node's built-in fetch with timeout.
   * Gracefully falls back to the caller's saved rate when offline or unreachable.
   */
  public static async fetchUsdToInr(
    fallbackRate: number = DEFAULT_USD_TO_INR_RATE,
    options?: {
      timeoutMs?: number;
      fetchImpl?: typeof fetch;
    }
  ): Promise<ExchangeRateResult> {
    const safeFallback = Number.isFinite(fallbackRate) && fallbackRate > 0 ? fallbackRate : DEFAULT_USD_TO_INR_RATE;
    const timeoutMs = options?.timeoutMs ?? 4500;
    const fetchFn = options?.fetchImpl ?? globalThis.fetch;

    if (typeof fetchFn !== 'function') {
      return {
        rate: safeFallback,
        source: 'fallback',
        updatedAt: new Date().toISOString(),
        error: 'Fetch API unavailable in runtime'
      };
    }

    let lastError = 'Unable to reach exchange rate service';

    for (const endpoint of ENDPOINTS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchFn(endpoint.url, { signal: controller.signal });
        if (!res.ok) {
          lastError = `${endpoint.name} returned HTTP ${res.status}`;
          continue;
        }
        const data = await res.json();
        const rawRate = endpoint.extract(data);
        if (typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 40 && rawRate < 250) {
          const rounded = Math.round(rawRate * 100) / 100;
          return {
            rate: rounded,
            source: 'live',
            provider: endpoint.name,
            updatedAt: new Date().toISOString()
          };
        }
        lastError = `${endpoint.name} returned invalid INR rate`;
      } catch (err: any) {
        lastError = err?.name === 'AbortError' ? `${endpoint.name} timed out` : err?.message || lastError;
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      rate: safeFallback,
      source: 'fallback',
      updatedAt: new Date().toISOString(),
      error: lastError
    };
  }
}
