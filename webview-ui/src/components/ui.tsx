import React from 'react';
import { Bot, Code2, Monitor, Sparkles, Terminal } from 'lucide-react';
import { getProviderMeta } from '../utils/cost';

export const CHART_GRID_STROKE = 'rgba(148, 163, 184, 0.10)';
export const CHART_AXIS_STROKE = '#64748b';
export const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#1e293b',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: 10,
  color: '#f1f5f9',
  fontSize: 12,
  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)'
};

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  accentColor?: string;
  icon?: React.ReactNode;
}

export function KpiCard({ label, value, sublabel, accentColor = '#38bdf8', icon }: KpiCardProps) {
  return (
    <div className="agy-kpi-card">
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: `linear-gradient(90deg, ${accentColor}, transparent)`
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
          {label}
        </span>
        {icon && <span style={{ color: accentColor, opacity: 0.9, display: 'inline-flex' }}>{icon}</span>}
      </div>
      <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, color: accentColor, letterSpacing: '-0.02em', wordBreak: 'break-word' }}>
        {value}
      </div>
      {sublabel && (
        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6 }}>
          {sublabel}
        </div>
      )}
    </div>
  );
}

export function SourceBadge({ source }: { source?: string }) {
  const isIde = source === 'ide';
  const isApp = source === 'app';
  const isClaude = source === 'claude';
  const isCodex = source === 'codex';
  const bg = isIde
    ? 'rgba(56, 189, 248, 0.14)'
    : isApp
    ? 'rgba(52, 211, 153, 0.14)'
    : isClaude
    ? 'rgba(245, 158, 11, 0.14)'
    : isCodex
    ? 'rgba(16, 185, 129, 0.14)'
    : 'rgba(251, 191, 36, 0.14)';
  const color = isIde ? '#38bdf8' : isApp ? '#34d399' : isClaude ? '#f59e0b' : isCodex ? '#10b981' : '#fbbf24';
  const label = isIde ? 'IDE' : isApp ? 'App' : isClaude ? 'Claude' : isCodex ? 'Codex' : 'CLI';

  return (
    <span className="agy-badge" style={{ background: bg, color, border: `1px solid ${color}33` }}>
      {isIde ? <Code2 size={11} /> : isApp ? <Monitor size={11} /> : isClaude ? <Sparkles size={11} /> : isCodex ? <Bot size={11} /> : <Terminal size={11} />}
      {label}
    </span>
  );
}

export function ProviderBadge({ provider }: { provider?: string }) {
  const meta = getProviderMeta(provider);
  return (
    <span className="agy-badge" style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}33` }}>
      {meta.label}
    </span>
  );
}

export function ScorePill({ score }: { score: number }) {
  const color = score >= 75 ? '#34d399' : score >= 50 ? '#fbbf24' : '#fb7185';
  const bg = score >= 75 ? 'rgba(52, 211, 153, 0.14)' : score >= 50 ? 'rgba(251, 191, 36, 0.14)' : 'rgba(251, 113, 133, 0.14)';
  return (
    <span className="agy-badge tabular-nums" style={{ background: bg, color, border: `1px solid ${color}33` }}>
      {score}/100
    </span>
  );
}

export function SectionHeader({
  title,
  subtitle,
  icon,
  right
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {icon && (
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 7,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(56, 189, 248, 0.12)',
              color: 'var(--accent-cyan)',
              flexShrink: 0
            }}
          >
            {icon}
          </span>
        )}
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{subtitle}</div>}
        </div>
      </div>
      {right}
    </div>
  );
}
