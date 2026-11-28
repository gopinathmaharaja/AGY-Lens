import { ModelInfo, ModelParser } from '../parsers/modelParser';
import { ModelRecommendation, ModelUsageSummary, PromptCategory } from '../types/usage';

export interface ModelRecommendationInput {
  prompt: string;
  category: PromptCategory;
  contextTokens?: number;
  availableModels?: Array<string | ModelInfo>;
  modelUsage?: ModelUsageSummary[];
}

export class ModelRecommendationEngine {
  /**
   * Recommends the best model dynamically from the user's available models
   * on their machine (`agy models`) and their historical model usage.
   */
  public static recommend(input: ModelRecommendationInput): ModelRecommendation {
    const {
      prompt,
      category,
      contextTokens = 0,
      availableModels = [],
      modelUsage = []
    } = input;
    const lower = prompt.toLowerCase();
    const wordCount = prompt.split(/\s+/).filter(Boolean).length;

    // 1. Detect task complexity (0..10)
    let complexityScore = 0;
    const reasons: string[] = [];

    if (['Architecture', 'Planning', 'Code Review'].includes(category)) {
      complexityScore += 4;
      reasons.push(`Task type is ${category}, which typically demands high-level structural reasoning.`);
    } else if (['Debugging', 'Refactoring'].includes(category)) {
      complexityScore += 3;
      reasons.push(`${category} requires tracing dependencies and verifying edge cases.`);
    } else if (['Documentation', 'Learning', 'Research'].includes(category)) {
      complexityScore += 1;
      reasons.push('Informational or explanatory task with standard complexity.');
    } else {
      complexityScore += 2;
    }

    if (/\b(migrate|redesign|algorithm|concurrency|race condition|deadlock|security|crypto|memory leak)\b/i.test(lower)) {
      complexityScore += 3;
      reasons.push('Contains deep algorithmic, concurrency, or architectural requirements.');
    }

    if (contextTokens > 500000) {
      complexityScore += 2;
      reasons.push(`Large context (${Math.round(contextTokens / 1000)}k tokens) requires large-window coherence.`);
    } else if (contextTokens > 150000) {
      complexityScore += 1;
    }

    if (/\b(rename|typo|format|quick test|one line|simple regex|comment)\b/i.test(lower) && wordCount < 20) {
      complexityScore = Math.max(1, complexityScore - 4);
      reasons.push('Small scope and simple transformation.');
    }

    const taskComplexity: 'simple' | 'moderate' | 'complex' =
      complexityScore >= 6 ? 'complex' : complexityScore <= 3 ? 'simple' : 'moderate';

    // 2. Build candidate pool dynamically from availableModels + user's modelUsage
    const candidateMap = new Map<string, ModelInfo>();
    for (const m of availableModels) {
      const info = typeof m === 'string' ? ModelParser.inferModelInfo(m, 'cli') : m;
      candidateMap.set(info.name.toLowerCase(), info);
    }
    for (const u of modelUsage) {
      if (!u.model || u.model === 'Unknown') continue;
      const info = ModelParser.inferModelInfo(u.model, 'usage');
      if (!candidateMap.has(info.name.toLowerCase())) {
        candidateMap.set(info.name.toLowerCase(), info);
      }
    }

    const candidates = Array.from(candidateMap.values());
    if (candidates.length === 0) {
      return {
        recommendedModel: 'No local models detected',
        alternativeModels: [],
        confidence: 50,
        reasons: [
          ...reasons,
          'Run "agy models" or sync a session so recommendations can match your installed models and usage.'
        ],
        taskComplexity
      };
    }

    // Map user usage share by normalized model name
    const usageByName = new Map<string, ModelUsageSummary>();
    for (const u of modelUsage) {
      if (!u.model) continue;
      const norm = ModelParser.normalizeModelName(u.model).toLowerCase();
      usageByName.set(norm, u);
    }

    // 3. Score every candidate dynamically
    const scored = candidates.map((model) => {
      let score = 0;
      const nameLower = model.name.toLowerCase();
      const effort = model.reasoningEffort;

      // Context window suitability
      if (contextTokens > 0 && model.contextWindow < contextTokens) {
        score -= 100; // Cannot fit active context
      } else if (model.contextWindow >= 1000000 && contextTokens > 150000) {
        score += 20;
      }

      // Capability match for task complexity
      if (taskComplexity === 'complex') {
        if (effort === 'xhigh' || effort === 'max') score += 45;
        else if (effort === 'high' || nameLower.includes('opus') || nameLower.includes('pro')) score += 35;
        else if (nameLower.includes('thinking') || nameLower.includes('sonnet')) score += 25;
        else if (effort === 'medium') score += 15;
        else score += 5;
      } else if (taskComplexity === 'simple') {
        if (effort === 'low') score += 40;
        else if (effort === 'medium' || nameLower.includes('flash')) score += 30;
        else if (effort === 'high') score += 15;
        else score += 5;
      } else {
        if (effort === 'medium') score += 40;
        else if (effort === 'high' || nameLower.includes('sonnet')) score += 32;
        else if (effort === 'low') score += 20;
        else score += 10;
      }

      // Prefer models available via local CLI over historical-only models
      if (model.source === 'cli') {
        score += 10;
      }

      // Usage affinity bonus: reward models the user actually relies on
      const usage = usageByName.get(nameLower);
      if (usage && usage.percentage > 0) {
        score += Math.min(15, Math.round(usage.percentage / 5));
      }

      return { model, score, usage };
    });

    scored.sort((a, b) => b.score - a.score);

    const best = scored[0];
    const alternatives = scored.slice(1, 3).map((s) => s.model.name);

    const confidence =
      taskComplexity === 'complex'
        ? Math.min(95, 70 + complexityScore * 3)
        : taskComplexity === 'simple'
        ? 88
        : 80;

    if (best.usage && best.usage.requestCount > 0) {
      reasons.push(
        `Aligned with your usage history (${best.usage.requestCount} session${best.usage.requestCount === 1 ? '' : 's'}, ${best.usage.percentage}% share).`
      );
    } else if (best.model.source === 'cli') {
      reasons.push('Selected dynamically from models available on your computer.');
    }

    return {
      recommendedModel: best.model.name,
      alternativeModels: alternatives,
      confidence,
      reasons,
      taskComplexity
    };
  }
}
