import { IDatabase } from '../database';
import { UsageSnapshotRecord, DailyUsageSummary, ModelUsageSummary } from '../../types/usage';
import {
  CostCalculator,
  CustomModelRate,
  DEFAULT_USD_TO_INR_RATE,
  PeriodCostSummary,
  AiProviderFamily
} from '../../services/costCalculator';

export interface CostCalcOptions {
  exchangeRate?: number;
  customRates?: Record<string, CustomModelRate>;
}

export interface ProviderUsageSummary {
  provider: AiProviderFamily;
  promptCount: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputUsd: number;
  outputUsd: number;
  totalUsd: number;
  totalInr: number;
  percentage: number;
}

export interface CategoryUsageSummary {
  category: string;
  promptCount: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  totalUsd: number;
  totalInr: number;
}

export interface CostForecastSummary {
  monthMode: 'rolling30' | 'calendar';
  daysElapsed: number;
  daysInMonth: number;
  daysRemaining: number;
  currentSpendUsd: number;
  currentSpendInr: number;
  dailyAvgUsd: number;
  dailyAvgInr: number;
  projectedMonthUsd: number;
  projectedMonthInr: number;
  trendPercent: number;
}

export class UsageRepository {
  constructor(private db: IDatabase) {}

  /**
   * Upsert a snapshot for a session.
   * Prevents creating duplicate rows every sync interval.
   */
  public upsertSnapshot(snapshot: UsageSnapshotRecord): void {
    this.db.run(
      `INSERT INTO usage_snapshots (
        session_id, source, snapshot_at, cumulative_input_tokens, cumulative_output_tokens, step_count, model
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        source = excluded.source,
        snapshot_at = excluded.snapshot_at,
        cumulative_input_tokens = excluded.cumulative_input_tokens,
        cumulative_output_tokens = excluded.cumulative_output_tokens,
        step_count = excluded.step_count,
        model = excluded.model`,
      [
        snapshot.session_id,
        snapshot.source || 'cli',
        snapshot.snapshot_at,
        snapshot.cumulative_input_tokens || 0,
        snapshot.cumulative_output_tokens || 0,
        snapshot.step_count || 0,
        snapshot.model || ''
      ]
    );
  }

  /**
   * Backward-compatible insert method: upserts snapshot per session.
   */
  public insert(usage: any): number | undefined {
    if (usage.session_id) {
      this.upsertSnapshot({
        session_id: usage.session_id,
        source: usage.source || 'cli',
        snapshot_at: usage.timestamp || new Date().toISOString(),
        cumulative_input_tokens: usage.input_tokens || 0,
        cumulative_output_tokens: usage.output_tokens || 0,
        step_count: usage.step_count || 0,
        model: usage.model || ''
      });
    }
    return 1;
  }

  private getEffectiveRate(costOptions?: CostCalcOptions): number {
    return costOptions?.exchangeRate && costOptions.exchangeRate > 0
      ? costOptions.exchangeRate
      : DEFAULT_USD_TO_INR_RATE;
  }

  /**
   * Aggregates real daily usage with per-model USD/INR cost calculation.
   * Prefers granular per-prompt data if available; falls back to session snapshots.
   */
  public getDailyUsage(days: number = 7, costOptions?: CostCalcOptions): DailyUsageSummary[] {
    const promptRows = this.db.all<any>(
      `SELECT
        substr(timestamp, 1, 10) as date,
        count(*) as requestCount,
        sum(estimated_input_tokens) as inputTokens,
        sum(estimated_output_tokens) as outputTokens,
        sum(estimated_input_tokens + estimated_output_tokens) as totalTokens,
        round(avg(estimated_input_tokens + estimated_output_tokens)) as avgTokensPerRequest,
        round(avg(prompt_score)) as avgPromptScore
      FROM prompts
      GROUP BY substr(timestamp, 1, 10)
      ORDER BY date DESC
      LIMIT ?`,
      [days]
    );

    const promptTokens = promptRows.reduce((sum, r) => sum + (r.totalTokens || 0), 0);
    if (promptTokens > 0) {
      // Calculate accurate per-day costs by joining prompts with sessions.model
      const costByDate = new Map<string, { inputUsd: number; outputUsd: number; totalUsd: number; totalInr: number }>();
      const promptModelRows = this.db.all<any>(
        `SELECT
          substr(p.timestamp, 1, 10) as date,
          COALESCE(NULLIF(s.model, ''), 'Unknown') as model,
          sum(p.estimated_input_tokens) as inputTokens,
          sum(p.estimated_output_tokens) as outputTokens
        FROM prompts p
        LEFT JOIN sessions s ON p.session_id = s.conversation_id
        GROUP BY substr(p.timestamp, 1, 10), COALESCE(NULLIF(s.model, ''), 'Unknown')`
      );

      for (const row of promptModelRows) {
        const c = CostCalculator.calculateCost(row.inputTokens || 0, row.outputTokens || 0, row.model, costOptions);
        const cur = costByDate.get(row.date) || { inputUsd: 0, outputUsd: 0, totalUsd: 0, totalInr: 0 };
        cur.inputUsd += c.inputUsd;
        cur.outputUsd += c.outputUsd;
        cur.totalUsd += c.totalUsd;
        cur.totalInr += c.totalInr;
        costByDate.set(row.date, cur);
      }

      return promptRows.map((r) => {
        const cost = costByDate.get(r.date) || { inputUsd: 0, outputUsd: 0, totalUsd: 0, totalInr: 0 };
        return {
          date: r.date,
          requestCount: r.requestCount || 0,
          inputTokens: r.inputTokens || 0,
          outputTokens: r.outputTokens || 0,
          cacheReadTokens: 0,
          totalTokens: r.totalTokens || 0,
          avgTokensPerRequest: r.avgTokensPerRequest || 0,
          avgContextPercentage: 0,
          avgPromptScore: r.avgPromptScore || 0,
          inputUsd: cost.inputUsd,
          outputUsd: cost.outputUsd,
          totalUsd: cost.totalUsd,
          totalInr: cost.totalInr
        };
      });
    }

    // Fallback to usage_snapshots if prompts table has no token data yet
    const snapshotRows = this.db.all<any>(
      `SELECT
        substr(snapshot_at, 1, 10) as date,
        count(*) as requestCount,
        sum(cumulative_input_tokens) as inputTokens,
        sum(cumulative_output_tokens) as outputTokens,
        sum(cumulative_input_tokens + cumulative_output_tokens) as totalTokens,
        round(avg(cumulative_input_tokens + cumulative_output_tokens)) as avgTokensPerRequest
      FROM usage_snapshots
      GROUP BY substr(snapshot_at, 1, 10)
      ORDER BY date DESC
      LIMIT ?`,
      [days]
    );

    const snapModelRows = this.db.all<any>(
      `SELECT
        substr(snapshot_at, 1, 10) as date,
        COALESCE(NULLIF(model, ''), 'Unknown') as model,
        sum(cumulative_input_tokens) as inputTokens,
        sum(cumulative_output_tokens) as outputTokens
      FROM usage_snapshots
      GROUP BY substr(snapshot_at, 1, 10), COALESCE(NULLIF(model, ''), 'Unknown')`
    );

    const snapCostByDate = new Map<string, { inputUsd: number; outputUsd: number; totalUsd: number; totalInr: number }>();
    for (const row of snapModelRows) {
      const c = CostCalculator.calculateCost(row.inputTokens || 0, row.outputTokens || 0, row.model, costOptions);
      const cur = snapCostByDate.get(row.date) || { inputUsd: 0, outputUsd: 0, totalUsd: 0, totalInr: 0 };
      cur.inputUsd += c.inputUsd;
      cur.outputUsd += c.outputUsd;
      cur.totalUsd += c.totalUsd;
      cur.totalInr += c.totalInr;
      snapCostByDate.set(row.date, cur);
    }

    return snapshotRows.map((r) => {
      const cost = snapCostByDate.get(r.date) || { inputUsd: 0, outputUsd: 0, totalUsd: 0, totalInr: 0 };
      return {
        date: r.date,
        requestCount: r.requestCount || 0,
        inputTokens: r.inputTokens || 0,
        outputTokens: r.outputTokens || 0,
        cacheReadTokens: 0,
        totalTokens: r.totalTokens || 0,
        avgTokensPerRequest: r.avgTokensPerRequest || 0,
        avgContextPercentage: 0,
        avgPromptScore: 0,
        inputUsd: cost.inputUsd,
        outputUsd: cost.outputUsd,
        totalUsd: cost.totalUsd,
        totalInr: cost.totalInr
      };
    });
  }

  /**
   * Model usage distribution from sessions table, enriched with provider & USD/INR cost.
   */
  public getModelUsage(costOptions?: CostCalcOptions): ModelUsageSummary[] {
    const totalRow = this.db.get<{ total: number }>('SELECT count(*) as total FROM sessions');
    const total = totalRow?.total || 1;

    const rows = this.db.all<any>(
      `SELECT
        CASE WHEN model IS NULL OR model = '' THEN 'Unknown' ELSE model END as model,
        count(*) as sessionCount,
        sum(total_estimated_input_tokens) as inputTokens,
        sum(total_estimated_output_tokens) as outputTokens
      FROM sessions
      GROUP BY model
      ORDER BY sessionCount DESC`
    );

    return rows.map((r) => {
      const inputTokens = r.inputTokens || 0;
      const outputTokens = r.outputTokens || 0;
      const cost = CostCalculator.calculateCost(inputTokens, outputTokens, r.model, costOptions);
      return {
        model: r.model,
        requestCount: r.sessionCount,
        percentage: Math.round((r.sessionCount / total) * 100),
        inputTokens,
        outputTokens,
        provider: cost.pricing.provider,
        inputUsd: cost.inputUsd,
        outputUsd: cost.outputUsd,
        totalUsd: cost.totalUsd,
        totalInr: cost.totalInr,
        inputPerMillion: cost.pricing.inputPerMillion,
        outputPerMillion: cost.pricing.outputPerMillion
      };
    });
  }

  /**
   * Aggregates token usage and costs grouped by AI provider family (Gemini, Claude, ChatGPT/OpenAI, etc.).
   */
  public getUsageByProvider(costOptions?: CostCalcOptions): ProviderUsageSummary[] {
    const promptRows = this.db.all<any>(
      `SELECT
        COALESCE(NULLIF(s.model, ''), 'Unknown') as model,
        count(*) as promptCount,
        sum(p.estimated_input_tokens) as inputTokens,
        sum(p.estimated_output_tokens) as outputTokens
      FROM prompts p
      LEFT JOIN sessions s ON p.session_id = s.conversation_id
      GROUP BY COALESCE(NULLIF(s.model, ''), 'Unknown')`
    );

    const hasPromptTokens = promptRows.some((r) => (r.inputTokens || 0) + (r.outputTokens || 0) > 0);
    const sourceRows = hasPromptTokens
      ? promptRows
      : this.db.all<any>(
          `SELECT
            COALESCE(NULLIF(model, ''), 'Unknown') as model,
            count(*) as promptCount,
            sum(cumulative_input_tokens) as inputTokens,
            sum(cumulative_output_tokens) as outputTokens
          FROM usage_snapshots
          GROUP BY COALESCE(NULLIF(model, ''), 'Unknown')`
        );

    const map = new Map<AiProviderFamily, ProviderUsageSummary>();
    let grandTotalTokens = 0;

    for (const row of sourceRows) {
      const inTk = row.inputTokens || 0;
      const outTk = row.outputTokens || 0;
      const cost = CostCalculator.calculateCost(inTk, outTk, row.model, costOptions);
      const prov = cost.pricing.provider;
      grandTotalTokens += inTk + outTk;

      const cur = map.get(prov) || {
        provider: prov,
        promptCount: 0,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        inputUsd: 0,
        outputUsd: 0,
        totalUsd: 0,
        totalInr: 0,
        percentage: 0
      };
      cur.promptCount += row.promptCount || 0;
      cur.inputTokens += inTk;
      cur.outputTokens += outTk;
      cur.totalTokens += inTk + outTk;
      cur.inputUsd += cost.inputUsd;
      cur.outputUsd += cost.outputUsd;
      cur.totalUsd += cost.totalUsd;
      cur.totalInr += cost.totalInr;
      map.set(prov, cur);
    }

    const result = Array.from(map.values()).map((entry) => ({
      ...entry,
      percentage: grandTotalTokens > 0 ? Math.round((entry.totalTokens / grandTotalTokens) * 100) : 0
    }));

    return result.sort((a, b) => b.totalTokens - a.totalTokens);
  }

  /**
   * Source usage breakdown: CLI vs App vs IDE vs Claude Code vs Codex CLI.
   */
  public getUsageBySource(): { source: string; promptCount: number; inputTokens: number; outputTokens: number; totalTokens: number }[] {
    const rows = this.db.all<any>(
      `SELECT
        source,
        count(*) as promptCount,
        sum(estimated_input_tokens) as inputTokens,
        sum(estimated_output_tokens) as outputTokens,
        sum(estimated_input_tokens + estimated_output_tokens) as totalTokens
      FROM prompts
      GROUP BY source
      ORDER BY promptCount DESC`
    );

    return rows.map((r) => ({
      source: r.source || 'cli',
      promptCount: r.promptCount || 0,
      inputTokens: r.inputTokens || 0,
      outputTokens: r.outputTokens || 0,
      totalTokens: r.totalTokens || 0
    }));
  }

  /**
   * Computes exact input/output tokens and USD/INR costs for a date filter.
   * Uses `>= sinceDate` (or `= exactDate` when exact=true), or all-time when omitted.
   */
  public getPeriodCostSummary(
    dateBound?: string,
    options?: { exact?: boolean; costOptions?: CostCalcOptions }
  ): PeriodCostSummary {
    const rate = this.getEffectiveRate(options?.costOptions);
    const wherePrompt = dateBound
      ? options?.exact
        ? 'WHERE substr(p.timestamp, 1, 10) = ?'
        : 'WHERE substr(p.timestamp, 1, 10) >= ?'
      : '';
    const params = dateBound ? [dateBound] : [];

    const promptRows = this.db.all<any>(
      `SELECT
        COALESCE(NULLIF(s.model, ''), 'Unknown') as model,
        count(*) as requests,
        sum(p.estimated_input_tokens) as inputTokens,
        sum(p.estimated_output_tokens) as outputTokens
      FROM prompts p
      LEFT JOIN sessions s ON p.session_id = s.conversation_id
      ${wherePrompt}
      GROUP BY COALESCE(NULLIF(s.model, ''), 'Unknown')`,
      params
    );

    const sumTokensFromRows = (rows: any[]) =>
      rows.reduce((sum, r) => sum + (r.inputTokens || 0) + (r.outputTokens || 0), 0);

    let activeRows = promptRows;
    if (sumTokensFromRows(promptRows) === 0) {
      const whereSnap = dateBound
        ? options?.exact
          ? 'WHERE substr(snapshot_at, 1, 10) = ?'
          : 'WHERE substr(snapshot_at, 1, 10) >= ?'
        : '';
      activeRows = this.db.all<any>(
        `SELECT
          COALESCE(NULLIF(model, ''), 'Unknown') as model,
          count(*) as requests,
          sum(cumulative_input_tokens) as inputTokens,
          sum(cumulative_output_tokens) as outputTokens
        FROM usage_snapshots
        ${whereSnap}
        GROUP BY COALESCE(NULLIF(model, ''), 'Unknown')`,
        params
      );
    }

    let requests = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let inputUsd = 0;
    let outputUsd = 0;

    for (const r of activeRows) {
      const inTk = r.inputTokens || 0;
      const outTk = r.outputTokens || 0;
      const cost = CostCalculator.calculateCost(inTk, outTk, r.model, options?.costOptions);
      requests += r.requests || 0;
      inputTokens += inTk;
      outputTokens += outTk;
      inputUsd += cost.inputUsd;
      outputUsd += cost.outputUsd;
    }

    const totalUsd = inputUsd + outputUsd;
    return {
      requests,
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      inputUsd,
      outputUsd,
      totalUsd,
      inputInr: inputUsd * rate,
      outputInr: outputUsd * rate,
      totalInr: totalUsd * rate
    };
  }

  public getTodayCostSummary(costOptions?: CostCalcOptions): PeriodCostSummary {
    const todayStr = new Date().toISOString().slice(0, 10);
    return this.getPeriodCostSummary(todayStr, { exact: true, costOptions });
  }

  public getWeekCostSummary(costOptions?: CostCalcOptions): PeriodCostSummary {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return this.getPeriodCostSummary(sevenDaysAgo, { exact: false, costOptions });
  }

  public getMonthCostSummary(costOptions?: CostCalcOptions): PeriodCostSummary {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return this.getPeriodCostSummary(thirtyDaysAgo, { exact: false, costOptions });
  }

  public getCalendarMonthCostSummary(costOptions?: CostCalcOptions): PeriodCostSummary {
    const now = new Date();
    const firstOfMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
    return this.getPeriodCostSummary(firstOfMonth, { exact: false, costOptions });
  }

  public getAllTimeCostSummary(costOptions?: CostCalcOptions): PeriodCostSummary {
    return this.getPeriodCostSummary(undefined, { costOptions });
  }

  /**
   * Computes daily burn rate, month-end cost projection, and 7-day-over-prior-7-day spend trend.
   */
  public getCostForecast(
    monthMode: 'rolling30' | 'calendar' = 'rolling30',
    costOptions?: CostCalcOptions
  ): CostForecastSummary {
    const rate = this.getEffectiveRate(costOptions);
    const now = new Date();
    const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
    const calendarElapsed = Math.max(1, now.getUTCDate());
    const daysRemaining = Math.max(0, daysInMonth - calendarElapsed);

    const summary =
      monthMode === 'calendar'
        ? this.getCalendarMonthCostSummary(costOptions)
        : this.getMonthCostSummary(costOptions);
    const daysElapsed = monthMode === 'calendar' ? calendarElapsed : 30;
    const dailyAvgUsd = summary.totalUsd / Math.max(1, daysElapsed);
    const projectedMonthUsd =
      monthMode === 'calendar'
        ? summary.totalUsd + dailyAvgUsd * daysRemaining
        : dailyAvgUsd * daysInMonth;

    // Trend: last 7 days vs prior 7 days using daily aggregates
    const last14 = this.getDailyUsage(14, costOptions);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recent7Usd = last14
      .filter((d) => d.date >= sevenDaysAgo)
      .reduce((sum, d) => sum + (d.totalUsd || 0), 0);
    const prev7Usd = last14
      .filter((d) => d.date >= fourteenDaysAgo && d.date < sevenDaysAgo)
      .reduce((sum, d) => sum + (d.totalUsd || 0), 0);
    const trendPercent =
      prev7Usd > 0 ? Math.round(((recent7Usd - prev7Usd) / prev7Usd) * 100) : 0;

    return {
      monthMode,
      daysElapsed,
      daysInMonth,
      daysRemaining,
      currentSpendUsd: summary.totalUsd,
      currentSpendInr: summary.totalUsd * rate,
      dailyAvgUsd,
      dailyAvgInr: dailyAvgUsd * rate,
      projectedMonthUsd,
      projectedMonthInr: projectedMonthUsd * rate,
      trendPercent
    };
  }

  public getTodaySummary(): { requests: number; tokens: number; avgContext: number } {
    const summary = this.getTodayCostSummary();
    return {
      requests: summary.requests,
      tokens: summary.totalTokens,
      avgContext: 0
    };
  }

  public getWeekSummary(): { requests: number; tokens: number } {
    const summary = this.getWeekCostSummary();
    return {
      requests: summary.requests,
      tokens: summary.totalTokens
    };
  }

  public getMonthSummary(): { requests: number; tokens: number } {
    const summary = this.getMonthCostSummary();
    return {
      requests: summary.requests,
      tokens: summary.totalTokens
    };
  }

  public getTokensByCategory(costOptions?: CostCalcOptions): CategoryUsageSummary[] {
    const rows = this.db.all<any>(
      `SELECT
        p.category,
        COALESCE(NULLIF(s.model, ''), 'Unknown') as model,
        count(*) as promptCount,
        sum(p.estimated_input_tokens) as inputTokens,
        sum(p.estimated_output_tokens) as outputTokens
      FROM prompts p
      LEFT JOIN sessions s ON p.session_id = s.conversation_id
      GROUP BY p.category, COALESCE(NULLIF(s.model, ''), 'Unknown')`
    );

    const catMap = new Map<string, CategoryUsageSummary>();
    for (const r of rows) {
      const cat = r.category || 'Other';
      const inTk = r.inputTokens || 0;
      const outTk = r.outputTokens || 0;
      const cost = CostCalculator.calculateCost(inTk, outTk, r.model, costOptions);
      const cur = catMap.get(cat) || {
        category: cat,
        promptCount: 0,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        totalUsd: 0,
        totalInr: 0
      };
      cur.promptCount += r.promptCount || 0;
      cur.inputTokens += inTk;
      cur.outputTokens += outTk;
      cur.totalTokens += inTk + outTk;
      cur.totalUsd += cost.totalUsd;
      cur.totalInr += cost.totalInr;
      catMap.set(cat, cur);
    }

    return Array.from(catMap.values()).sort((a, b) => b.totalTokens - a.totalTokens);
  }

  public getTotalTokens(): number {
    const row = this.db.get<{ total: number }>(
      'SELECT sum(estimated_input_tokens + estimated_output_tokens) as total FROM prompts'
    );
    if (row && row.total > 0) return row.total;

    const snapRow = this.db.get<{ total: number }>(
      'SELECT sum(cumulative_input_tokens + cumulative_output_tokens) as total FROM usage_snapshots'
    );
    return snapRow?.total || 0;
  }
}
