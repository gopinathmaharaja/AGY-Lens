export type CurrencyCode = 'USD' | 'INR';

export function formatCost(amountUsd: number, currency: CurrencyCode, exchangeRate: number): string {
  const safeUsd = Number.isFinite(amountUsd) ? Math.max(0, amountUsd) : 0;
  const rate = exchangeRate > 0 ? exchangeRate : 86.5;
  const value = currency === 'INR' ? safeUsd * rate : safeUsd;
  const symbol = currency === 'INR' ? '₹' : '$';

  if (value === 0) return `${symbol}0.00`;
  if (value < 0.01) return `${symbol}${value.toFixed(4)}`;
  if (value < 1) return `${symbol}${value.toFixed(3)}`;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCompactTokens(tokens: number): string {
  if (!tokens || tokens <= 0) return '0';
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}k`;
  return tokens.toLocaleString();
}

export function getProviderMeta(provider?: string): { label: string; color: string; bg: string } {
  const p = (provider || '').toLowerCase();
  if (p === 'gemini') {
    return { label: 'Gemini', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' };
  }
  if (p === 'claude') {
    return { label: 'Claude', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' };
  }
  if (p === 'gpt') {
    return { label: 'ChatGPT / OpenAI', color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)' };
  }
  if (p === 'local') {
    return { label: 'Local / Free', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)' };
  }
  return { label: 'Other', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)' };
}
