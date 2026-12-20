export type CurrencyCode = 'USD' | 'INR';
export type AiProviderFamily = 'gemini' | 'claude' | 'gpt' | 'local' | 'other';

export interface ModelPricing {
  id: string;
  label: string;
  provider: AiProviderFamily;
  inputPerMillion: number; // USD per 1M input tokens
  outputPerMillion: number; // USD per 1M output tokens
  isFallback?: boolean;
  isCustom?: boolean;
}

export interface CustomModelRate {
  inputPerMillion: number;
  outputPerMillion: number;
}

export interface CostBreakdown {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputUsd: number;
  outputUsd: number;
  totalUsd: number;
  inputInr: number;
  outputInr: number;
  totalInr: number;
  pricing: ModelPricing;
}

export interface PeriodCostSummary {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputUsd: number;
  outputUsd: number;
  totalUsd: number;
  inputInr: number;
  outputInr: number;
  totalInr: number;
}

export interface ModelComparisonEntry {
  id: string;
  label: string;
  provider: AiProviderFamily;
  inputPerMillion: number;
  outputPerMillion: number;
  totalUsd: number;
  totalInr: number;
  vsCurrentPercent: number;
}

export const DEFAULT_USD_TO_INR_RATE = 86.5;

/**
 * Editable reference API list pricing (USD per 1M tokens) covering
 * Gemini, Claude (Anthropic), and ChatGPT / OpenAI models.
 */
export const DEFAULT_MODEL_PRICING: ModelPricing[] = [
  // Google Gemini
  { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini 4 Hydrogen (XHigh)', provider: 'gemini', inputPerMillion: 1.25, outputPerMillion: 10.0 },
  { id: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)', provider: 'gemini', inputPerMillion: 1.25, outputPerMillion: 10.0 },
  { id: 'gemini-4-hydrogen-medium', label: 'Gemini 4 Hydrogen (Medium)', provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50 },
  { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen (Low)', provider: 'gemini', inputPerMillion: 0.15, outputPerMillion: 0.60 },
  { id: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro', provider: 'gemini', inputPerMillion: 1.25, outputPerMillion: 10.0 },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50 },
  { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash', provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50 },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50 },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', provider: 'gemini', inputPerMillion: 1.25, outputPerMillion: 10.0 },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50 },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', provider: 'gemini', inputPerMillion: 0.10, outputPerMillion: 0.40 },

  // Anthropic Claude
  { id: 'claude-opus-4-6', label: 'Claude Opus 4.6 (Thinking)', provider: 'claude', inputPerMillion: 15.0, outputPerMillion: 75.0 },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 (Thinking)', provider: 'claude', inputPerMillion: 3.0, outputPerMillion: 15.0 },
  { id: 'claude-3-7-sonnet', label: 'Claude 3.7 Sonnet', provider: 'claude', inputPerMillion: 3.0, outputPerMillion: 15.0 },
  { id: 'claude-3-5-sonnet', label: 'Claude 3.5 Sonnet', provider: 'claude', inputPerMillion: 3.0, outputPerMillion: 15.0 },
  { id: 'claude-3-5-haiku', label: 'Claude 3.5 Haiku', provider: 'claude', inputPerMillion: 0.80, outputPerMillion: 4.0 },

  // OpenAI / ChatGPT
  { id: 'gpt-5', label: 'GPT-5', provider: 'gpt', inputPerMillion: 1.25, outputPerMillion: 10.0 },
  { id: 'gpt-4.1', label: 'GPT-4.1', provider: 'gpt', inputPerMillion: 2.0, outputPerMillion: 8.0 },
  { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', provider: 'gpt', inputPerMillion: 0.40, outputPerMillion: 1.60 },
  { id: 'gpt-4.1-nano', label: 'GPT-4.1 Nano', provider: 'gpt', inputPerMillion: 0.10, outputPerMillion: 0.40 },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'gpt', inputPerMillion: 2.50, outputPerMillion: 10.0 },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', provider: 'gpt', inputPerMillion: 0.15, outputPerMillion: 0.60 },
  { id: 'o3', label: 'OpenAI o3', provider: 'gpt', inputPerMillion: 2.0, outputPerMillion: 8.0 },
  { id: 'o3-mini', label: 'OpenAI o3-mini', provider: 'gpt', inputPerMillion: 1.10, outputPerMillion: 4.40 },
  { id: 'o4-mini', label: 'OpenAI o4-mini', provider: 'gpt', inputPerMillion: 1.10, outputPerMillion: 4.40 },
  { id: 'o1', label: 'OpenAI o1', provider: 'gpt', inputPerMillion: 15.0, outputPerMillion: 60.0 },
  { id: 'gpt-oss-120b', label: 'GPT-OSS 120B (Medium)', provider: 'gpt', inputPerMillion: 0.15, outputPerMillion: 0.60 }
];

const BENCHMARK_MODEL_IDS = [
  'gemini-4-hydrogen-high',
  'gemini-4-hydrogen-medium',
  'gemini-4-hydrogen-low',
  'claude-opus-4-6',
  'claude-sonnet-4-6',
  'claude-3-5-haiku',
  'gpt-5',
  'gpt-4.1',
  'gpt-4o',
  'gpt-4o-mini',
  'o3-mini'
];

export class CostCalculator {
  public static getPricingCatalog(customRates?: Record<string, CustomModelRate>): ModelPricing[] {
    return DEFAULT_MODEL_PRICING.map((entry) => {
      const override = this.findCustomRate(entry.id, entry.label, customRates);
      if (override) {
        return { ...entry, ...override, isCustom: true };
      }
      return { ...entry };
    });
  }

  public static getBenchmarkCatalog(customRates?: Record<string, CustomModelRate>): ModelPricing[] {
    const catalog = this.getPricingCatalog(customRates);
    return BENCHMARK_MODEL_IDS.map((id) => catalog.find((c) => c.id === id)).filter(
      (x): x is ModelPricing => !!x
    );
  }

  private static normalizeKey(raw: string): string {
    return raw
      .toLowerCase()
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9.-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private static findCustomRate(
    idOrName: string,
    label: string,
    customRates?: Record<string, CustomModelRate>
  ): CustomModelRate | undefined {
    if (!customRates) return undefined;
    const rawLower = idOrName.trim().toLowerCase();
    const labelLower = label.trim().toLowerCase();
    const normKey = this.normalizeKey(idOrName);

    for (const [key, rate] of Object.entries(customRates)) {
      if (!rate || typeof rate.inputPerMillion !== 'number' || typeof rate.outputPerMillion !== 'number') {
        continue;
      }
      const kLower = key.trim().toLowerCase();
      if (kLower === rawLower || kLower === labelLower || this.normalizeKey(key) === normKey) {
        return rate;
      }
    }
    return undefined;
  }

  public static inferProvider(model?: string): AiProviderFamily {
    const lower = (model || '').toLowerCase();
    if (!lower) return 'other';
    if (lower.includes('ollama') || lower.includes('local') || lower.includes('llama') || lower.includes('qwen')) {
      return 'local';
    }
    if (lower.includes('gemini')) return 'gemini';
    if (lower.includes('claude') || lower.includes('opus') || lower.includes('sonnet') || lower.includes('haiku')) {
      return 'claude';
    }
    if (lower.includes('gpt') || lower.includes('chatgpt') || lower.includes('openai') || /\bo[134](?:-mini)?\b/.test(lower)) {
      return 'gpt';
    }
    return 'other';
  }

  public static getPricingForModel(
    model?: string,
    customRates?: Record<string, CustomModelRate>
  ): ModelPricing {
    const raw = (model || '').trim();
    const lower = raw.toLowerCase();
    const norm = this.normalizeKey(raw);

    // 1. Check custom user overrides first
    const directCustom = this.findCustomRate(raw, raw, customRates);
    if (directCustom) {
      return {
        id: norm || 'custom',
        label: raw || 'Custom Model',
        provider: this.inferProvider(raw),
        inputPerMillion: Math.max(0, directCustom.inputPerMillion),
        outputPerMillion: Math.max(0, directCustom.outputPerMillion),
        isCustom: true
      };
    }

    // 2. Exact match by ID or normalized label
    for (const entry of DEFAULT_MODEL_PRICING) {
      if (
        norm === entry.id ||
        lower === entry.label.toLowerCase() ||
        norm === this.normalizeKey(entry.label)
      ) {
        return { ...entry };
      }
    }

    // 3. Longest prefix / substring match (handles versioned IDs like claude-sonnet-4-6-thinking or gpt-4o-2024-11-20)
    const sortedByLen = [...DEFAULT_MODEL_PRICING].sort((a, b) => b.id.length - a.id.length);
    for (const entry of sortedByLen) {
      if (norm.includes(entry.id)) {
        return { ...entry };
      }
    }

    // 4. Heuristic family & tier fallback
    const provider = this.inferProvider(raw);
    if (provider === 'local') {
      return { id: norm || 'local', label: raw || 'Local Model', provider: 'local', inputPerMillion: 0, outputPerMillion: 0 };
    }
    if (provider === 'claude') {
      if (lower.includes('opus')) return { id: 'claude-opus-fallback', label: raw, provider: 'claude', inputPerMillion: 15.0, outputPerMillion: 75.0, isFallback: true };
      if (lower.includes('haiku')) return { id: 'claude-haiku-fallback', label: raw, provider: 'claude', inputPerMillion: 0.80, outputPerMillion: 4.0, isFallback: true };
      return { id: 'claude-sonnet-fallback', label: raw, provider: 'claude', inputPerMillion: 3.0, outputPerMillion: 15.0, isFallback: true };
    }
    if (provider === 'gpt') {
      if (lower.includes('nano')) return { id: 'gpt-nano-fallback', label: raw, provider: 'gpt', inputPerMillion: 0.10, outputPerMillion: 0.40, isFallback: true };
      if (lower.includes('mini')) return { id: 'gpt-mini-fallback', label: raw, provider: 'gpt', inputPerMillion: 0.40, outputPerMillion: 1.60, isFallback: true };
      if (/\bo1\b/.test(lower)) return { id: 'o1-fallback', label: raw, provider: 'gpt', inputPerMillion: 15.0, outputPerMillion: 60.0, isFallback: true };
      return { id: 'gpt-fallback', label: raw, provider: 'gpt', inputPerMillion: 2.50, outputPerMillion: 10.0, isFallback: true };
    }
    if (provider === 'gemini') {
      if (lower.includes('lite')) return { id: 'gemini-lite-fallback', label: raw, provider: 'gemini', inputPerMillion: 0.10, outputPerMillion: 0.40, isFallback: true };
      if (lower.includes('pro') || lower.includes('high') || lower.includes('xhigh')) {
        return { id: 'gemini-pro-fallback', label: raw, provider: 'gemini', inputPerMillion: 1.25, outputPerMillion: 10.0, isFallback: true };
      }
      if (lower.includes('low')) return { id: 'gemini-low-fallback', label: raw, provider: 'gemini', inputPerMillion: 0.15, outputPerMillion: 0.60, isFallback: true };
      return { id: 'gemini-flash-fallback', label: raw, provider: 'gemini', inputPerMillion: 0.30, outputPerMillion: 2.50, isFallback: true };
    }

    return {
      id: 'default-fallback',
      label: raw || 'Unknown',
      provider: 'other',
      inputPerMillion: 1.0,
      outputPerMillion: 4.0,
      isFallback: true
    };
  }

  public static calculateCost(
    inputTokens: number,
    outputTokens: number,
    model?: string,
    options?: {
      exchangeRate?: number;
      customRates?: Record<string, CustomModelRate>;
    }
  ): CostBreakdown {
    const safeIn = Math.max(0, inputTokens || 0);
    const safeOut = Math.max(0, outputTokens || 0);
    const rate = options?.exchangeRate && options.exchangeRate > 0 ? options.exchangeRate : DEFAULT_USD_TO_INR_RATE;
    const pricing = this.getPricingForModel(model, options?.customRates);

    const inputUsd = (safeIn / 1_000_000) * pricing.inputPerMillion;
    const outputUsd = (safeOut / 1_000_000) * pricing.outputPerMillion;
    const totalUsd = inputUsd + outputUsd;

    return {
      inputTokens: safeIn,
      outputTokens: safeOut,
      totalTokens: safeIn + safeOut,
      inputUsd,
      outputUsd,
      totalUsd,
      inputInr: inputUsd * rate,
      outputInr: outputUsd * rate,
      totalInr: totalUsd * rate,
      pricing
    };
  }

  public static formatCurrency(amountUsd: number, currency: CurrencyCode = 'USD', exchangeRate: number = DEFAULT_USD_TO_INR_RATE): string {
    const safeUsd = Number.isFinite(amountUsd) ? Math.max(0, amountUsd) : 0;
    const rate = exchangeRate > 0 ? exchangeRate : DEFAULT_USD_TO_INR_RATE;
    const value = currency === 'INR' ? safeUsd * rate : safeUsd;
    const symbol = currency === 'INR' ? '₹' : '$';

    if (value === 0) return `${symbol}0.00`;
    if (value < 0.01) return `${symbol}${value.toFixed(4)}`;
    if (value < 1) return `${symbol}${value.toFixed(3)}`;
    return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  public static compareModels(
    inputTokens: number,
    outputTokens: number,
    baselineUsd: number,
    options?: {
      exchangeRate?: number;
      customRates?: Record<string, CustomModelRate>;
    }
  ): ModelComparisonEntry[] {
    const rate = options?.exchangeRate && options.exchangeRate > 0 ? options.exchangeRate : DEFAULT_USD_TO_INR_RATE;
    const benchmark = this.getBenchmarkCatalog(options?.customRates);

    return benchmark
      .map((entry) => {
        const totalUsd =
          (Math.max(0, inputTokens) / 1_000_000) * entry.inputPerMillion +
          (Math.max(0, outputTokens) / 1_000_000) * entry.outputPerMillion;
        const vsCurrentPercent =
          baselineUsd > 0 ? Math.round(((totalUsd - baselineUsd) / baselineUsd) * 100) : 0;

        return {
          id: entry.id,
          label: entry.label,
          provider: entry.provider,
          inputPerMillion: entry.inputPerMillion,
          outputPerMillion: entry.outputPerMillion,
          totalUsd,
          totalInr: totalUsd * rate,
          vsCurrentPercent
        };
      })
      .sort((a, b) => a.totalUsd - b.totalUsd);
  }
}
