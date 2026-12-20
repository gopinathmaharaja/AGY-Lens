import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ExternalAiCollector } from '../../src/collectors/externalAiCollector';

describe('ExternalAiCollector (Claude Code & OpenAI Codex)', () => {
  let tempDir: string;
  let claudeDir: string;
  let codexDir: string;

  beforeAll(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-ext-ai-'));
    claudeDir = path.join(tempDir, 'claude', 'projects', 'demo-proj');
    codexDir = path.join(tempDir, 'codex', 'sessions', '2026', '12');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.mkdirSync(codexDir, { recursive: true });

    // Fixture: Claude Code JSONL session
    const claudeLines = [
      JSON.stringify({
        type: 'user',
        sessionId: 'sess-claude-1',
        cwd: 'D:/Projects/Demo',
        timestamp: '2026-12-19T10:00:00Z',
        message: { role: 'user', content: 'Refactor auth middleware and add tests' }
      }),
      JSON.stringify({
        type: 'assistant',
        sessionId: 'sess-claude-1',
        timestamp: '2026-12-19T10:00:08Z',
        message: {
          role: 'assistant',
          model: 'claude-sonnet-4-6',
          content: [{ type: 'text', text: 'I refactored the middleware and added unit tests.' }],
          usage: { input_tokens: 1200, output_tokens: 450, cache_read_input_tokens: 300 }
        }
      })
    ];
    fs.writeFileSync(path.join(claudeDir, 'sess-claude-1.jsonl'), claudeLines.join('\n'), 'utf-8');

    // Fixture: OpenAI Codex JSONL session
    const codexLines = [
      JSON.stringify({
        type: 'session_meta',
        timestamp: '2026-12-19T11:00:00Z',
        payload: { id: 'sess-codex-1', cwd: 'D:/Projects/CodexApp', model: 'gpt-5' }
      }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-12-19T11:00:02Z',
        payload: { role: 'user', content: [{ type: 'input_text', text: 'Add rate limiting to Express API' }] }
      }),
      JSON.stringify({
        type: 'event_msg',
        timestamp: '2026-12-19T11:00:10Z',
        payload: {
          type: 'token_count',
          info: {
            total_token_usage: { input_tokens: 2400, output_tokens: 800 },
            last_token_usage: { input_tokens: 2400, output_tokens: 800 }
          }
        }
      })
    ];
    fs.writeFileSync(path.join(codexDir, 'sess-codex-1.jsonl'), codexLines.join('\n'), 'utf-8');
  });

  afterAll(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('parses local Claude Code session logs with reported tokens and model', () => {
    const collector = new ExternalAiCollector({
      claudeProjectsDir: path.join(tempDir, 'claude', 'projects'),
      codexSessionsDir: path.join(tempDir, 'codex', 'sessions')
    });

    const sessions = collector.collectClaudeSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].source).toBe('claude');
    expect(sessions[0].conversationId).toBe('claude-sess-claude-1');
    expect(sessions[0].model).toBe('Claude Sonnet 4.6 (Thinking)');
    expect(sessions[0].inputTokens).toBe(1500);
    expect(sessions[0].outputTokens).toBe(450);
    expect(sessions[0].prompts).toHaveLength(1);
    expect(sessions[0].prompts[0].prompt).toContain('Refactor auth middleware');
  });

  it('parses local OpenAI Codex session logs with reported token totals', () => {
    const collector = new ExternalAiCollector({
      claudeProjectsDir: path.join(tempDir, 'claude', 'projects'),
      codexSessionsDir: path.join(tempDir, 'codex', 'sessions')
    });

    const sessions = collector.collectCodexSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].source).toBe('codex');
    expect(sessions[0].conversationId).toBe('codex-sess-codex-1');
    expect(sessions[0].model).toBe('GPT-5');
    expect(sessions[0].inputTokens).toBe(2400);
    expect(sessions[0].outputTokens).toBe(800);
    expect(sessions[0].prompts).toHaveLength(1);
    expect(sessions[0].prompts[0].prompt).toContain('Add rate limiting');
  });
});
