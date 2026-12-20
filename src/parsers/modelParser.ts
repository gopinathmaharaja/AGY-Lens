export type ModelFamily = 'gemini' | 'claude' | 'gpt' | 'other';
export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface ModelInfo {
  id: string;
  name: string;
  family: ModelFamily;
  reasoningEffort?: ReasoningEffort;
  contextWindow: number;
  source?: 'cli' | 'usage' | 'inferred';
}

export class ModelParser {
  // Dynamic runtime registry populated from `agy models` and local transcripts
  private static dynamicModels: Map<string, ModelInfo> = new Map();

  // Baseline metadata for legacy/historical model IDs that may appear in older transcripts
  private static readonly LEGACY_METADATA: Record<string, { name: string; contextWindow: number }> = {
    'gemini-3.8-flash-high': { name: 'Gemini 3.8 Flash (High)', contextWindow: 1000000 },
    'gemini-3.8-flash-medium': { name: 'Gemini 3.8 Flash (Medium)', contextWindow: 1000000 },
    'gemini-3.8-flash-low': { name: 'Gemini 3.8 Flash (Low)', contextWindow: 1000000 },
    'gemini-3.7-flash-high': { name: 'Gemini 3.7 Flash (High)', contextWindow: 1000000 },
    'gemini-3.7-flash-medium': { name: 'Gemini 3.7 Flash (Medium)', contextWindow: 1000000 },
    'gemini-3.7-flash-low': { name: 'Gemini 3.7 Flash (Low)', contextWindow: 1000000 },
    'gemini-3.6-flash-high': { name: 'Gemini 3.6 Flash (High)', contextWindow: 1000000 },
    'gemini-3.1-pro-high': { name: 'Gemini 3.1 Pro (High)', contextWindow: 1000000 },
    'gemini-3.1-pro-low': { name: 'Gemini 3.1 Pro (Low)', contextWindow: 1000000 },
    'claude-sonnet-4-6': { name: 'Claude Sonnet 4.6 (Thinking)', contextWindow: 200000 },
    'claude-opus-4-6-thinking': { name: 'Claude Opus 4.6 (Thinking)', contextWindow: 200000 },
    'gpt-oss-120b-medium': { name: 'GPT-OSS 120B (Medium)', contextWindow: 128000 }
  };

  /**
   * Register dynamically discovered models (e.g. from `agy models` on the user's machine).
   */
  public static registerModels(models: ModelInfo[]): void {
    for (const model of models) {
      if (!model.id) continue;
      this.dynamicModels.set(model.id.toLowerCase(), model);
    }
  }

  public static clearRegisteredModels(): void {
    this.dynamicModels.clear();
  }

  public static getRegisteredModels(): ModelInfo[] {
    return Array.from(this.dynamicModels.values());
  }

  public static inferFamily(idOrName: string): ModelFamily {
    const lower = idOrName.toLowerCase();
    if (lower.includes('gemini')) return 'gemini';
    if (lower.includes('claude')) return 'claude';
    if (lower.includes('gpt') || lower.includes('o1') || lower.includes('o3') || lower.includes('o4')) return 'gpt';
    return 'other';
  }

  public static inferReasoningEffort(idOrName: string): ReasoningEffort | undefined {
    const lower = idOrName.toLowerCase();
    if (/\bxhigh\b|\(xhigh\)/.test(lower)) return 'xhigh';
    if (/\bmax\b|\(max\)/.test(lower)) return 'max';
    if (/\bhigh\b|\(high\)/.test(lower)) return 'high';
    if (/\bmedium\b|\(medium\)/.test(lower)) return 'medium';
    if (/\blow\b|\(low\)/.test(lower)) return 'low';
    return undefined;
  }

  public static inferContextWindow(idOrName: string): number {
    const family = this.inferFamily(idOrName);
    if (family === 'gemini') return 1000000;
    if (family === 'claude') return 200000;
    if (family === 'gpt') return 128000;
    return 128000;
  }

  /**
   * Formats an unknown kebab-case model ID (e.g. `gemini-4-hydrogen-high`) into a clean display label.
   */
  public static formatModelId(rawId: string): string {
    const clean = rawId.trim();
    if (!clean.includes('-') || clean.includes(' ')) {
      return clean;
    }

    const effortMatch = clean.match(/-(xhigh|high|medium|low|max|thinking)$/i);
    let base = clean;
    let suffix = '';
    if (effortMatch) {
      base = clean.slice(0, -effortMatch[0].length);
      const rawSuffix = effortMatch[1].toLowerCase();
      suffix = rawSuffix === 'xhigh' ? ' (XHigh)' : ` (${rawSuffix.charAt(0).toUpperCase() + rawSuffix.slice(1)})`;
    }

    const formattedBase = base
      .split('-')
      .map((part) => {
        if (/^(gpt|oss)$/i.test(part)) return part.toUpperCase();
        if (/^\d+o$/i.test(part)) return part.toLowerCase();
        if (/^\d+(\.\d+)?$/.test(part)) return part;
        if (/^\d+b$/i.test(part)) return part.toUpperCase();
        return part.charAt(0).toUpperCase() + part.slice(1);
      })
      .join(' ')
      .replace(/\bGPT (\d+(?:\.\d+)?o?)\b/g, 'GPT-$1');

    return `${formattedBase}${suffix}`;
  }

  public static inferModelInfo(rawIdOrName: string, source: 'cli' | 'usage' | 'inferred' = 'inferred'): ModelInfo {
    const clean = rawIdOrName.trim();
    const lower = clean.toLowerCase();

    const registered = this.dynamicModels.get(lower);
    if (registered) return registered;

    for (const info of this.dynamicModels.values()) {
      if (info.name.toLowerCase() === lower) {
        return info;
      }
    }

    const legacy = this.LEGACY_METADATA[lower];
    const name = legacy ? legacy.name : this.formatModelId(clean);
    const contextWindow = legacy ? legacy.contextWindow : this.inferContextWindow(clean);

    return {
      id: clean,
      name,
      family: this.inferFamily(clean),
      reasoningEffort: this.inferReasoningEffort(name),
      contextWindow,
      source
    };
  }

  public static normalizeModelName(rawModel?: string, fallbackModel?: string): string {
    if (!rawModel || !rawModel.trim()) {
      if (fallbackModel) return fallbackModel;
      const firstRegistered = this.dynamicModels.values().next().value as ModelInfo | undefined;
      return firstRegistered ? firstRegistered.name : 'Unknown';
    }

    const clean = rawModel.trim();
    const lower = clean.toLowerCase();

    // 1. Check dynamically discovered models from `agy models`
    const dyn = this.dynamicModels.get(lower);
    if (dyn) return dyn.name;

    for (const info of this.dynamicModels.values()) {
      if (info.name.toLowerCase() === lower) {
        return info.name;
      }
    }

    // 2. Check legacy metadata for historical transcripts
    if (this.LEGACY_METADATA[lower]) {
      return this.LEGACY_METADATA[lower].name;
    }
    for (const info of Object.values(this.LEGACY_METADATA)) {
      if (info.name.toLowerCase() === lower) {
        return info.name;
      }
    }

    // 3. Dynamically format any new model ID
    return this.formatModelId(clean);
  }

  public static getContextWindow(modelName: string): number {
    const clean = modelName.trim();
    const lower = clean.toLowerCase();

    const dyn = this.dynamicModels.get(lower);
    if (dyn) return dyn.contextWindow;

    for (const info of this.dynamicModels.values()) {
      if (info.name.toLowerCase() === lower) {
        return info.contextWindow;
      }
    }

    const legacy = this.LEGACY_METADATA[lower];
    if (legacy) return legacy.contextWindow;

    for (const val of Object.values(this.LEGACY_METADATA)) {
      if (val.name.toLowerCase() === lower) {
        return val.contextWindow;
      }
    }

    return this.inferContextWindow(clean);
  }

  public static parseAgyModelsOutput(output: string): ModelInfo[] {
    const models: ModelInfo[] = [];
    const lines = output.split(/\r?\n/);

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('Fetching')) continue;

      const parts = trimmed.split(/\t+|\s{2,}/);
      if (parts.length >= 2) {
        const id = parts[0].trim();
        const name = parts[1].trim();
        const modelInfo: ModelInfo = {
          id,
          name,
          family: this.inferFamily(id),
          reasoningEffort: this.inferReasoningEffort(name) || this.inferReasoningEffort(id),
          contextWindow: this.inferContextWindow(id),
          source: 'cli'
        };
        models.push(modelInfo);
      }
    }

    if (models.length > 0) {
      this.registerModels(models);
    }

    return models;
  }
}
