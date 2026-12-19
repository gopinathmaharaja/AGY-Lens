import * as fs from 'fs';
import { PromptRepository } from '../database/repositories/promptRepository';
import { UsageRepository } from '../database/repositories/usageRepository';
import { SessionRepository } from '../database/repositories/sessionRepository';
import { SecretRedactor } from './secretRedactor';
import { CostCalculator, CurrencyCode, CustomModelRate, DEFAULT_USD_TO_INR_RATE } from './costCalculator';

export interface ExportCostOptions {
  currency?: CurrencyCode;
  exchangeRate?: number;
  customRates?: Record<string, CustomModelRate>;
}

export interface ExportDataPayload {
  version: string;
  exportedAt: string;
  costSummary?: {
    currency: CurrencyCode;
    usdToInrRate: number;
    today: any;
    week: any;
    month: any;
    allTime: any;
  };
  sessions: any[];
  prompts: any[];
  usage: any[];
}

export class ExportService {
  constructor(
    private sessionRepo: SessionRepository,
    private promptRepo: PromptRepository,
    private usageRepo: UsageRepository
  ) {}

  public async exportToJson(
    outputPath: string,
    options: { includePrompts: boolean; redactSecrets: boolean } = { includePrompts: true, redactSecrets: true },
    costOptions?: ExportCostOptions
  ): Promise<void> {
    const rate = costOptions?.exchangeRate || DEFAULT_USD_TO_INR_RATE;
    const currency: CurrencyCode = costOptions?.currency || 'USD';
    const calcOpts = { exchangeRate: rate, customRates: costOptions?.customRates };

    const sessions = this.sessionRepo.getRecent(1000);
    let prompts = options.includePrompts ? this.promptRepo.getRecent(5000) : [];
    const usage = this.usageRepo.getDailyUsage(365, calcOpts);

    if (options.redactSecrets && options.includePrompts) {
      prompts = prompts.map((p) => ({
        ...p,
        prompt: SecretRedactor.redact(p.prompt).redactedText
      }));
    }

    const payload: ExportDataPayload = {
      version: '1.1',
      exportedAt: new Date().toISOString(),
      costSummary: {
        currency,
        usdToInrRate: rate,
        today: this.usageRepo.getTodayCostSummary(calcOpts),
        week: this.usageRepo.getWeekCostSummary(calcOpts),
        month: this.usageRepo.getMonthCostSummary(calcOpts),
        allTime: this.usageRepo.getAllTimeCostSummary(calcOpts)
      },
      sessions,
      prompts,
      usage
    };

    fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2), 'utf-8');
  }

  public async exportToCsv(outputPath: string, costOptions?: ExportCostOptions): Promise<void> {
    const rate = costOptions?.exchangeRate || DEFAULT_USD_TO_INR_RATE;
    const calcOpts = { exchangeRate: rate, customRates: costOptions?.customRates };
    const prompts = this.promptRepo.getRecent(10000);
    const sessions = this.sessionRepo.getRecent(1000);
    const sessionMap = new Map<string, { model: string; workspace: string }>();
    for (const s of sessions) {
      sessionMap.set(s.conversation_id, { model: s.model || '', workspace: s.workspace || '' });
    }

    const headers = [
      'timestamp',
      'source',
      'prompt',
      'category',
      'score',
      'input_tokens',
      'output_tokens',
      'total_tokens',
      'cost_usd',
      'cost_inr',
      'model',
      'workspace'
    ];
    const lines = [headers.join(',')];

    for (const p of prompts) {
      const meta = sessionMap.get(p.session_id || '') || { model: '', workspace: '' };
      const safePrompt = '"' + (p.prompt || '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
      const safeWorkspace = '"' + (meta.workspace || '').replace(/"/g, '""') + '"';
      const inputTk = p.estimated_input_tokens || 0;
      const outputTk = p.estimated_output_tokens || 0;
      const totalTk = inputTk + outputTk;
      const cost = CostCalculator.calculateCost(inputTk, outputTk, meta.model, calcOpts);

      lines.push(
        [
          p.timestamp || '',
          p.source || 'cli',
          safePrompt,
          p.category || 'Other',
          p.prompt_score || 0,
          inputTk,
          outputTk,
          totalTk,
          cost.totalUsd.toFixed(6),
          cost.totalInr.toFixed(4),
          meta.model,
          safeWorkspace
        ].join(',')
      );
    }

    fs.writeFileSync(outputPath, lines.join('\n'), 'utf-8');
  }

  public async exportToMarkdown(outputPath: string, costOptions?: ExportCostOptions): Promise<void> {
    const rate = costOptions?.exchangeRate || DEFAULT_USD_TO_INR_RATE;
    const calcOpts = { exchangeRate: rate, customRates: costOptions?.customRates };

    const todayCost = this.usageRepo.getTodayCostSummary(calcOpts);
    const weekCost = this.usageRepo.getWeekCostSummary(calcOpts);
    const monthCost = this.usageRepo.getMonthCostSummary(calcOpts);
    const totalCost = this.usageRepo.getAllTimeCostSummary(calcOpts);
    const dailyUsage = this.usageRepo.getDailyUsage(14, calcOpts);
    const modelUsage = this.usageRepo.getModelUsage(calcOpts);
    const providerUsage = this.usageRepo.getUsageByProvider(calcOpts);
    const usageBySource = this.usageRepo.getUsageBySource();
    const expensivePrompts = this.promptRepo.getExpensivePrompts(20000, 5);

    const fmtPair = (usd: number) =>
      `${CostCalculator.formatCurrency(usd, 'USD', rate)} (${CostCalculator.formatCurrency(usd, 'INR', rate)})`;

    let md = `# Antigravity Usage Intelligence Report\n\n`;
    md += `*Generated: ${new Date().toLocaleString()} | FX Rate: 1 USD = ₹${rate}*\n\n`;
    md += `## 1. Executive Summary\n\n`;
    md += `| Period | Prompts | Input Tokens | Output Tokens | Total Tokens | Est. Cost (USD / INR) |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
    md += `| **Today** | ${todayCost.requests} | ${todayCost.inputTokens.toLocaleString()} | ${todayCost.outputTokens.toLocaleString()} | **${todayCost.totalTokens.toLocaleString()}** | ${fmtPair(todayCost.totalUsd)} |\n`;
    md += `| **Last 7 Days** | ${weekCost.requests} | ${weekCost.inputTokens.toLocaleString()} | ${weekCost.outputTokens.toLocaleString()} | **${weekCost.totalTokens.toLocaleString()}** | ${fmtPair(weekCost.totalUsd)} |\n`;
    md += `| **Last 30 Days** | ${monthCost.requests} | ${monthCost.inputTokens.toLocaleString()} | ${monthCost.outputTokens.toLocaleString()} | **${monthCost.totalTokens.toLocaleString()}** | ${fmtPair(monthCost.totalUsd)} |\n`;
    md += `| **All-Time Total** | ${totalCost.requests} | ${totalCost.inputTokens.toLocaleString()} | ${totalCost.outputTokens.toLocaleString()} | **${totalCost.totalTokens.toLocaleString()}** | ${fmtPair(totalCost.totalUsd)} |\n\n`;
    md += `- **Average Prompt Score:** ${this.promptRepo.getAverageScore()}/100\n\n`;

    md += `## 2. Multi-Source Distribution\n\n`;
    md += `| Source | Prompts | Input Tokens | Output Tokens | Total Tokens |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- |\n`;
    for (const s of usageBySource) {
      const label =
        s.source === 'ide'
          ? 'IDE'
          : s.source === 'app'
          ? 'Desktop App'
          : s.source === 'claude'
          ? 'Claude Code'
          : s.source === 'codex'
          ? 'OpenAI Codex / ChatGPT'
          : 'Terminal CLI';
      md += `| ${label} | ${s.promptCount} | ${s.inputTokens.toLocaleString()} | ${s.outputTokens.toLocaleString()} | **${s.totalTokens.toLocaleString()}** |\n`;
    }

    if (providerUsage.length > 0) {
      md += `\n## 3. AI Provider Cost Breakdown\n\n`;
      md += `| Provider | Prompts | Input Tokens | Output Tokens | Est. Cost (USD / INR) |\n`;
      md += `| :--- | :--- | :--- | :--- | :--- |\n`;
      for (const p of providerUsage) {
        md += `| ${p.provider.toUpperCase()} | ${p.promptCount} | ${p.inputTokens.toLocaleString()} | ${p.outputTokens.toLocaleString()} | ${fmtPair(p.totalUsd)} |\n`;
      }
    }

    md += `\n## 4. Models Usage\n\n`;
    md += `| Model | Requests | Percentage | Input Tokens | Output Tokens | Est. Cost (USD / INR) |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
    for (const m of modelUsage) {
      md += `| ${m.model} | ${m.requestCount} | ${m.percentage}% | ${m.inputTokens.toLocaleString()} | ${m.outputTokens.toLocaleString()} | ${fmtPair(m.totalUsd || 0)} |\n`;
    }

    if (expensivePrompts.length > 0) {
      md += `\n## 5. Top Token-Heavy Invocations\n\n`;
      md += `| Source | Prompt (Excerpt) | Category | Est. Tokens |\n`;
      md += `| :--- | :--- | :--- | :--- |\n`;
      for (const p of expensivePrompts) {
        const total = (p.estimated_input_tokens || 0) + (p.estimated_output_tokens || 0);
        const excerpt = p.prompt.length > 60 ? p.prompt.slice(0, 57) + '...' : p.prompt;
        md += `| ${p.source?.toUpperCase() || 'CLI'} | ${excerpt.replace(/\|/g, '\\|')} | ${p.category} | **${total.toLocaleString()} tk** |\n`;
      }
    }

    md += `\n## 6. Daily Usage (Last 14 Days)\n\n`;
    md += `| Date | Prompts | Input Tokens | Output Tokens | Total Tokens | Est. Cost (USD / INR) |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
    for (const d of dailyUsage) {
      md += `| ${d.date} | ${d.requestCount} | ${d.inputTokens.toLocaleString()} | ${d.outputTokens.toLocaleString()} | **${d.totalTokens.toLocaleString()}** | ${fmtPair(d.totalUsd || 0)} |\n`;
    }

    fs.writeFileSync(outputPath, md, 'utf-8');
  }

  public async importFromJson(inputPath: string): Promise<{ sessionsImported: number; promptsImported: number }> {
    const raw = fs.readFileSync(inputPath, 'utf-8');
    const data: ExportDataPayload = JSON.parse(raw);

    let sessionsCount = 0;
    let promptsCount = 0;

    if (Array.isArray(data.sessions)) {
      for (const s of data.sessions) {
        this.sessionRepo.upsert(s);
        sessionsCount++;
      }
    }

    if (Array.isArray(data.prompts)) {
      for (const p of data.prompts) {
        this.promptRepo.insert(p);
        promptsCount++;
      }
    }

    return { sessionsImported: sessionsCount, promptsImported: promptsCount };
  }
}
