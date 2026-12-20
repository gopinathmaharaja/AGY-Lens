import * as vscode from 'vscode';
import { CurrencyCode, CustomModelRate, DEFAULT_USD_TO_INR_RATE } from './costCalculator';

export interface ExtensionSettings {
  enabled: boolean;
  refreshInterval: number;
  retentionPeriodDays: number;
  privacy: {
    storePrompts: boolean;
    storeSourceCode: boolean;
    externalAiAnalysis: boolean;
    secretRedaction: boolean;
  };
  analytics: {
    promptScoring: boolean;
    modelRecommendations: boolean;
    conversationAnalysis: boolean;
    forecasting: boolean;
  };
  ui: {
    statusBar: boolean;
    notifications: boolean;
    contextWarningThreshold: number;
    contextCriticalThreshold: number;
  };
  ai: {
    provider: 'gemini' | 'openai' | 'claude' | 'ollama';
    model: string;
    ollamaEndpoint: string;
  };
  cost: {
    currency: CurrencyCode;
    usdToInrRate: number;
    monthMode: 'rolling30' | 'calendar';
    dailyBudgetUsd: number;
    monthlyBudgetUsd: number;
    customRates: Record<string, CustomModelRate>;
  };
  sources: {
    scanClaudeLogs: boolean;
    scanCodexLogs: boolean;
  };
}

export class SettingsService {
  private static readonly CONFIG_SECTION = 'antigravity';

  public static getSettings(): ExtensionSettings {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);

    return {
      enabled: config.get<boolean>('enableExtension', true),
      refreshInterval: config.get<number>('refreshInterval', 30),
      retentionPeriodDays: config.get<number>('retentionPeriodDays', 90),
      privacy: {
        storePrompts: config.get<boolean>('privacy.storePrompts', true),
        storeSourceCode: config.get<boolean>('privacy.storeSourceCode', false),
        externalAiAnalysis: config.get<boolean>('privacy.externalAiAnalysis', false),
        secretRedaction: config.get<boolean>('privacy.secretRedaction', true)
      },
      analytics: {
        promptScoring: config.get<boolean>('analytics.promptScoring', true),
        modelRecommendations: config.get<boolean>('analytics.modelRecommendations', true),
        conversationAnalysis: config.get<boolean>('analytics.conversationAnalysis', true),
        forecasting: config.get<boolean>('analytics.forecasting', true)
      },
      ui: {
        statusBar: config.get<boolean>('ui.statusBar', true),
        notifications: config.get<boolean>('ui.notifications', true),
        contextWarningThreshold: config.get<number>('ui.contextWarningThreshold', 80),
        contextCriticalThreshold: config.get<number>('ui.contextCriticalThreshold', 90)
      },
      ai: {
        provider: config.get<'gemini' | 'openai' | 'claude' | 'ollama'>('ai.provider', 'gemini'),
        model: config.get<string>('ai.model', 'gemini-4-hydrogen-medium'),
        ollamaEndpoint: config.get<string>('ai.ollamaEndpoint', 'http://localhost:11434')
      },
      cost: {
        currency: config.get<CurrencyCode>('cost.currency', 'USD') === 'INR' ? 'INR' : 'USD',
        usdToInrRate: Math.max(1, config.get<number>('cost.usdToInrRate', DEFAULT_USD_TO_INR_RATE)),
        monthMode: config.get<'rolling30' | 'calendar'>('cost.monthMode', 'rolling30') === 'calendar' ? 'calendar' : 'rolling30',
        dailyBudgetUsd: Math.max(0, config.get<number>('cost.dailyBudgetUsd', 0)),
        monthlyBudgetUsd: Math.max(0, config.get<number>('cost.monthlyBudgetUsd', 0)),
        customRates: config.get<Record<string, CustomModelRate>>('cost.customRates', {}) || {}
      },
      sources: {
        scanClaudeLogs: config.get<boolean>('sources.scanClaudeLogs', true),
        scanCodexLogs: config.get<boolean>('sources.scanCodexLogs', true)
      }
    };
  }

  public static async setCurrency(currency: CurrencyCode): Promise<void> {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    await config.update('cost.currency', currency, vscode.ConfigurationTarget.Global);
  }

  public static async setUsdToInrRate(rate: number): Promise<void> {
    if (!Number.isFinite(rate) || rate <= 0) return;
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    await config.update('cost.usdToInrRate', rate, vscode.ConfigurationTarget.Global);
  }

  public static async setBudgets(dailyUsd: number, monthlyUsd: number): Promise<void> {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    await config.update('cost.dailyBudgetUsd', Math.max(0, dailyUsd), vscode.ConfigurationTarget.Global);
    await config.update('cost.monthlyBudgetUsd', Math.max(0, monthlyUsd), vscode.ConfigurationTarget.Global);
  }

  public static async setMonthMode(mode: 'rolling30' | 'calendar'): Promise<void> {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    await config.update('cost.monthMode', mode, vscode.ConfigurationTarget.Global);
  }

  public static async setCustomModelRate(modelId: string, rate: CustomModelRate | null): Promise<void> {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    const current = { ...(config.get<Record<string, CustomModelRate>>('cost.customRates', {}) || {}) };
    if (rate === null) {
      delete current[modelId];
    } else {
      current[modelId] = {
        inputPerMillion: Math.max(0, rate.inputPerMillion),
        outputPerMillion: Math.max(0, rate.outputPerMillion)
      };
    }
    await config.update('cost.customRates', current, vscode.ConfigurationTarget.Global);
  }

  public static async resetCustomRates(): Promise<void> {
    const config = vscode.workspace.getConfiguration(this.CONFIG_SECTION);
    await config.update('cost.customRates', {}, vscode.ConfigurationTarget.Global);
  }

  public static async getApiKey(secretStorage: vscode.SecretStorage, provider: string): Promise<string | undefined> {
    return secretStorage.get(`antigravity.apikey.${provider}`);
  }

  public static async setApiKey(secretStorage: vscode.SecretStorage, provider: string, key: string): Promise<void> {
    await secretStorage.store(`antigravity.apikey.${provider}`, key);
  }
}
