import { describe, it, expect } from 'vitest';
import { CostCalculator } from '../../src/services/costCalculator';

describe('CostCalculator', () => {
  it('calculates exact input/output USD and INR cost for Gemini, Claude, and ChatGPT models', () => {
    // Gemini 4 Hydrogen (High): $1.25 / 1M input, $10.00 / 1M output
    const gemini = CostCalculator.calculateCost(1_000_000, 500_000, 'Gemini 4 Hydrogen (High)', {
      exchangeRate: 86.0
    });
    expect(gemini.pricing.provider).toBe('gemini');
    expect(gemini.inputUsd).toBeCloseTo(1.25, 6);
    expect(gemini.outputUsd).toBeCloseTo(5.0, 6);
    expect(gemini.totalUsd).toBeCloseTo(6.25, 6);
    expect(gemini.totalInr).toBeCloseTo(6.25 * 86.0, 4);

    // Claude Sonnet 4.6 (Thinking): $3.00 / 1M input, $15.00 / 1M output
    const claude = CostCalculator.calculateCost(100_000, 200_000, 'claude-sonnet-4-6', {
      exchangeRate: 86.0
    });
    expect(claude.pricing.provider).toBe('claude');
    expect(claude.inputUsd).toBeCloseTo(0.30, 6);
    expect(claude.outputUsd).toBeCloseTo(3.0, 6);
    expect(claude.totalUsd).toBeCloseTo(3.30, 6);
    expect(claude.totalInr).toBeCloseTo(3.30 * 86.0, 4);

    // GPT-4o: $2.50 / 1M input, $10.00 / 1M output
    const gpt = CostCalculator.calculateCost(200_000, 100_000, 'gpt-4o-2024-11-20', {
      exchangeRate: 86.0
    });
    expect(gpt.pricing.provider).toBe('gpt');
    expect(gpt.inputUsd).toBeCloseTo(0.50, 6);
    expect(gpt.outputUsd).toBeCloseTo(1.0, 6);
    expect(gpt.totalUsd).toBeCloseTo(1.50, 6);
    expect(gpt.totalInr).toBeCloseTo(1.50 * 86.0, 4);
  });

  it('supports custom rate overrides and local zero-cost models', () => {
    const custom = CostCalculator.calculateCost(1_000_000, 1_000_000, 'gpt-4o', {
      exchangeRate: 85,
      customRates: {
        'gpt-4o': { inputPerMillion: 5, outputPerMillion: 20 }
      }
    });
    expect(custom.pricing.isCustom).toBe(true);
    expect(custom.totalUsd).toBeCloseTo(25, 6);
    expect(custom.totalInr).toBeCloseTo(25 * 85, 4);

    const local = CostCalculator.calculateCost(500_000, 500_000, 'ollama/llama3.2');
    expect(local.pricing.provider).toBe('local');
    expect(local.totalUsd).toBe(0);
    expect(local.totalInr).toBe(0);
  });

  it('formats USD and INR currency amounts with adaptive precision', () => {
    expect(CostCalculator.formatCurrency(0, 'USD', 86)).toBe('$0.00');
    expect(CostCalculator.formatCurrency(0.00234, 'USD', 86)).toBe('$0.0023');
    expect(CostCalculator.formatCurrency(0.256, 'USD', 86)).toBe('$0.256');
    expect(CostCalculator.formatCurrency(12.5, 'USD', 86)).toBe('$12.50');
    expect(CostCalculator.formatCurrency(1, 'INR', 86.5)).toBe('₹86.50');
    expect(CostCalculator.formatCurrency(0.0001, 'INR', 86.5)).toBe('₹0.0086');
    expect(CostCalculator.formatCurrency(0.00011, 'INR', 86.5)).toBe('₹0.0095');
  });

  it('compares token cost across Gemini, Claude, and ChatGPT benchmark models', () => {
    const comparisons = CostCalculator.compareModels(100_000, 100_000, 1.0, { exchangeRate: 86 });
    expect(comparisons.length).toBeGreaterThanOrEqual(8);
    expect(comparisons.some((c) => c.provider === 'gemini')).toBe(true);
    expect(comparisons.some((c) => c.provider === 'claude')).toBe(true);
    expect(comparisons.some((c) => c.provider === 'gpt')).toBe(true);
    // Sorted ascending by cost
    for (let i = 1; i < comparisons.length; i++) {
      expect(comparisons[i].totalUsd).toBeGreaterThanOrEqual(comparisons[i - 1].totalUsd);
    }
  });
});
