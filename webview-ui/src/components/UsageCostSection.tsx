import { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  BarChart3,
  Calculator,
  Calendar,
  Coins,
  Download,
  FileBarChart2,
  Layers,
  ShieldAlert,
  Target,
  TrendingUp
} from 'lucide-react';
import {
  CHART_AXIS_STROKE,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_STYLE,
  KpiCard,
  ProviderBadge,
  ScorePill,
  SectionHeader,
  SourceBadge
} from './ui';
import { CurrencyCode, formatCompactTokens, formatCost, getProviderMeta } from '../utils/cost';

interface UsageCostSectionProps {
  daily: any[];
  usageBySource: any[];
  tokensByCategory: any[];
  providerUsage: any[];
  pricingCatalog: any[];
  costSummaries: any;
  currency: CurrencyCode;
  exchangeRate: number;
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  onSetCurrency: (currency: CurrencyCode) => void;
  onSetExchangeRate: (rate: number) => void;
  onSetBudgets: (dailyUsd: number, monthlyUsd: number) => void;
  onExportData: () => void;
}

export function UsageCostSection({
  daily,
  usageBySource,
  tokensByCategory,
  providerUsage,
  pricingCatalog,
  costSummaries,
  currency,
  exchangeRate,
  dailyBudgetUsd,
  monthlyBudgetUsd,
  onSetCurrency,
  onSetExchangeRate,
  onSetBudgets,
  onExportData
}: UsageCostSectionProps) {
  const secondaryCurrency: CurrencyCode = currency === 'USD' ? 'INR' : 'USD';
  const rate = exchangeRate > 0 ? exchangeRate : 86.5;

  const emptyPeriod = {
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    inputUsd: 0,
    outputUsd: 0,
    totalUsd: 0,
    inputInr: 0,
    outputInr: 0,
    totalInr: 0
  };

  const today = costSummaries?.today || emptyPeriod;
  const week = costSummaries?.week || emptyPeriod;
  const month = costSummaries?.month || emptyPeriod;
  const allTime = costSummaries?.allTime || emptyPeriod;

  const [rateDraft, setRateDraft] = useState(String(rate));
  const [dailyBudgetDraft, setDailyBudgetDraft] = useState(String(dailyBudgetUsd || 0));
  const [monthlyBudgetDraft, setMonthlyBudgetDraft] = useState(String(monthlyBudgetUsd || 0));
  const [savedNotice, setSavedNotice] = useState(false);

  // Interactive "What-If" estimator state
  const [calcInputTokens, setCalcInputTokens] = useState<number>(Math.max(10000, allTime.inputTokens || 100000));
  const [calcOutputTokens, setCalcOutputTokens] = useState<number>(Math.max(5000, allTime.outputTokens || 50000));
  const [calcInitialized, setCalcInitialized] = useState(false);

  useEffect(() => {
    setRateDraft(String(rate));
  }, [rate]);

  useEffect(() => {
    setDailyBudgetDraft(String(dailyBudgetUsd || 0));
    setMonthlyBudgetDraft(String(monthlyBudgetUsd || 0));
  }, [dailyBudgetUsd, monthlyBudgetUsd]);

  useEffect(() => {
    if (!calcInitialized && (allTime.inputTokens > 0 || allTime.outputTokens > 0)) {
      setCalcInputTokens(allTime.inputTokens);
      setCalcOutputTokens(allTime.outputTokens);
      setCalcInitialized(true);
    }
  }, [allTime.inputTokens, allTime.outputTokens, calcInitialized]);

  const handleSaveCostConfig = () => {
    const parsedRate = Number(rateDraft);
    const parsedDaily = Number(dailyBudgetDraft);
    const parsedMonthly = Number(monthlyBudgetDraft);
    if (Number.isFinite(parsedRate) && parsedRate > 0) {
      onSetExchangeRate(parsedRate);
    }
    if (Number.isFinite(parsedDaily) && parsedDaily >= 0 && Number.isFinite(parsedMonthly) && parsedMonthly >= 0) {
      onSetBudgets(parsedDaily, parsedMonthly);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const applyPreset = (p: any) => {
    setCalcInputTokens(p.inputTokens || 0);
    setCalcOutputTokens(p.outputTokens || 0);
  };

  const chartDailyCost = daily.map((d: any) => {
    const factor = currency === 'INR' ? rate : 1;
    return {
      date: d.date,
      inputCost: Number(((d.inputUsd || 0) * factor).toFixed(4)),
      outputCost: Number(((d.outputUsd || 0) * factor).toFixed(4)),
      totalCost: Number(((d.totalUsd || 0) * factor).toFixed(4))
    };
  });

  const comparisonRows = (pricingCatalog || [])
    .map((m: any) => {
      const totalUsd =
        (Math.max(0, calcInputTokens) / 1_000_000) * (m.inputPerMillion || 0) +
        (Math.max(0, calcOutputTokens) / 1_000_000) * (m.outputPerMillion || 0);
      return { ...m, estUsd: totalUsd };
    })
    .sort((a: any, b: any) => a.estUsd - b.estUsd);

  const cheapestUsd = comparisonRows.length > 0 ? comparisonRows[0].estUsd : 0;

  const dailyPct = dailyBudgetUsd > 0 ? Math.min(100, Math.round((today.totalUsd / dailyBudgetUsd) * 100)) : 0;
  const monthlyPct = monthlyBudgetUsd > 0 ? Math.min(100, Math.round((month.totalUsd / monthlyBudgetUsd) * 100)) : 0;

  const renderPeriodSub = (p: any) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span className="tabular-nums" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
        {formatCompactTokens(p.totalTokens)} tk • {p.requests} {p.requests === 1 ? 'prompt' : 'prompts'}
      </span>
      <span className="tabular-nums" style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
        In: {formatCompactTokens(p.inputTokens)} ({formatCost(p.inputUsd, currency, rate)}) • Out: {formatCompactTokens(p.outputTokens)} ({formatCost(p.outputUsd, currency, rate)})
      </span>
      <span className="tabular-nums" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
        ≈ {formatCost(p.totalUsd, secondaryCurrency, rate)} ({secondaryCurrency})
      </span>
    </div>
  );

  return (
    <div>
      {/* Period Cost KPI Strip: Today, Last 7 Days, Last 30 Days (Month), Total (All-Time) */}
      <div className="agy-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
        <KpiCard
          label="Today"
          value={formatCost(today.totalUsd, currency, rate)}
          sublabel={renderPeriodSub(today)}
          accentColor="#38bdf8"
          icon={<Coins size={15} />}
        />
        <KpiCard
          label="Last 7 Days"
          value={formatCost(week.totalUsd, currency, rate)}
          sublabel={renderPeriodSub(week)}
          accentColor="#34d399"
          icon={<Calendar size={15} />}
        />
        <KpiCard
          label="This Month (30 Days)"
          value={formatCost(month.totalUsd, currency, rate)}
          sublabel={renderPeriodSub(month)}
          accentColor="#a78bfa"
          icon={<BarChart3 size={15} />}
        />
        <KpiCard
          label="Total Use (All-Time)"
          value={formatCost(allTime.totalUsd, currency, rate)}
          sublabel={renderPeriodSub(allTime)}
          accentColor="#fbbf24"
          icon={<TrendingUp size={15} />}
        />
      </div>

      {/* Cost Configuration & Budget Guardrails */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader
          title="Cost Settings & Budget Guardrails"
          subtitle="Estimated from editable API list prices (USD per 1M input/output tokens) • Convert live between USD & INR"
          icon={<ShieldAlert size={15} />}
          right={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: 'var(--bg-canvas)', borderRadius: 8, border: '1px solid var(--border-subtle)', padding: 2 }}>
                <button
                  onClick={() => onSetCurrency('USD')}
                  className="agy-btn"
                  style={{
                    border: 'none',
                    padding: '4px 10px',
                    fontSize: 11.5,
                    background: currency === 'USD' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                    color: currency === 'USD' ? 'var(--accent-cyan)' : 'var(--text-secondary)'
                  }}
                >
                  USD ($)
                </button>
                <button
                  onClick={() => onSetCurrency('INR')}
                  className="agy-btn"
                  style={{
                    border: 'none',
                    padding: '4px 10px',
                    fontSize: 11.5,
                    background: currency === 'INR' ? 'rgba(52, 211, 153, 0.2)' : 'transparent',
                    color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--text-secondary)'
                  }}
                >
                  INR (₹)
                </button>
              </div>
              <button onClick={onExportData} className="agy-btn" style={{ padding: '5px 11px', fontSize: 11.5 }}>
                <Download size={12} />
                Export Report
              </button>
            </div>
          }
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>1 USD = INR (₹)</label>
            <input
              type="number"
              step="0.1"
              min="1"
              className="agy-input"
              style={{ width: '100%' }}
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Daily Budget (USD, 0 = off)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              className="agy-input"
              style={{ width: '100%' }}
              value={dailyBudgetDraft}
              onChange={(e) => setDailyBudgetDraft(e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Monthly Budget (USD, 0 = off)</label>
            <input
              type="number"
              step="1"
              min="0"
              className="agy-input"
              style={{ width: '100%' }}
              value={monthlyBudgetDraft}
              onChange={(e) => setMonthlyBudgetDraft(e.target.value)}
            />
          </div>
          <button onClick={handleSaveCostConfig} className="agy-btn agy-btn-primary" style={{ justifyContent: 'center', height: 34 }}>
            {savedNotice ? 'Saved!' : 'Save Rates & Budgets'}
          </button>
        </div>

        {(dailyBudgetUsd > 0 || monthlyBudgetUsd > 0) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginTop: 16 }}>
            {dailyBudgetUsd > 0 && (
              <div className="agy-card-nested">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Daily Budget Usage</span>
                  <span className="tabular-nums" style={{ fontWeight: 600, color: dailyPct >= 100 ? 'var(--accent-rose)' : dailyPct >= 80 ? 'var(--accent-amber)' : 'var(--accent-emerald)' }}>
                    {formatCost(today.totalUsd, currency, rate)} / {formatCost(dailyBudgetUsd, currency, rate)} ({dailyPct}%)
                  </span>
                </div>
                <div className="agy-progress-track">
                  <div
                    className="agy-progress-fill"
                    style={{
                      width: `${dailyPct}%`,
                      background: dailyPct >= 100 ? '#fb7185' : dailyPct >= 80 ? '#fbbf24' : '#34d399'
                    }}
                  />
                </div>
              </div>
            )}
            {monthlyBudgetUsd > 0 && (
              <div className="agy-card-nested">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Monthly (30d) Budget Usage</span>
                  <span className="tabular-nums" style={{ fontWeight: 600, color: monthlyPct >= 100 ? 'var(--accent-rose)' : monthlyPct >= 80 ? 'var(--accent-amber)' : 'var(--accent-emerald)' }}>
                    {formatCost(month.totalUsd, currency, rate)} / {formatCost(monthlyBudgetUsd, currency, rate)} ({monthlyPct}%)
                  </span>
                </div>
                <div className="agy-progress-track">
                  <div
                    className="agy-progress-fill"
                    style={{
                      width: `${monthlyPct}%`,
                      background: monthlyPct >= 100 ? '#fb7185' : monthlyPct >= 80 ? '#fbbf24' : '#a78bfa'
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Daily Estimated Cost Chart */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader
          title={`Daily Estimated Cost (${currency})`}
          subtitle={`Input vs output token cost breakdown • 1 USD = ₹${rate}`}
          icon={<Coins size={15} />}
        />
        <div style={{ height: 240, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartDailyCost}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
              <XAxis dataKey="date" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
              <YAxis stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(val: any) => `${currency === 'INR' ? '₹' : '$'}${Number(val).toFixed(4)}`}
              />
              <Legend />
              <Bar dataKey="inputCost" stackId="c" fill="#38bdf8" name={`Input Cost (${currency})`} />
              <Bar dataKey="outputCost" stackId="c" fill="#a78bfa" name={`Output Cost (${currency})`} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Daily Token Volume & Avg Cost/Prompt */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader
          title="Daily Token Volume & Avg Tokens Per Prompt"
          subtitle="Cyan: Total Tokens (Left) • Amber: Avg Tokens/Prompt (Right)"
          icon={<TrendingUp size={15} />}
        />
        <div style={{ height: 250, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={daily.length > 0 ? daily : [{ date: 'Today', totalTokens: 0, avgTokensPerRequest: 0 }]}>
              <defs>
                <linearGradient id="usageTotalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
              <XAxis dataKey="date" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" stroke="#38bdf8" fontSize={11} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" stroke="#fbbf24" fontSize={11} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend />
              <Area yAxisId="left" type="monotone" dataKey="totalTokens" stroke="#38bdf8" strokeWidth={2} fill="url(#usageTotalGrad)" name="Total Tokens" />
              <Line yAxisId="right" type="monotone" dataKey="avgTokensPerRequest" stroke="#fbbf24" strokeWidth={2.2} dot={false} name="Avg Tokens/Prompt" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Input vs Output Token Distribution */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader title="Input vs Output Token Distribution (Daily)" icon={<BarChart3 size={15} />} />
        <div style={{ height: 240, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
              <XAxis dataKey="date" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
              <YAxis stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend />
              <Bar dataKey="inputTokens" fill="#38bdf8" name="Input Tokens" stackId="a" />
              <Bar dataKey="outputTokens" fill="#34d399" name="Output Tokens" stackId="a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* AI Provider Breakdown (Gemini / Claude / ChatGPT) */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader
          title="Cost & Token Usage by AI Provider"
          subtitle="Aggregated across Gemini, Claude (Anthropic), ChatGPT / OpenAI, and local models"
          icon={<Layers size={15} />}
        />
        {providerUsage.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No provider usage recorded yet.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {providerUsage.map((p: any) => {
              const meta = getProviderMeta(p.provider);
              return (
                <div key={p.provider} className="agy-card-nested" style={{ borderColor: `${meta.color}38` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <ProviderBadge provider={p.provider} />
                    <span className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{p.percentage}% share</span>
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: meta.color }}>
                    {formatCost(p.totalUsd || 0, currency, rate)}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
                    ≈ {formatCost(p.totalUsd || 0, secondaryCurrency, rate)} ({secondaryCurrency})
                  </div>
                  <div className="agy-progress-track" style={{ height: 5, marginBottom: 8 }}>
                    <div className="agy-progress-fill" style={{ width: `${p.percentage}%`, background: meta.color }} />
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    {p.promptCount} prompts • {formatCompactTokens(p.inputTokens)} in / {formatCompactTokens(p.outputTokens)} out
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Multi-AI "What-If" Cost Estimator (Gemini vs Claude vs ChatGPT) */}
      <div className="agy-card" style={{ marginBottom: 20 }}>
        <SectionHeader
          title="Multi-AI Cost Estimator (Gemini vs Claude vs ChatGPT)"
          subtitle="Compare what any token volume costs across major AI providers in USD & INR"
          icon={<Calculator size={15} />}
          right={
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button onClick={() => applyPreset(today)} className="agy-btn" style={{ padding: '4px 9px', fontSize: 11 }}>Use Today</button>
              <button onClick={() => applyPreset(week)} className="agy-btn" style={{ padding: '4px 9px', fontSize: 11 }}>Use 7d</button>
              <button onClick={() => applyPreset(month)} className="agy-btn" style={{ padding: '4px 9px', fontSize: 11 }}>Use 30d</button>
              <button onClick={() => applyPreset(allTime)} className="agy-btn" style={{ padding: '4px 9px', fontSize: 11 }}>Use All-Time</button>
            </div>
          }
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Input Tokens</label>
            <input
              type="number"
              min="0"
              step="1000"
              className="agy-input tabular-nums"
              style={{ width: '100%' }}
              value={calcInputTokens}
              onChange={(e) => setCalcInputTokens(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Output Tokens</label>
            <input
              type="number"
              min="0"
              step="1000"
              className="agy-input tabular-nums"
              style={{ width: '100%' }}
              value={calcOutputTokens}
              onChange={(e) => setCalcOutputTokens(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="agy-card-nested" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '8px 12px' }}>
            <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Total Simulated Tokens</span>
            <strong className="tabular-nums" style={{ fontSize: 16, color: 'var(--accent-cyan)' }}>
              {(calcInputTokens + calcOutputTokens).toLocaleString()}
            </strong>
          </div>
        </div>

        <div className="agy-table-wrap">
          <table className="agy-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Model</th>
                <th>Input $/1M</th>
                <th>Output $/1M</th>
                <th>Est. Cost (USD)</th>
                <th>Est. Cost (INR)</th>
                <th>Comparison</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row: any, idx: number) => {
                const multiplier = cheapestUsd > 0 ? row.estUsd / cheapestUsd : 1;
                return (
                  <tr key={row.id}>
                    <td><ProviderBadge provider={row.provider} /></td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {row.label}
                      {row.isCustom && (
                        <span className="agy-badge" style={{ marginLeft: 6, background: 'rgba(167, 139, 250, 0.16)', color: 'var(--accent-violet)' }}>
                          Custom
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>${row.inputPerMillion.toFixed(2)}</td>
                    <td className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>${row.outputPerMillion.toFixed(2)}</td>
                    <td className="tabular-nums" style={{ fontWeight: 700, color: currency === 'USD' ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                      {formatCost(row.estUsd, 'USD', rate)}
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700, color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--text-primary)' }}>
                      {formatCost(row.estUsd, 'INR', rate)}
                    </td>
                    <td>
                      {idx === 0 ? (
                        <span className="agy-badge" style={{ background: 'rgba(52, 211, 153, 0.15)', color: 'var(--accent-emerald)' }}>
                          Lowest Cost
                        </span>
                      ) : (
                        <span className="tabular-nums" style={{ fontSize: 11.5, color: multiplier >= 5 ? 'var(--accent-rose)' : 'var(--accent-amber)' }}>
                          {multiplier.toFixed(1)}× vs lowest
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sources & Categories Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 18, marginBottom: 20 }}>
        <div className="agy-card">
          <SectionHeader title="Tokens by Source" subtitle="CLI, Desktop App, IDE, Claude Code & Codex" icon={<Layers size={15} />} />
          {usageBySource.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No source data recorded yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {usageBySource.map((s: any) => {
                const totalAll = usageBySource.reduce((sum: number, item: any) => sum + (item.totalTokens || 0), 0);
                const pct = totalAll > 0 ? Math.round(((s.totalTokens || 0) / totalAll) * 100) : 0;
                const color =
                  s.source === 'ide'
                    ? '#38bdf8'
                    : s.source === 'app'
                    ? '#34d399'
                    : s.source === 'claude'
                    ? '#f59e0b'
                    : s.source === 'codex'
                    ? '#10b981'
                    : '#fbbf24';
                return (
                  <div key={s.source} className="agy-card-nested">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <SourceBadge source={s.source} />
                      <span className="tabular-nums" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {(s.totalTokens || 0).toLocaleString()} tk ({pct}%)
                      </span>
                    </div>
                    <div className="agy-progress-track" style={{ height: 6, marginBottom: 8 }}>
                      <div className="agy-progress-fill" style={{ width: `${pct}%`, background: color }} />
                    </div>
                    <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)' }}>
                      <span>{s.promptCount} prompts</span>
                      <span>In: {(s.inputTokens || 0).toLocaleString()} | Out: {(s.outputTokens || 0).toLocaleString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="agy-card">
          <SectionHeader title="Token & Cost Consumption by Category" icon={<Target size={15} />} />
          {tokensByCategory.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No category metrics available yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {tokensByCategory.slice(0, 6).map((cat: any) => {
                const maxCatTokens = Math.max(...tokensByCategory.map((c: any) => c.totalTokens || 0), 1);
                const barWidth = Math.round(((cat.totalTokens || 0) / maxCatTokens) * 100);
                return (
                  <div key={cat.category}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 12.5 }}>
                      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{cat.category}</span>
                      <span className="tabular-nums" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
                        {(cat.totalTokens || 0).toLocaleString()} tk • {formatCost(cat.totalUsd || 0, currency, rate)}
                      </span>
                    </div>
                    <div className="agy-progress-track" style={{ height: 6, marginBottom: 3 }}>
                      <div className="agy-progress-fill" style={{ width: `${barWidth}%`, background: 'linear-gradient(90deg, #38bdf8, #818cf8)' }} />
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {cat.promptCount} prompt(s) • Avg {cat.promptCount > 0 ? Math.round(cat.totalTokens / cat.promptCount).toLocaleString() : 0} tk/prompt
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily Metrics Table */}
      <div className="agy-card">
        <SectionHeader title="Daily Metrics & Cost Breakdown" icon={<FileBarChart2 size={15} />} />
        <div className="agy-table-wrap">
          <table className="agy-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Prompts</th>
                <th>Input Tokens</th>
                <th>Output Tokens</th>
                <th>Total Tokens</th>
                <th>Est. Cost ({currency})</th>
                <th>Avg Quality</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d: any) => (
                <tr key={d.date}>
                  <td style={{ fontWeight: 600 }}>{d.date}</td>
                  <td>{d.requestCount}</td>
                  <td>{d.inputTokens.toLocaleString()}</td>
                  <td>{d.outputTokens.toLocaleString()}</td>
                  <td style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>{d.totalTokens.toLocaleString()}</td>
                  <td style={{ color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)', fontWeight: 600 }}>
                    {formatCost(d.totalUsd || 0, currency, rate)}
                    <span style={{ color: 'var(--text-muted)', fontWeight: 400, marginLeft: 5, fontSize: 11 }}>
                      ({formatCost(d.totalUsd || 0, secondaryCurrency, rate)})
                    </span>
                  </td>
                  <td>{d.avgPromptScore ? <ScorePill score={d.avgPromptScore} /> : '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
