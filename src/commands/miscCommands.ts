import * as vscode from 'vscode';
import { UsageRepository } from '../database/repositories/usageRepository';
import { AppDatabase } from '../database/database';
import { SettingsService } from '../services/settingsService';
import { CostCalculator } from '../services/costCalculator';

export async function openSettingsCommand(): Promise<void> {
  vscode.commands.executeCommand('workbench.action.openSettings', 'antigravity');
}

export function openLogsCommand(outputChannel: vscode.OutputChannel): void {
  outputChannel.show(true);
}

export async function resetLocalDataCommand(db: AppDatabase, refreshCallback: () => void): Promise<void> {
  const confirm = await vscode.window.showWarningMessage(
    'Are you sure you want to reset all local Antigravity usage and prompt history?',
    { modal: true },
    'Reset All Data'
  );

  if (confirm === 'Reset All Data') {
    db.exec(`
      DELETE FROM sessions;
      DELETE FROM prompts;
      DELETE FROM quota;
      DELETE FROM recommendations;
      DELETE FROM insights;
    `);
    try { db.exec('DELETE FROM usage_snapshots;'); } catch {}
    try { db.exec('DELETE FROM usage;'); } catch {}
    vscode.window.showInformationMessage('Local Antigravity analytics data has been cleared.');
    refreshCallback();
  }
}

export function showTodayUsageCommand(usageRepo: UsageRepository): void {
  const settings = SettingsService.getSettings();
  const costOpts = { exchangeRate: settings.cost.usdToInrRate, customRates: settings.cost.customRates };
  const cur = settings.cost.currency;
  const rate = settings.cost.usdToInrRate;
  const today = usageRepo.getTodayCostSummary(costOpts);
  const week = usageRepo.getWeekCostSummary(costOpts);
  const month = usageRepo.getMonthCostSummary(costOpts);
  const total = usageRepo.getAllTimeCostSummary(costOpts);
  vscode.window.showInformationMessage(
    `Today: ${today.totalTokens.toLocaleString()} tk (${CostCalculator.formatCurrency(today.totalUsd, cur, rate)}) | ` +
      `7d: ${week.totalTokens.toLocaleString()} tk (${CostCalculator.formatCurrency(week.totalUsd, cur, rate)}) | ` +
      `30d: ${month.totalTokens.toLocaleString()} tk (${CostCalculator.formatCurrency(month.totalUsd, cur, rate)}) | ` +
      `All-Time: ${total.totalTokens.toLocaleString()} tk (${CostCalculator.formatCurrency(total.totalUsd, cur, rate)})`
  );
}

export function showModelUsageCommand(usageRepo: UsageRepository): void {
  const settings = SettingsService.getSettings();
  const costOpts = { exchangeRate: settings.cost.usdToInrRate, customRates: settings.cost.customRates };
  const models = usageRepo.getModelUsage(costOpts);
  if (models.length === 0) {
    vscode.window.showInformationMessage('No model usage data recorded yet.');
    return;
  }
  const summary = models
    .map(
      (m) =>
        `${m.model}: ${m.requestCount} reqs (${m.percentage}%) • ${CostCalculator.formatCurrency(
          m.totalUsd || 0,
          settings.cost.currency,
          settings.cost.usdToInrRate
        )}`
    )
    .join(' | ');
  vscode.window.showInformationMessage(`Model Distribution: ${summary}`);
}
