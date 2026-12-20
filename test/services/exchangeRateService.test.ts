import { describe, it, expect, vi } from 'vitest';
import { ExchangeRateService } from '../../src/services/exchangeRateService';

describe('ExchangeRateService', () => {
  it('returns live rounded INR rate from primary endpoint', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ rates: { INR: 87.3456 } })
    }) as unknown as typeof fetch;

    const result = await ExchangeRateService.fetchUsdToInr(86.5, { fetchImpl: mockFetch });
    expect(result.source).toBe('live');
    expect(result.rate).toBe(87.35);
    expect(result.provider).toBe('open.er-api.com');
  });

  it('falls back to secondary endpoint when primary fails', async () => {
    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ rates: { INR: 86.92 } })
      }) as unknown as typeof fetch;

    const result = await ExchangeRateService.fetchUsdToInr(85.0, { fetchImpl: mockFetch });
    expect(result.source).toBe('live');
    expect(result.rate).toBe(86.92);
    expect(result.provider).toBe('frankfurter.app');
  });

  it('gracefully falls back to saved rate when all endpoints fail or return invalid values', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ rates: { INR: -5 } })
    }) as unknown as typeof fetch;

    const result = await ExchangeRateService.fetchUsdToInr(86.5, { fetchImpl: mockFetch });
    expect(result.source).toBe('fallback');
    expect(result.rate).toBe(86.5);
    expect(result.error).toBeDefined();
  });
});
