import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { AntigravitySource } from '../types/usage';
import { ModelParser } from '../parsers/modelParser';

export interface ExternalPromptItem {
  prompt: string;
  timestamp: string;
  stepIndex: number;
  inputTokens: number;
  outputTokens: number;
  wordCount: number;
}

export interface ExternalSessionData {
  conversationId: string;
  source: AntigravitySource;
  workspace: string;
  model: string;
  startedAt: string;
  lastActiveAt: string;
  stepCount: number;
  inputTokens: number;
  outputTokens: number;
  prompts: ExternalPromptItem[];
}

export interface ExternalAiCollectorOptions {
  claudeProjectsDir?: string;
  codexSessionsDir?: string;
}

export class ExternalAiCollector {
  private claudeProjectsDir: string;
  private codexSessionsDir: string;

  constructor(options?: ExternalAiCollectorOptions) {
    const home = os.homedir();
    this.claudeProjectsDir = options?.claudeProjectsDir ?? path.join(home, '.claude', 'projects');
    this.codexSessionsDir = options?.codexSessionsDir ?? path.join(home, '.codex', 'sessions');
  }

  public isClaudeAvailable(): boolean {
    return fs.existsSync(this.claudeProjectsDir);
  }

  public isCodexAvailable(): boolean {
    return fs.existsSync(this.codexSessionsDir);
  }

  private findJsonlFiles(dir: string, maxFiles = 200): string[] {
    const results: string[] = [];
    if (!fs.existsSync(dir)) return results;

    const stack: string[] = [dir];
    while (stack.length > 0 && results.length < maxFiles) {
      const current = stack.pop()!;
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(current, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        const fullPath = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(fullPath);
        } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
          results.push(fullPath);
          if (results.length >= maxFiles) break;
        }
      }
    }

    return results;
  }

  private extractTextFromContent(content: any): string {
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part.text === 'string') return part.text;
          if (part && typeof part.input_text === 'string') return part.input_text;
          if (part && typeof part.output_text === 'string') return part.output_text;
          return '';
        })
        .filter(Boolean)
        .join('\n')
        .trim();
    }
    return '';
  }

  private estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.max(1, Math.round(text.length / 3.8));
  }

  public collectClaudeSessions(maxFiles = 200): ExternalSessionData[] {
    const files = this.findJsonlFiles(this.claudeProjectsDir, maxFiles);
    const sessions: ExternalSessionData[] = [];

    for (const file of files) {
      try {
        const parsed = this.parseClaudeJsonlFile(file);
        if (parsed && (parsed.prompts.length > 0 || parsed.inputTokens > 0 || parsed.outputTokens > 0)) {
          sessions.push(parsed);
        }
      } catch {
        // Skip unreadable or malformed session logs
      }
    }

    return sessions;
  }

  public parseClaudeJsonlFile(filePath: string): ExternalSessionData | null {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return null;

    const fallbackId = `claude-${path.basename(filePath, '.jsonl')}`;
    let conversationId = fallbackId;
    let workspace = '';
    let model = 'Claude Sonnet 4.6 (Thinking)';
    let startedAt = '';
    let lastActiveAt = '';
    let totalInput = 0;
    let totalOutput = 0;
    let stepCount = 0;
    const prompts: ExternalPromptItem[] = [];
    let currentPrompt: ExternalPromptItem | null = null;

    for (const line of lines) {
      let obj: any;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }

      stepCount++;
      const ts = typeof obj.timestamp === 'string' ? obj.timestamp : new Date().toISOString();
      if (!startedAt) startedAt = ts;
      lastActiveAt = ts;

      if (typeof obj.sessionId === 'string' && obj.sessionId.trim()) {
        conversationId = `claude-${obj.sessionId.trim()}`;
      }
      if (!workspace && typeof obj.cwd === 'string') {
        workspace = obj.cwd;
      }

      const msg = obj.message;
      if (msg && typeof msg.model === 'string' && msg.model.trim()) {
        model = ModelParser.normalizeModelName(msg.model.trim());
      }

      const isUser = obj.type === 'user' || msg?.role === 'user';
      const isAssistant = obj.type === 'assistant' || msg?.role === 'assistant';

      if (isUser && !obj.isMeta) {
        const text = this.extractTextFromContent(msg?.content ?? obj.content);
        // Ignore pure tool_result wrappers when creating prompt history items
        const isOnlyToolResult =
          Array.isArray(msg?.content) &&
          msg.content.length > 0 &&
          msg.content.every((c: any) => c && c.type === 'tool_result');

        if (text && !isOnlyToolResult) {
          const estIn = this.estimateTokens(text);
          currentPrompt = {
            prompt: text,
            timestamp: ts,
            stepIndex: prompts.length,
            inputTokens: estIn,
            outputTokens: 0,
            wordCount: text.split(/\s+/).filter(Boolean).length
          };
          prompts.push(currentPrompt);
        }
      }

      if (isAssistant) {
        const usage = msg?.usage;
        const reportedIn =
          usage && typeof usage.input_tokens === 'number'
            ? usage.input_tokens +
              (typeof usage.cache_read_input_tokens === 'number' ? usage.cache_read_input_tokens : 0) +
              (typeof usage.cache_creation_input_tokens === 'number' ? usage.cache_creation_input_tokens : 0)
            : 0;
        const reportedOut = usage && typeof usage.output_tokens === 'number' ? usage.output_tokens : 0;

        if (reportedIn > 0 || reportedOut > 0) {
          totalInput += reportedIn;
          totalOutput += reportedOut;
          if (currentPrompt) {
            // Use reported input only if it is the first usage attached to this prompt, or accumulate turns
            currentPrompt.inputTokens = reportedIn > currentPrompt.inputTokens ? reportedIn : currentPrompt.inputTokens + reportedIn;
            currentPrompt.outputTokens += reportedOut;
          }
        } else {
          const text = this.extractTextFromContent(msg?.content ?? obj.content);
          const estOut = this.estimateTokens(text);
          totalOutput += estOut;
          if (currentPrompt) {
            currentPrompt.outputTokens += estOut;
          }
        }
      }
    }

    // If no assistant usage reported, derive session input from prompt totals
    if (totalInput === 0 && prompts.length > 0) {
      totalInput = prompts.reduce((sum, p) => sum + p.inputTokens, 0);
    }

    return {
      conversationId,
      source: 'claude',
      workspace,
      model,
      startedAt: startedAt || new Date().toISOString(),
      lastActiveAt: lastActiveAt || startedAt || new Date().toISOString(),
      stepCount,
      inputTokens: totalInput,
      outputTokens: totalOutput,
      prompts
    };
  }

  public collectCodexSessions(maxFiles = 200): ExternalSessionData[] {
    const files = this.findJsonlFiles(this.codexSessionsDir, maxFiles);
    const sessions: ExternalSessionData[] = [];

    for (const file of files) {
      try {
        const parsed = this.parseCodexJsonlFile(file);
        if (parsed && (parsed.prompts.length > 0 || parsed.inputTokens > 0 || parsed.outputTokens > 0)) {
          sessions.push(parsed);
        }
      } catch {
        // Skip unreadable or malformed session logs
      }
    }

    return sessions;
  }

  public parseCodexJsonlFile(filePath: string): ExternalSessionData | null {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return null;

    let conversationId = `codex-${path.basename(filePath, '.jsonl')}`;
    let workspace = '';
    let model = 'GPT-5';
    let startedAt = '';
    let lastActiveAt = '';
    let totalInput = 0;
    let totalOutput = 0;
    let stepCount = 0;
    const prompts: ExternalPromptItem[] = [];
    let currentPrompt: ExternalPromptItem | null = null;
    let sawReportedTotals = false;

    for (const line of lines) {
      let obj: any;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }

      stepCount++;
      const ts = typeof obj.timestamp === 'string' ? obj.timestamp : new Date().toISOString();
      if (!startedAt) startedAt = ts;
      lastActiveAt = ts;

      const payload = obj.payload || {};

      if (obj.type === 'session_meta') {
        if (typeof payload.id === 'string' && payload.id.trim()) {
          conversationId = `codex-${payload.id.trim()}`;
        }
        if (typeof payload.cwd === 'string') {
          workspace = payload.cwd;
        }
        if (typeof payload.model === 'string' && payload.model.trim()) {
          model = ModelParser.normalizeModelName(payload.model.trim());
        }
        continue;
      }

      if (obj.type === 'turn_context' && typeof payload.model === 'string' && payload.model.trim()) {
        model = ModelParser.normalizeModelName(payload.model.trim());
        continue;
      }

      if (obj.type === 'event_msg' && payload.type === 'token_count' && payload.info) {
        const totals = payload.info.total_token_usage;
        const last = payload.info.last_token_usage;
        if (totals && (typeof totals.input_tokens === 'number' || typeof totals.output_tokens === 'number')) {
          totalInput = totals.input_tokens || 0;
          totalOutput = totals.output_tokens || 0;
          sawReportedTotals = true;
        }
        if (last && currentPrompt) {
          currentPrompt.inputTokens = last.input_tokens || currentPrompt.inputTokens;
          currentPrompt.outputTokens += last.output_tokens || 0;
        }
        continue;
      }

      if (obj.type === 'response_item' || obj.type === 'message') {
        const role = payload.role ?? obj.role;
        const text = this.extractTextFromContent(payload.content ?? obj.content);
        if (!text) continue;

        if (role === 'user') {
          const estIn = this.estimateTokens(text);
          currentPrompt = {
            prompt: text,
            timestamp: ts,
            stepIndex: prompts.length,
            inputTokens: estIn,
            outputTokens: 0,
            wordCount: text.split(/\s+/).filter(Boolean).length
          };
          prompts.push(currentPrompt);
          if (!sawReportedTotals) totalInput += estIn;
        } else if (role === 'assistant' && !sawReportedTotals) {
          const estOut = this.estimateTokens(text);
          totalOutput += estOut;
          if (currentPrompt) {
            currentPrompt.outputTokens += estOut;
          }
        }
      }
    }

    return {
      conversationId,
      source: 'codex',
      workspace,
      model,
      startedAt: startedAt || new Date().toISOString(),
      lastActiveAt: lastActiveAt || startedAt || new Date().toISOString(),
      stepCount,
      inputTokens: totalInput,
      outputTokens: totalOutput,
      prompts
    };
  }

  public collectAllExternalSessions(maxFilesPerSource = 200): ExternalSessionData[] {
    return [
      ...this.collectClaudeSessions(maxFilesPerSource),
      ...this.collectCodexSessions(maxFilesPerSource)
    ];
  }
}
