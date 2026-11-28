import { describe, it, expect } from 'vitest';
import { ModelParser } from '../../src/parsers/modelParser';
import { StatusParser } from '../../src/parsers/statusParser';
import { TranscriptParser } from '../../src/parsers/transcriptParser';
import { ModelRecommendationEngine } from '../../src/recommendations/modelRecommendation';

describe('ModelParser', () => {
  it('should normalize known and newly published Antigravity model IDs dynamically', () => {
    expect(ModelParser.normalizeModelName('gemini-4-hydrogen-xhigh')).toBe('Gemini 4 Hydrogen (XHigh)');
    expect(ModelParser.normalizeModelName('gemini-4-hydrogen-high')).toBe('Gemini 4 Hydrogen (High)');
    expect(ModelParser.normalizeModelName('gemini-4-hydrogen-medium')).toBe('Gemini 4 Hydrogen (Medium)');
    expect(ModelParser.normalizeModelName('gemini-4-hydrogen-low')).toBe('Gemini 4 Hydrogen (Low)');
    expect(ModelParser.normalizeModelName('gemini-3.8-flash-high')).toBe('Gemini 3.8 Flash (High)');
    expect(ModelParser.normalizeModelName('claude-sonnet-4-6')).toBe('Claude Sonnet 4.6 (Thinking)');
    // Dynamic formatting for unseen future models
    expect(ModelParser.normalizeModelName('gemini-5-ultra-xhigh')).toBe('Gemini 5 Ultra (XHigh)');
    expect(ModelParser.getContextWindow('gemini-5-ultra-xhigh')).toBe(1000000);
  });

  it('should parse output from agy models CLI command and register them dynamically', () => {
    ModelParser.clearRegisteredModels();
    const cliOutput = `
Fetching available models...
gemini-4-hydrogen-high\tGemini 4 Hydrogen (High)
gemini-4-hydrogen-xhigh\tGemini 4 Hydrogen (XHigh)
gemini-3.8-flash-high\tGemini 3.8 Flash (High)
claude-sonnet-4-6\tClaude Sonnet 4.6 (Thinking)
    `;
    const models = ModelParser.parseAgyModelsOutput(cliOutput);
    expect(models.length).toBe(4);
    expect(models[0].id).toBe('gemini-4-hydrogen-high');
    expect(models[0].name).toBe('Gemini 4 Hydrogen (High)');
    expect(models[0].family).toBe('gemini');
    expect(models[0].reasoningEffort).toBe('high');
    expect(models[1].id).toBe('gemini-4-hydrogen-xhigh');
    expect(models[1].reasoningEffort).toBe('xhigh');
    expect(models[1].contextWindow).toBe(1000000);
    expect(ModelParser.getRegisteredModels().length).toBe(4);
  });
});

describe('ModelRecommendationEngine', () => {
  it('should recommend dynamically from available local models and user usage', () => {
    const available = [
      'Gemini 4 Hydrogen (XHigh)',
      'Gemini 4 Hydrogen (Medium)',
      'Gemini 4 Hydrogen (Low)'
    ];

    const simpleRec = ModelRecommendationEngine.recommend({
      prompt: 'fix typo in readme',
      category: 'Documentation',
      availableModels: available
    });
    expect(simpleRec.taskComplexity).toBe('simple');
    expect(simpleRec.recommendedModel).toBe('Gemini 4 Hydrogen (Low)');

    const complexRec = ModelRecommendationEngine.recommend({
      prompt: 'Redesign the distributed concurrency algorithm to eliminate deadlocks',
      category: 'Architecture',
      availableModels: available,
      modelUsage: [
        { model: 'Gemini 4 Hydrogen (XHigh)', requestCount: 12, percentage: 60, inputTokens: 50000, outputTokens: 20000 }
      ]
    });
    expect(complexRec.taskComplexity).toBe('complex');
    expect(complexRec.recommendedModel).toBe('Gemini 4 Hydrogen (XHigh)');
    expect(complexRec.reasons.some((r) => r.includes('usage history'))).toBe(true);
  });
});

describe('StatusParser', () => {
  it('should format countdown strings correctly', () => {
    const future = new Date(Date.now() + 3 * 3600 * 1000 + 15 * 60 * 1000).toISOString();
    const formatted = StatusParser.formatCountdown(future);
    expect(formatted).toMatch(/03h 1[45]m/);
  });

  it('should normalize usage snapshot safely', () => {
    const snapshot = StatusParser.normalizeSnapshot({
      model: 'gemini-3.8-flash-high',
      contextTokens: 250000,
      contextWindow: 1000000
    });
    expect(snapshot.model).toBe('Gemini 3.8 Flash (High)');
    expect(snapshot.contextPercentage).toBe(25);
    expect(snapshot.agentState).toBe('IDLE');
  });
});

describe('TranscriptParser', () => {
  it('should extract cleaned user request and model setting changes from transcript lines', () => {
    const line = JSON.stringify({
      step_index: 0,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      status: 'DONE',
      created_at: '2026-10-02T14:46:30Z',
      content:
        '<USER_REQUEST>\nread the md plan and proceed with the implementation\n</USER_REQUEST>\n<USER_SETTINGS_CHANGE>\nThe user changed setting `Model Selection` from None to Gemini 3.8 Flash (High).\n</USER_SETTINGS_CHANGE>'
    });

    const parsed = TranscriptParser.parseJsonLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed?.cleanedUserPrompt).toBe('read the md plan and proceed with the implementation');
    expect(parsed?.detectedModel).toBe('Gemini 3.8 Flash (High)');
  });
});
