import React, { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bot,
  Check,
  Code2,
  Coins,
  Copy,
  Cpu,
  FileBarChart2,
  Flame,
  FolderSync,
  Gauge,
  Layers,
  Lightbulb,
  MessageSquare,
  Monitor,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Target,
  Terminal,
  TrendingDown,
  TrendingUp,
  User,
  Zap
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
} from './components/ui';
import { UsageCostSection } from './components/UsageCostSection';
import { CurrencyCode, formatCompactTokens, formatCost } from './utils/cost';

declare global {
  interface Window {
    acquireVsCodeApi?: () => any;
  }
}

const vscode = typeof window.acquireVsCodeApi === 'function' ? window.acquireVsCodeApi() : null;

type TabId = 'overview' | 'usage' | 'prompts' | 'conversations' | 'models' | 'sources' | 'profile' | 'report';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [convSearchText, setConvSearchText] = useState('');
  const [convSourceFilter, setConvSourceFilter] = useState<'all' | 'cli' | 'app' | 'ide' | 'claude' | 'codex'>('all');
  const [data, setData] = useState<any>(null);
  const [coachInput, setCoachInput] = useState('');
  const [coachAnalysis, setCoachAnalysis] = useState<any>(null);
  const [coachImproved, setCoachImproved] = useState('');
  const [copied, setCopied] = useState(false);
  const [promptSearchText, setPromptSearchText] = useState('');
  const [promptSourceFilter, setPromptSourceFilter] = useState<'all' | 'cli' | 'app' | 'ide' | 'claude' | 'codex'>('all');
  const [promptCategoryFilter, setPromptCategoryFilter] = useState<string>('all');
  const [promptSortBy, setPromptSortBy] = useState<'timestamp' | 'tokens' | 'cost' | 'score'>('timestamp');
  const [expandedPromptIdx, setExpandedPromptIdx] = useState<number | null>(null);
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const [exchangeRateStatus, setExchangeRateStatus] = useState<{
    source?: 'live' | 'fallback';
    provider?: string;
    error?: string;
    loading?: boolean;
  } | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (msg.type === 'dashboardData') {
        setData(msg.payload);
      } else if (msg.type === 'promptAnalyzed') {
        setCoachAnalysis(msg.analysis);
      } else if (msg.type === 'promptImproved') {
        setCoachImproved(msg.improved);
      } else if (msg.type === 'exchangeRateUpdated' && msg.result) {
        setExchangeRateStatus({
          source: msg.result.source,
          provider: msg.result.provider,
          error: msg.result.error,
          loading: false
        });
      }
    };

    window.addEventListener('message', handleMessage);
    if (vscode) {
      vscode.postMessage({ command: 'ready' });
    }

    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleRefresh = () => {
    if (vscode) vscode.postMessage({ command: 'refresh' });
  };

  const handleRescan = () => {
    if (vscode) vscode.postMessage({ command: 'rescanAll' });
  };

  const handleAnalyzePrompt = () => {
    if (!coachInput.trim()) return;
    if (vscode) vscode.postMessage({ command: 'analyzePrompt', prompt: coachInput });
  };

  const handleImprovePrompt = () => {
    if (!coachInput.trim()) return;
    if (vscode) vscode.postMessage({ command: 'improvePrompt', prompt: coachInput });
  };

  const handleCopyImproved = () => {
    if (!coachImproved) return;
    if (vscode) {
      vscode.postMessage({ command: 'copyToClipboard', text: coachImproved });
    } else {
      navigator.clipboard.writeText(coachImproved);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const snap = data?.snapshot || {};
  const today = data?.todaySummary || {};
  const week = data?.weekSummary || {};
  const costSettings = data?.costSettings || {};
  const currency: CurrencyCode = currencyOverride || (costSettings.currency === 'INR' ? 'INR' : 'USD');
  const exchangeRate: number = costSettings.usdToInrRate || 86.5;
  const monthMode: 'rolling30' | 'calendar' = costSettings.monthMode === 'calendar' ? 'calendar' : 'rolling30';
  const costSummaries = data?.costSummaries || {};
  const costForecast = data?.costForecast || null;
  const providerUsage = data?.providerUsage || [];
  const pricingCatalog = data?.pricingCatalog || [];
  const currentModel = data?.currentModel || snap.model || 'Detecting...';
  const availableModels = data?.availableModels || [];
  const modelRecommendation = data?.modelRecommendation;
  const daily = (data?.dailyUsage || []).slice().reverse();
  const models = data?.modelUsage || [];
  const prompts = data?.recentPrompts || [];
  const sessions = data?.recentSessions || [];
  const usageBySource = data?.usageBySource || [];
  const tokensByCategory = data?.tokensByCategory || [];
  const profile = data?.profile;
  const weeklyReport = data?.weeklyReport;

  const handleSetCurrency = (next: CurrencyCode) => {
    setCurrencyOverride(next);
    if (vscode) vscode.postMessage({ command: 'setCurrency', currency: next });
  };

  const handleSetExchangeRate = (rate: number) => {
    if (vscode) vscode.postMessage({ command: 'setExchangeRate', rate });
  };

  const handleRefreshExchangeRate = () => {
    setExchangeRateStatus({ loading: true });
    if (vscode) vscode.postMessage({ command: 'refreshExchangeRate' });
  };

  const handleSetMonthMode = (mode: 'rolling30' | 'calendar') => {
    if (vscode) vscode.postMessage({ command: 'setMonthMode', mode });
  };

  const handleSetCustomRate = (modelId: string, inputPerMillion: number, outputPerMillion: number) => {
    if (vscode) vscode.postMessage({ command: 'setCustomRate', modelId, inputPerMillion, outputPerMillion });
  };

  const handleResetCustomRate = (modelId: string) => {
    if (vscode) vscode.postMessage({ command: 'resetCustomRate', modelId });
  };

  const handleResetAllCustomRates = () => {
    if (vscode) vscode.postMessage({ command: 'resetAllCustomRates' });
  };

  const handleSetBudgets = (dailyUsd: number, monthlyUsd: number) => {
    if (vscode) vscode.postMessage({ command: 'setBudgets', dailyBudgetUsd: dailyUsd, monthlyBudgetUsd: monthlyUsd });
  };

  const handleExportData = () => {
    if (vscode) vscode.postMessage({ command: 'exportData' });
  };

  const filteredPrompts = prompts
    .filter((p: any) => {
      if (promptSourceFilter !== 'all' && p.source !== promptSourceFilter) return false;
      if (promptCategoryFilter !== 'all' && p.category !== promptCategoryFilter) return false;
      if (promptSearchText.trim()) {
        const q = promptSearchText.toLowerCase();
        return (
          (p.prompt && p.prompt.toLowerCase().includes(q)) ||
          (p.category && p.category.toLowerCase().includes(q)) ||
          (p.missing_items && p.missing_items.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a: any, b: any) => {
      if (promptSortBy === 'tokens') {
        const tokensA = (a.estimated_input_tokens || 0) + (a.estimated_output_tokens || 0);
        const tokensB = (b.estimated_input_tokens || 0) + (b.estimated_output_tokens || 0);
        return tokensB - tokensA;
      }
      if (promptSortBy === 'cost') {
        return (b.estimatedCostUsd || 0) - (a.estimatedCostUsd || 0);
      }
      if (promptSortBy === 'score') {
        return (b.prompt_score || 0) - (a.prompt_score || 0);
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Activity size={14} /> },
    { id: 'usage', label: 'Usage & Tokens', icon: <BarChart3 size={14} /> },
    { id: 'prompts', label: 'Prompt Coach', icon: <Sparkles size={14} /> },
    { id: 'conversations', label: 'Conversations', icon: <MessageSquare size={14} /> },
    { id: 'models', label: 'Models', icon: <Cpu size={14} /> },
    { id: 'sources', label: 'Sources', icon: <Layers size={14} /> },
    { id: 'profile', label: 'Profile', icon: <User size={14} /> },
    { id: 'report', label: 'Weekly Report', icon: <FileBarChart2 size={14} /> }
  ];

  const contextPct = snap.contextPercentage || 0;
  const contextGradient =
    contextPct > 85
      ? 'linear-gradient(90deg, #f59e0b, #fb7185)'
      : contextPct > 65
      ? 'linear-gradient(90deg, #38bdf8, #fbbf24)'
      : 'linear-gradient(90deg, #38bdf8, #34d399)';

  return (
    <div className="agy-shell">
      {/* Header */}
      <header className="agy-header">
        <div className="agy-brand">
          <div className="agy-brand-mark">
            <Sparkles size={18} />
          </div>
          <div>
            <h1 className="agy-title">Antigravity Usage Intelligence</h1>
            <p className="agy-subtitle">Local-first AI usage analyst, context monitor &amp; prompt coach</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', background: 'var(--bg-canvas)', borderRadius: 8, border: '1px solid var(--border-subtle)', padding: 2 }}>
            <button
              onClick={() => handleSetCurrency('USD')}
              className="agy-btn"
              style={{
                border: 'none',
                padding: '4px 9px',
                fontSize: 11.5,
                background: currency === 'USD' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                color: currency === 'USD' ? 'var(--accent-cyan)' : 'var(--text-secondary)'
              }}
            >
              USD $
            </button>
            <button
              onClick={() => handleSetCurrency('INR')}
              className="agy-btn"
              style={{
                border: 'none',
                padding: '4px 9px',
                fontSize: 11.5,
                background: currency === 'INR' ? 'rgba(52, 211, 153, 0.2)' : 'transparent',
                color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--text-secondary)'
              }}
            >
              INR ₹
            </button>
          </div>
          <span
            className="agy-badge"
            style={{
              background: 'rgba(56, 189, 248, 0.14)',
              color: 'var(--accent-cyan)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              padding: '5px 11px',
              fontSize: 12
            }}
          >
            <Cpu size={12} />
            {snap.model || currentModel}
          </span>
          <button onClick={handleRefresh} className="agy-btn agy-btn-primary">
            <RefreshCw size={13} />
            Live Sync
          </button>
          <button onClick={handleRescan} className="agy-btn">
            <FolderSync size={13} />
            Rescan All History
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="agy-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`agy-tab ${activeTab === tab.id ? 'active' : ''}`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div>
          <div className="agy-kpi-grid">
            <KpiCard
              label="Current Model"
              value={<span style={{ fontSize: 16, color: 'var(--text-primary)' }}>{currentModel}</span>}
              sublabel={<span style={{ color: 'var(--accent-emerald)' }}>Runtime: {snap.agentState || 'IDLE'}</span>}
              accentColor="#38bdf8"
              icon={<Cpu size={15} />}
            />
            <KpiCard
              label="Today's Tokens & Cost"
              value={(today.tokens || 0).toLocaleString()}
              sublabel={`${formatCost(costSummaries?.today?.totalUsd || 0, currency, exchangeRate)} • ${today.requests || 0} ${today.requests === 1 ? 'prompt' : 'prompts'}`}
              accentColor="#38bdf8"
              icon={<Zap size={15} />}
            />
            <KpiCard
              label="Last 7 Days"
              value={(week.tokens || 0).toLocaleString()}
              sublabel={`${formatCost(costSummaries?.week?.totalUsd || 0, currency, exchangeRate)} • ${week.requests || 0} prompts`}
              accentColor="#34d399"
              icon={<Activity size={15} />}
            />
            <KpiCard
              label="This Month (30d)"
              value={formatCompactTokens(costSummaries?.month?.totalTokens || 0)}
              sublabel={`${formatCost(costSummaries?.month?.totalUsd || 0, currency, exchangeRate)} • ${costSummaries?.month?.requests || 0} prompts`}
              accentColor="#a78bfa"
              icon={<BarChart3 size={15} />}
            />
            <KpiCard
              label="Total All-Time"
              value={formatCost(costSummaries?.allTime?.totalUsd || 0, currency, exchangeRate)}
              sublabel={`${formatCompactTokens(costSummaries?.allTime?.totalTokens || 0)} tk • ${costSummaries?.allTime?.requests || 0} prompts`}
              accentColor="#fbbf24"
              icon={<Coins size={15} />}
            />
            <KpiCard
              label="Avg Prompt Quality"
              value={`${data?.avgScore || 0}/100`}
              sublabel="Across 7 transparent dimensions"
              accentColor="#fbbf24"
              icon={<Award size={15} />}
            />
          </div>

          {/* Context Window Usage */}
          <div className="agy-card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>Active Context Window Usage</span>
              <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: contextPct > 85 ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}>
                {contextPct}%
              </span>
            </div>
            <div className="agy-progress-track" style={{ height: 10 }}>
              <div className="agy-progress-fill" style={{ width: `${contextPct}%`, background: contextGradient }} />
            </div>
            <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
              {((snap.contextTokens || 0) / 1000).toFixed(1)}k tokens used of {((snap.contextWindow || 1000000) / 1000).toFixed(0)}k token window limit
            </div>
          </div>

          {/* 7-Day Usage Chart */}
          <div className="agy-card" style={{ marginBottom: 20 }}>
            <SectionHeader title="Daily Token Activity" subtitle="Last 7 days of combined input and output token burn" icon={<TrendingUp size={15} />} />
            <div style={{ height: 230, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily.length > 0 ? daily : [{ date: 'Today', totalTokens: 0 }]}>
                  <defs>
                    <linearGradient id="overviewCyanGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis dataKey="date" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="totalTokens" stroke="#38bdf8" strokeWidth={2.2} fill="url(#overviewCyanGrad)" name="Total Tokens" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Sessions Table */}
          <div className="agy-card">
            <SectionHeader title="Recent Conversation Sessions" subtitle="Latest synced runs across CLI, Desktop App, and IDE" icon={<MessageSquare size={15} />} />
            <div className="agy-table-wrap">
              <table className="agy-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Conversation ID</th>
                    <th>Model</th>
                    <th>Turns</th>
                    <th>Est. Tokens</th>
                    <th>Est. Cost ({currency})</th>
                    <th>State</th>
                    <th>Started</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.length === 0 ? (
                    <tr><td colSpan={8} style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>No sessions recorded yet</td></tr>
                  ) : (
                    sessions.slice(0, 10).map((s: any) => {
                      const totalTokens = (s.total_estimated_input_tokens || 0) + (s.total_estimated_output_tokens || 0);
                      const isRunning = s.agent_state === 'RUNNING';
                      return (
                        <tr key={s.conversation_id}>
                          <td><SourceBadge source={s.source} /></td>
                          <td><code>{s.conversation_id.slice(0, 14)}...</code></td>
                          <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.model || 'Unknown'}</td>
                          <td>{s.step_count}</td>
                          <td style={{ fontWeight: 600, color: totalTokens > 30000 ? 'var(--accent-amber)' : 'var(--text-primary)' }}>
                            {totalTokens > 0 ? totalTokens.toLocaleString() : '--'}
                          </td>
                          <td className="tabular-nums" style={{ fontWeight: 600, color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                            {s.estimatedCostUsd ? formatCost(s.estimatedCostUsd, currency, exchangeRate) : '--'}
                          </td>
                          <td>
                            <span
                              className="agy-badge"
                              style={{
                                background: isRunning ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.14)',
                                color: isRunning ? 'var(--accent-emerald)' : 'var(--accent-cyan)'
                              }}
                            >
                              {s.agent_state}
                            </span>
                          </td>
                          <td style={{ color: 'var(--text-secondary)' }}>{s.started_at ? s.started_at.slice(0, 16).replace('T', ' ') : '--'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: USAGE & TOKENS */}
      {activeTab === 'usage' && (
        <UsageCostSection
          daily={daily}
          usageBySource={usageBySource}
          tokensByCategory={tokensByCategory}
          providerUsage={providerUsage}
          pricingCatalog={pricingCatalog}
          costSummaries={costSummaries}
          costForecast={costForecast}
          isStaleHost={Boolean(data && !data.costSummaries)}
          currency={currency}
          exchangeRate={exchangeRate}
          exchangeRateStatus={exchangeRateStatus}
          monthMode={monthMode}
          dailyBudgetUsd={costSettings.dailyBudgetUsd || 0}
          monthlyBudgetUsd={costSettings.monthlyBudgetUsd || 0}
          onSetCurrency={handleSetCurrency}
          onSetExchangeRate={handleSetExchangeRate}
          onRefreshExchangeRate={handleRefreshExchangeRate}
          onSetMonthMode={handleSetMonthMode}
          onSetBudgets={handleSetBudgets}
          onSetCustomRate={handleSetCustomRate}
          onResetCustomRate={handleResetCustomRate}
          onResetAllCustomRates={handleResetAllCustomRates}
          onExportData={handleExportData}
        />
      )}

      {/* TAB: PROMPT COACH */}
      {activeTab === 'prompts' && (
        <div>
          <div className="agy-card" style={{ marginBottom: 20 }}>
            <SectionHeader
              title="Interactive Prompt Quality Sandbox"
              subtitle="Score prompts against 7 deterministic dimensions: Clarity, Context, Requirements, Constraints, Expected Output, Acceptance Criteria, and Scope"
              icon={<Sparkles size={15} />}
            />
            <textarea
              className="agy-textarea"
              value={coachInput}
              onChange={(e) => setCoachInput(e.target.value)}
              placeholder="e.g. Implement a caching layer for the user profile service in Node.js using Redis. Preserve existing contracts and add unit tests."
              style={{ minHeight: 100 }}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button onClick={handleAnalyzePrompt} className="agy-btn agy-btn-primary">
                <Gauge size={13} />
                Score Prompt
              </button>
              <button onClick={handleImprovePrompt} className="agy-btn">
                <Zap size={13} />
                Auto-Improve Structure
              </button>
            </div>

            {coachAnalysis && (
              <div style={{ marginTop: 20, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: coachAnalysis.score >= 80 ? 'var(--accent-emerald)' : coachAnalysis.score >= 50 ? 'var(--accent-amber)' : 'var(--accent-rose)' }}>
                    Quality Score: {coachAnalysis.score} / 100
                  </div>
                  <span className="agy-badge" style={{ background: 'rgba(167, 139, 250, 0.16)', color: 'var(--accent-violet)' }}>
                    Category: {coachAnalysis.category}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  {Object.entries(coachAnalysis.dimensionScores || {}).map(([dim, val]: any) => (
                    <div key={dim} className="agy-card-nested" style={{ padding: '6px 10px', fontSize: 12 }}>
                      <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{dim}: </span>
                      <strong className="tabular-nums" style={{ color: 'var(--text-primary)' }}>{val}</strong>
                    </div>
                  ))}
                </div>

                {coachAnalysis.missingItems?.length > 0 && (
                  <div style={{ color: 'var(--accent-rose)', fontSize: 12.5, marginBottom: 6 }}>
                    <strong>Missing Elements: </strong> {coachAnalysis.missingItems.join(', ')}
                  </div>
                )}
                {coachAnalysis.strengths?.length > 0 && (
                  <div style={{ color: 'var(--accent-emerald)', fontSize: 12.5 }}>
                    <strong>Identified Strengths: </strong> {coachAnalysis.strengths.join(', ')}
                  </div>
                )}
              </div>
            )}

            {coachImproved && (
              <div style={{ marginTop: 16, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-emerald)', marginBottom: 8 }}>
                  Improved Structured Prompt
                </div>
                <textarea readOnly value={coachImproved} className="agy-textarea" style={{ minHeight: 140, fontFamily: 'monospace' }} />
                <button onClick={handleCopyImproved} className="agy-btn" style={{ marginTop: 8 }}>
                  {copied ? <Check size={13} color="#34d399" /> : <Copy size={13} />}
                  {copied ? 'Copied to Clipboard' : 'Copy to Clipboard'}
                </button>
              </div>
            )}
          </div>

          <div className="agy-card">
            <SectionHeader
              title="Unified Prompt History & Token Cost"
              subtitle="Aggregated from CLI, Desktop App, and VS Code IDE"
              icon={<Search size={15} />}
              right={
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="agy-input"
                    placeholder="Search prompts or missing elements..."
                    value={promptSearchText}
                    onChange={(e) => setPromptSearchText(e.target.value)}
                    style={{ minWidth: 210 }}
                  />
                  <select className="agy-select" value={promptSourceFilter} onChange={(e: any) => setPromptSourceFilter(e.target.value)}>
                    <option value="all">All Sources</option>
                    <option value="cli">CLI</option>
                    <option value="app">Desktop App</option>
                    <option value="ide">IDE</option>
                    <option value="claude">Claude Code</option>
                    <option value="codex">Codex / ChatGPT</option>
                  </select>
                  <select className="agy-select" value={promptCategoryFilter} onChange={(e: any) => setPromptCategoryFilter(e.target.value)}>
                    <option value="all">All Categories</option>
                    {Array.from(new Set(prompts.map((p: any) => p.category).filter(Boolean))).map((cat: any) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <select className="agy-select" value={promptSortBy} onChange={(e: any) => setPromptSortBy(e.target.value)}>
                    <option value="timestamp">Newest First</option>
                    <option value="tokens">Highest Tokens</option>
                    <option value="cost">Highest Cost</option>
                    <option value="score">Highest Score</option>
                  </select>
                </div>
              }
            />

            <div className="agy-table-wrap">
              <table className="agy-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Prompt</th>
                    <th>Category</th>
                    <th>Est. Tokens</th>
                    <th>Est. Cost ({currency})</th>
                    <th>Score</th>
                    <th>Missing</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPrompts.length === 0 ? (
                    <tr><td colSpan={8} style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>No matching prompts found</td></tr>
                  ) : (
                    filteredPrompts.map((p: any, idx: number) => {
                      const isExpanded = expandedPromptIdx === idx;
                      const inputTk = p.estimated_input_tokens || 0;
                      const outputTk = p.estimated_output_tokens || 0;
                      const totalTk = inputTk + outputTk;
                      const isExpensive = totalTk >= 30000;
                      const isQuickWin = (p.constraints_score === 0 || p.acceptance_criteria_score === 0 || p.expected_output_score === 0) && p.prompt_score < 80;

                      return (
                        <React.Fragment key={idx}>
                          <tr
                            onClick={() => setExpandedPromptIdx(isExpanded ? null : idx)}
                            style={{ cursor: 'pointer', background: isExpanded ? 'rgba(56, 189, 248, 0.05)' : undefined }}
                          >
                            <td><SourceBadge source={p.source} /></td>
                            <td style={{ maxWidth: 290, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>
                              {p.prompt}
                            </td>
                            <td>{p.category}</td>
                            <td style={{ fontWeight: 600 }}>
                              <span style={{ color: isExpensive ? 'var(--accent-rose)' : totalTk > 10000 ? 'var(--accent-amber)' : 'var(--text-primary)' }}>
                                {totalTk > 0 ? `${totalTk.toLocaleString()} tk` : '--'}
                              </span>
                              {isExpensive && (
                                <span className="agy-badge" style={{ marginLeft: 6, background: 'rgba(251, 113, 133, 0.14)', color: 'var(--accent-rose)' }}>
                                  <Flame size={10} /> High
                                </span>
                              )}
                            </td>
                            <td className="tabular-nums" style={{ fontWeight: 600, color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                              {p.estimatedCostUsd ? formatCost(p.estimatedCostUsd, currency, exchangeRate) : '--'}
                            </td>
                            <td>
                              <ScorePill score={p.prompt_score} />
                              {isQuickWin && (
                                <span className="agy-badge" style={{ marginLeft: 6, background: 'rgba(251, 191, 36, 0.14)', color: 'var(--accent-amber)' }}>
                                  <Zap size={10} /> Quick Win
                                </span>
                              )}
                            </td>
                            <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{p.missing_items || 'None'}</td>
                            <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                              {p.timestamp ? p.timestamp.slice(0, 16).replace('T', ' ') : '--'}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr style={{ background: 'rgba(15, 23, 42, 0.6)' }}>
                              <td colSpan={8} style={{ padding: 16 }}>
                                <div style={{ marginBottom: 12 }}>
                                  <strong style={{ color: 'var(--text-primary)' }}>Full Prompt</strong>
                                  <div className="agy-card-nested" style={{ marginTop: 6, fontFamily: 'monospace', fontSize: 12, whiteSpace: 'pre-wrap' }}>
                                    {p.prompt}
                                  </div>
                                </div>

                                <div className="tabular-nums" style={{ display: 'flex', gap: 18, marginBottom: 12, flexWrap: 'wrap', fontSize: 12 }}>
                                  <div><span style={{ color: 'var(--text-secondary)' }}>Model: </span><strong>{p.model || 'Unknown'}</strong></div>
                                  <div><span style={{ color: 'var(--text-secondary)' }}>Input: </span><strong>{inputTk.toLocaleString()}</strong></div>
                                  <div><span style={{ color: 'var(--text-secondary)' }}>Output: </span><strong>{outputTk.toLocaleString()}</strong></div>
                                  <div><span style={{ color: 'var(--text-secondary)' }}>Total: </span><strong style={{ color: 'var(--accent-cyan)' }}>{totalTk.toLocaleString()}</strong></div>
                                  <div>
                                    <span style={{ color: 'var(--text-secondary)' }}>Est. Cost: </span>
                                    <strong style={{ color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                                      {formatCost(p.estimatedCostUsd || 0, currency, exchangeRate)}
                                    </strong>
                                    <span style={{ color: 'var(--text-muted)', marginLeft: 4 }}>
                                      (In {formatCost(p.inputUsd || 0, currency, exchangeRate)} / Out {formatCost(p.outputUsd || 0, currency, exchangeRate)})
                                    </span>
                                  </div>
                                  <div><span style={{ color: 'var(--text-secondary)' }}>Words: </span><strong>{p.word_count || p.prompt.split(/\s+/).filter(Boolean).length}</strong></div>
                                </div>

                                {isQuickWin && (
                                  <div style={{ background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.28)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Zap size={14} />
                                    <span><strong>Quick Win:</strong> Adding explicit constraints or verification criteria can boost this score by 15+ points.</span>
                                  </div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                                  {[
                                    { label: 'Clarity', val: p.clarity_score || 0, max: 20 },
                                    { label: 'Context', val: p.context_score || 0, max: 15 },
                                    { label: 'Requirements', val: p.requirements_score || 0, max: 15 },
                                    { label: 'Constraints', val: p.constraints_score || 0, max: 15 },
                                    { label: 'Output Spec', val: p.expected_output_score || 0, max: 15 },
                                    { label: 'Criteria', val: p.acceptance_criteria_score || 0, max: 10 },
                                    { label: 'Scope', val: p.scope_score || 0, max: 10 }
                                  ].map((d) => {
                                    const pct = Math.round((d.val / d.max) * 100);
                                    const color = pct >= 75 ? '#34d399' : pct >= 45 ? '#fbbf24' : '#fb7185';
                                    return (
                                      <div key={d.label} className="agy-card-nested" style={{ padding: 8, fontSize: 11 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                          <span style={{ color: 'var(--text-secondary)' }}>{d.label}</span>
                                          <span className="tabular-nums" style={{ fontWeight: 600, color }}>{d.val}/{d.max}</span>
                                        </div>
                                        <div className="agy-progress-track" style={{ height: 4 }}>
                                          <div className="agy-progress-fill" style={{ width: `${pct}%`, background: color }} />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CONVERSATIONS */}
      {activeTab === 'conversations' && (() => {
        const filteredConvs = sessions.filter((s: any) => {
          if (convSourceFilter !== 'all' && s.source !== convSourceFilter) return false;
          if (convSearchText.trim()) {
            const q = convSearchText.toLowerCase();
            return (
              (s.conversation_id && s.conversation_id.toLowerCase().includes(q)) ||
              (s.workspace && s.workspace.toLowerCase().includes(q)) ||
              (s.model && s.model.toLowerCase().includes(q))
            );
          }
          return true;
        });

        return (
          <div className="agy-card">
            <SectionHeader
              title="Conversation History & Session Efficiency"
              subtitle={`Indexed across CLI, Desktop App, and IDE (${filteredConvs.length} found)`}
              icon={<MessageSquare size={15} />}
              right={
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="agy-input"
                    placeholder="Search workspace, model, or ID..."
                    value={convSearchText}
                    onChange={(e) => setConvSearchText(e.target.value)}
                    style={{ minWidth: 210 }}
                  />
                  <select className="agy-select" value={convSourceFilter} onChange={(e: any) => setConvSourceFilter(e.target.value)}>
                    <option value="all">All Sources</option>
                    <option value="cli">CLI</option>
                    <option value="app">Desktop App</option>
                    <option value="ide">IDE</option>
                    <option value="claude">Claude Code</option>
                    <option value="codex">Codex / ChatGPT</option>
                  </select>
                </div>
              }
            />

            <div className="agy-table-wrap">
              <table className="agy-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Conversation ID</th>
                    <th>Workspace</th>
                    <th>Model</th>
                    <th>Turns</th>
                    <th>Total Tokens</th>
                    <th>Est. Cost ({currency})</th>
                    <th>Efficiency</th>
                    <th>State</th>
                    <th>Started</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredConvs.length === 0 ? (
                    <tr><td colSpan={10} style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>No matching conversations found</td></tr>
                  ) : (
                    filteredConvs.map((s: any) => {
                      const totalTokens = (s.total_estimated_input_tokens || 0) + (s.total_estimated_output_tokens || 0);
                      const efficiency = s.step_count <= 8 ? 'High' : s.step_count <= 25 ? 'Moderate' : 'Low';
                      const effColor = efficiency === 'High' ? '#34d399' : efficiency === 'Moderate' ? '#fbbf24' : '#fb7185';
                      const workspaceName = s.workspace ? s.workspace.split(/[\\/]/).filter(Boolean).pop() || s.workspace : 'General';
                      const isRunning = s.agent_state === 'RUNNING';

                      return (
                        <tr key={s.conversation_id}>
                          <td><SourceBadge source={s.source} /></td>
                          <td>
                            <code
                              title={s.conversation_id}
                              style={{ cursor: 'pointer', color: 'var(--accent-cyan)', textDecoration: 'underline' }}
                              onClick={() => {
                                setPromptSearchText(s.conversation_id);
                                setActiveTab('prompts');
                              }}
                            >
                              {s.conversation_id.slice(0, 12)}...
                            </code>
                          </td>
                          <td>{workspaceName}</td>
                          <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{s.model || 'Unknown'}</td>
                          <td>{s.step_count}</td>
                          <td style={{ fontWeight: 600, color: totalTokens > 30000 ? 'var(--accent-rose)' : 'var(--text-primary)' }}>
                            {totalTokens > 0 ? totalTokens.toLocaleString() : '--'}
                          </td>
                          <td className="tabular-nums" style={{ fontWeight: 600, color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                            {s.estimatedCostUsd ? formatCost(s.estimatedCostUsd, currency, exchangeRate) : '--'}
                          </td>
                          <td>
                            <span className="agy-badge" style={{ background: `${effColor}22`, color: effColor }}>
                              {efficiency}
                            </span>
                          </td>
                          <td>
                            <span
                              className="agy-badge"
                              style={{
                                background: isRunning ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.14)',
                                color: isRunning ? 'var(--accent-emerald)' : 'var(--accent-cyan)'
                              }}
                            >
                              {s.agent_state}
                            </span>
                          </td>
                          <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                            {s.started_at ? s.started_at.slice(0, 16).replace('T', ' ') : '--'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* TAB: MODELS */}
      {activeTab === 'models' && (
        <div>
          <div className="agy-card" style={{ marginBottom: 20 }}>
            <SectionHeader title="Model Usage Distribution" subtitle="Session & request share across models used on this machine" icon={<BarChart3 size={15} />} />
            <div style={{ height: 240, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={models}>
                  <defs>
                    <linearGradient id="modelBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.75} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis dataKey="model" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="requestCount" fill="url(#modelBarGrad)" name="Sessions / Requests" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="agy-card" style={{ marginBottom: 20 }}>
            <SectionHeader title="Model Performance & Token Consumption" icon={<Cpu size={15} />} />
            <div className="agy-table-wrap">
              <table className="agy-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Model</th>
                    <th>Requests</th>
                    <th>Share %</th>
                    <th>Input Tokens</th>
                    <th>Output Tokens</th>
                    <th>Total Tokens</th>
                    <th>Rate ($/1M)</th>
                    <th>Est. Cost ({currency})</th>
                  </tr>
                </thead>
                <tbody>
                  {models.length === 0 ? (
                    <tr><td colSpan={9} style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>No model usage recorded yet</td></tr>
                  ) : (
                    models.map((m: any) => {
                      const totalM = (m.inputTokens || 0) + (m.outputTokens || 0);
                      return (
                        <tr key={m.model}>
                          <td><ProviderBadge provider={m.provider} /></td>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{m.model}</td>
                          <td>{m.requestCount}</td>
                          <td>
                            <span className="agy-badge" style={{ background: 'rgba(56, 189, 248, 0.14)', color: 'var(--accent-cyan)' }}>
                              {m.percentage}%
                            </span>
                          </td>
                          <td>{m.inputTokens.toLocaleString()}</td>
                          <td>{m.outputTokens.toLocaleString()}</td>
                          <td style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{totalM.toLocaleString()}</td>
                          <td className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            ${(m.inputPerMillion ?? 0).toFixed(2)} / ${(m.outputPerMillion ?? 0).toFixed(2)}
                          </td>
                          <td className="tabular-nums" style={{ fontWeight: 600, color: currency === 'INR' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                            {formatCost(m.totalUsd || 0, currency, exchangeRate)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {modelRecommendation && (
            <div
              className="agy-card"
              style={{
                marginBottom: 20,
                borderColor: 'rgba(56, 189, 248, 0.32)',
                background: 'linear-gradient(135deg, rgba(17, 24, 39, 0.96), rgba(22, 31, 50, 0.96))'
              }}
            >
              <SectionHeader
                title="Dynamic Model Advisor"
                subtitle="Matched against installed local models and your historical usage"
                icon={<Sparkles size={15} />}
                right={
                  <span className="agy-badge" style={{ background: 'rgba(52, 211, 153, 0.14)', color: 'var(--accent-emerald)' }}>
                    {modelRecommendation.confidence}% confidence • {modelRecommendation.taskComplexity}
                  </span>
                }
              />
              <div style={{ fontSize: 15, color: 'var(--accent-cyan)', fontWeight: 700, marginBottom: 6 }}>
                Recommended: {modelRecommendation.recommendedModel}
              </div>
              {modelRecommendation.alternativeModels?.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
                  Alternatives: {modelRecommendation.alternativeModels.join(' • ')}
                </div>
              )}
              <ul style={{ paddingLeft: 18, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.7 }}>
                {(modelRecommendation.reasons || []).map((r: string, idx: number) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="agy-card">
            <SectionHeader
              title={`Available Models on This Computer (${availableModels.length})`}
              subtitle="Discovered dynamically from local agy models runtime"
              icon={<Cpu size={15} />}
            />
            {availableModels.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                No models discovered from local <code>agy models</code> CLI yet. Click Live Sync to re-scan.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))', gap: 12 }}>
                {availableModels.map((am: any) => {
                  const used = models.find((u: any) => u.model === am.name || u.model === am.id);
                  return (
                    <div key={am.id} className="agy-card-nested">
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{am.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 10 }}>
                        <code>{am.id}</code>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="agy-badge" style={{ background: 'rgba(167, 139, 250, 0.14)', color: 'var(--accent-violet)' }}>
                          {am.family}
                        </span>
                        <span className="agy-badge tabular-nums" style={{ background: 'rgba(56, 189, 248, 0.14)', color: 'var(--accent-cyan)' }}>
                          {Math.round((am.contextWindow || 0) / 1000)}k ctx
                        </span>
                        {used && (
                          <span className="agy-badge tabular-nums" style={{ background: 'rgba(52, 211, 153, 0.14)', color: 'var(--accent-emerald)' }}>
                            {used.requestCount} used
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: SOURCE COMPARISON */}
      {activeTab === 'sources' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 20 }}>
            {[
              { id: 'cli', label: 'Terminal CLI', icon: <Terminal size={16} />, color: '#fbbf24' },
              { id: 'app', label: 'Desktop App', icon: <Monitor size={16} />, color: '#34d399' },
              { id: 'ide', label: 'VS Code IDE', icon: <Code2 size={16} />, color: '#38bdf8' },
              { id: 'claude', label: 'Claude Code', icon: <Sparkles size={16} />, color: '#f59e0b' },
              { id: 'codex', label: 'Codex / ChatGPT', icon: <Bot size={16} />, color: '#10b981' }
            ].map((src) => {
              const srcData = usageBySource.find((u: any) => u.source === src.id) || { promptCount: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 };
              const srcSessions = sessions.filter((s: any) => s.source === src.id);
              const srcPrompts = prompts.filter((p: any) => p.source === src.id);
              const avgScore = srcPrompts.length > 0
                ? Math.round(srcPrompts.reduce((sum: number, p: any) => sum + p.prompt_score, 0) / srcPrompts.length)
                : 0;

              return (
                <div key={src.id} className="agy-card" style={{ borderColor: `${src.color}38` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: src.color }}>
                      {src.icon} {src.label}
                    </span>
                    <span className="agy-badge tabular-nums" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
                      {srcSessions.length} sessions
                    </span>
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                    {(srcData.totalTokens || 0).toLocaleString()} <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 400 }}>tokens</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
                    {srcData.promptCount || 0} user prompts • {srcSessions.length} total sessions
                  </div>
                  <div className="tabular-nums" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Avg Prompt Score</span>
                      <strong style={{ color: src.color }}>{avgScore}/100</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Input Tokens</span>
                      <span>{(srcData.inputTokens || 0).toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>AI Output Tokens</span>
                      <span>{(srcData.outputTokens || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="agy-card">
            <SectionHeader title="Token Distribution Across Sources" icon={<BarChart3 size={15} />} />
            <div style={{ height: 260, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usageBySource.map((s: any) => ({
                  source:
                    s.source === 'ide'
                      ? 'VS Code IDE'
                      : s.source === 'app'
                      ? 'Desktop App'
                      : s.source === 'claude'
                      ? 'Claude Code'
                      : s.source === 'codex'
                      ? 'Codex / GPT'
                      : 'Terminal CLI',
                  inputTokens: s.inputTokens,
                  outputTokens: s.outputTokens
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis dataKey="source" stroke={CHART_AXIS_STROKE} fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend />
                  <Bar dataKey="inputTokens" fill="#38bdf8" name="Input Tokens" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="outputTokens" fill="#34d399" name="Output Tokens" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PERSONAL PROFILE */}
      {activeTab === 'profile' && profile && (
        <div>
          {profile.improvementTrajectory && (
            <div className="agy-card" style={{ marginBottom: 20, borderColor: 'rgba(52, 211, 153, 0.35)', background: 'rgba(52, 211, 153, 0.08)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <TrendingUp size={20} color="#34d399" />
              <div>
                <div style={{ color: 'var(--accent-emerald)', fontSize: 13.5, fontWeight: 700 }}>Improvement Trajectory</div>
                <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{profile.improvementTrajectory}</div>
              </div>
            </div>
          )}

          <div className="agy-kpi-grid">
            <KpiCard label="Total Analyzed Prompts" value={<span style={{ color: 'var(--text-primary)' }}>{profile.totalPrompts}</span>} accentColor="#38bdf8" />
            <KpiCard label="Avg Prompt Length" value={<span style={{ color: 'var(--text-primary)' }}>{profile.avgPromptLength} chars</span>} accentColor="#a78bfa" />
            <KpiCard label="Avg Prompt Quality" value={`${profile.avgPromptScore}/100`} accentColor="#fbbf24" />
            <KpiCard label="Total Sessions" value={profile.totalSessions} accentColor="#34d399" />
          </div>

          {profile.dimensionAverages && (
            <div className="agy-card" style={{ marginBottom: 20 }}>
              <SectionHeader
                title="Prompt Quality Dimension Breakdown"
                subtitle="Average performance across all historical prompts against 7 evaluation criteria"
                icon={<Target size={15} />}
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {[
                  { label: 'Clarity (Action Verbs & Intent)', score: profile.dimensionAverages.clarity, max: 20 },
                  { label: 'Context (Files, Code, Tech)', score: profile.dimensionAverages.context, max: 15 },
                  { label: 'Requirements (Lists & Structure)', score: profile.dimensionAverages.requirements, max: 15 },
                  { label: 'Constraints (Limits & Non-Goals)', score: profile.dimensionAverages.constraints, max: 15 },
                  { label: 'Expected Output (Format Spec)', score: profile.dimensionAverages.expectedOutput, max: 15 },
                  { label: 'Acceptance Criteria (Tests)', score: profile.dimensionAverages.acceptanceCriteria, max: 10 },
                  { label: 'Scope (Explicit Boundaries)', score: profile.dimensionAverages.scope, max: 10 }
                ].map((dim) => {
                  const pct = Math.round((dim.score / dim.max) * 100);
                  const color = pct >= 75 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#fb7185';
                  return (
                    <div key={dim.label} className="agy-card-nested">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12 }}>
                        <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{dim.label}</span>
                        <strong className="tabular-nums" style={{ color }}>{dim.score}/{dim.max}</strong>
                      </div>
                      <div className="agy-progress-track" style={{ height: 6 }}>
                        <div className="agy-progress-fill" style={{ width: `${pct}%`, background: color }} />
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 5 }}>{pct}% benchmark</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {profile.scoreTrend && profile.scoreTrend.length > 0 && (
            <div className="agy-card" style={{ marginBottom: 20 }}>
              <SectionHeader title="Prompt Quality Trajectory Over Time" subtitle="Daily average prompt score evolution" icon={<TrendingUp size={15} />} />
              <div style={{ height: 220, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={profile.scoreTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                    <XAxis dataKey="date" stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke={CHART_AXIS_STROKE} fontSize={11} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="avgScore" stroke="#34d399" strokeWidth={2.5} dot={{ r: 3.5, fill: '#34d399' }} name="Avg Score" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 18, marginBottom: 20 }}>
            <div className="agy-card">
              <SectionHeader title="Your Best Prompts (Reusable Templates)" icon={<Star size={15} />} />
              {(profile.bestPrompts || []).length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Prompts scoring 75+ will appear here as templates.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(profile.bestPrompts || []).map((p: any, idx: number) => (
                    <div key={idx} className="agy-card-nested">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span className="agy-badge" style={{ background: 'rgba(52, 211, 153, 0.14)', color: 'var(--accent-emerald)' }}>
                          {p.prompt_score}/100 • {p.category}
                        </span>
                        <button
                          onClick={() => {
                            if (vscode) vscode.postMessage({ command: 'copyToClipboard', text: p.prompt });
                          }}
                          className="agy-btn"
                          style={{ padding: '3px 9px', fontSize: 11 }}
                        >
                          <Copy size={11} /> Copy
                        </button>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-primary)', maxHeight: 72, overflow: 'hidden' }}>{p.prompt}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="agy-card">
              <SectionHeader title="Needs Improvement" icon={<AlertTriangle size={15} />} />
              {(profile.needsImprovementPrompts || []).length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No low-scoring prompts found.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(profile.needsImprovementPrompts || []).map((p: any, idx: number) => (
                    <div key={idx} className="agy-card-nested">
                      <div style={{ marginBottom: 6 }}>
                        <span className="agy-badge" style={{ background: 'rgba(251, 113, 133, 0.14)', color: 'var(--accent-rose)' }}>
                          {p.prompt_score}/100 • {p.category}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-primary)', marginBottom: 6 }}>"{p.prompt}"</div>
                      <div style={{ fontSize: 11.5, color: 'var(--accent-amber)' }}>
                        <strong>Missing:</strong> {p.missing_items || 'Specific technical context or criteria'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
            <div className="agy-card">
              <SectionHeader title="Identified Prompting Strengths" icon={<Award size={15} />} />
              <ul style={{ paddingLeft: 18, fontSize: 12.5, lineHeight: 1.8 }}>
                {(profile.strengths || []).map((s: string, idx: number) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="agy-card">
              <SectionHeader title="High-Impact Coaching Suggestions" icon={<Lightbulb size={15} />} />
              <ul style={{ paddingLeft: 18, fontSize: 12.5, lineHeight: 1.8 }}>
                {(profile.improvementAreas || []).map((ia: string, idx: number) => (
                  <li key={idx}>{ia}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB: WEEKLY REPORT */}
      {activeTab === 'report' && weeklyReport && (
        <div className="agy-card">
          <SectionHeader
            title="Weekly Antigravity Usage Intelligence Report"
            subtitle="Data-driven performance review, token burn rate analysis, and actionable prompt coaching"
            icon={<FileBarChart2 size={15} />}
            right={
              weeklyReport.sourceBreakdown && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <span className="agy-badge" style={{ background: 'rgba(251, 191, 36, 0.14)', color: 'var(--accent-amber)' }}>
                    CLI: {weeklyReport.sourceBreakdown.cliCount}
                  </span>
                  <span className="agy-badge" style={{ background: 'rgba(52, 211, 153, 0.14)', color: 'var(--accent-emerald)' }}>
                    App: {weeklyReport.sourceBreakdown.appCount}
                  </span>
                  <span className="agy-badge" style={{ background: 'rgba(56, 189, 248, 0.14)', color: 'var(--accent-cyan)' }}>
                    IDE: {weeklyReport.sourceBreakdown.ideCount}
                  </span>
                </div>
              )
            }
          />

          <div className="agy-kpi-grid" style={{ marginTop: 18 }}>
            <KpiCard
              label="Prompts Submitted"
              value={<span style={{ color: 'var(--text-primary)' }}>{weeklyReport.promptsCount}</span>}
              sublabel={
                weeklyReport.weekOverWeek ? (
                  <span style={{ color: weeklyReport.weekOverWeek.promptsDiff >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {weeklyReport.weekOverWeek.promptsDiff >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {Math.abs(weeklyReport.weekOverWeek.promptsDiff)}% vs previous week
                  </span>
                ) : (
                  'Current active window'
                )
              }
              accentColor="#38bdf8"
            />
            <KpiCard
              label="Tokens Consumed"
              value={weeklyReport.tokensCount.toLocaleString()}
              sublabel={
                weeklyReport.weekOverWeek ? (
                  <span style={{ color: weeklyReport.weekOverWeek.tokensDiff >= 0 ? 'var(--accent-amber)' : 'var(--accent-emerald)' }}>
                    {weeklyReport.weekOverWeek.tokensDiff >= 0 ? '↑' : '↓'} {Math.abs(weeklyReport.weekOverWeek.tokensDiff)}% volume change
                  </span>
                ) : (
                  'Input + output tokens'
                )
              }
              accentColor="#38bdf8"
            />
            <KpiCard
              label="Avg Prompt Quality"
              value={`${weeklyReport.avgPromptScore}/100`}
              sublabel={
                weeklyReport.weekOverWeek ? (
                  <span style={{ color: weeklyReport.weekOverWeek.scoreDiff >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                    {weeklyReport.weekOverWeek.scoreDiff >= 0 ? '+' : ''}{weeklyReport.weekOverWeek.scoreDiff} pts vs last week
                  </span>
                ) : (
                  'Across 7 transparent dimensions'
                )
              }
              accentColor="#34d399"
            />
            <KpiCard
              label="Conversations & Model"
              value={`${weeklyReport.sessionsCount} sessions`}
              sublabel={`Top: ${weeklyReport.mostUsedModel}`}
              accentColor="#a78bfa"
            />
          </div>

          {weeklyReport.topExpensivePrompts && weeklyReport.topExpensivePrompts.length > 0 && (
            <div className="agy-card-nested" style={{ marginTop: 20 }}>
              <SectionHeader title="Top 5 Most Token-Intensive Prompts This Week" icon={<Flame size={15} />} />
              <div className="agy-table-wrap">
                <table className="agy-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Prompt</th>
                      <th>Category</th>
                      <th>Tokens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyReport.topExpensivePrompts.map((ep: any, idx: number) => (
                      <tr key={idx}>
                        <td><SourceBadge source={ep.source} /></td>
                        <td style={{ maxWidth: 350, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>
                          {ep.prompt}
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{ep.category}</td>
                        <td style={{ fontWeight: 700, color: ep.tokens >= 30000 ? 'var(--accent-rose)' : 'var(--accent-amber)' }}>
                          {ep.tokens.toLocaleString()} tk
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {weeklyReport.lowestScoringPrompts && weeklyReport.lowestScoringPrompts.length > 0 && (
            <div className="agy-card-nested" style={{ marginTop: 18 }}>
              <SectionHeader title="Lowest-Scoring Prompts & Diagnostic Suggestions" icon={<AlertTriangle size={15} />} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {weeklyReport.lowestScoringPrompts.map((lp: any, idx: number) => (
                  <div key={idx} className="agy-card" style={{ padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 10 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        "{lp.prompt.slice(0, 100)}{lp.prompt.length > 100 ? '...' : ''}"
                      </span>
                      <ScorePill score={lp.score} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      <strong>Missing: </strong> {lp.missingItems}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--accent-emerald)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Lightbulb size={13} />
                      <span><strong>How to improve:</strong> {lp.suggestion}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: 22 }}>
            <SectionHeader title="Data-Backed Recommendations for Next Week" icon={<Target size={15} />} />
            <ul style={{ paddingLeft: 20, fontSize: 13, lineHeight: 1.9 }}>
              {weeklyReport.improvementAreas.map((ia: string, idx: number) => (
                <li key={idx} style={{ marginBottom: 6 }}>{ia}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
