import React from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  Settings,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import type { AppTab, YearText } from '../types/dailyText';
import type { ReadingStats } from '../utils/streak';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenWakeMode: () => void;
  isOnline: boolean;
  stats: ReadingStats;
  yearText: YearText;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Leitura de Hoje', shortLabel: 'Hoje', icon: BookOpen },
  { id: 'calendar', label: 'Calendário 2027', shortLabel: 'Calendário', icon: CalendarDays },
  { id: 'saved', label: 'Favoritos e Notas', shortLabel: 'Salvos', icon: Bookmark },
  { id: 'settings', label: 'Ajustes', shortLabel: 'Ajustes', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenWakeMode,
  isOnline,
  stats,
  yearText,
  children,
}) => {
  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Tablet & Desktop Left Navigation Rail */}
      <aside
        className="hidden md:flex md:flex-col md:w-20 lg:w-64 shrink-0 border-r sticky top-0 h-dvh justify-between py-6 px-3 lg:px-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-6">
          {/* Wordmark */}
          <div className="px-2">
            <span
              className="hidden lg:block font-editorial text-lg font-semibold tracking-tight whitespace-nowrap"
              style={{ color: 'var(--ink-primary)' }}
            >
              Examine 2027
            </span>
            <span
              className="lg:hidden block text-center font-editorial text-base font-semibold"
              style={{ color: 'var(--ink-primary)' }}
              aria-label="Examine 2027"
            >
              E27
            </span>
          </div>

          {/* Rail Navigation */}
          <nav aria-label="Navegação principal" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface-elevated)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                    border: active ? '1px solid var(--border-hairline)' : '1px solid transparent',
                  }}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="hidden lg:inline truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Annual Progress in Rail (lg+) */}
          <div
            className="hidden lg:block rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between text-xs mb-2">
              <span style={{ color: 'var(--ink-secondary)' }}>Progresso 2027</span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                {stats.percentComplete}%
              </span>
            </div>
            <div
              className="h-1.5 rounded-full overflow-hidden mb-2"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, stats.percentComplete)}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <p className="text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {stats.readCount} de {stats.totalDays} dias lidos
            </p>
          </div>
        </div>

        {/* Bottom Rail Actions */}
        <div className="space-y-2.5">
          {!isOnline && (
            <div
              className="hidden lg:flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--ink-secondary)',
              }}
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Modo offline ativo</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenWakeMode}
            className="w-full min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center lg:justify-start gap-2.5 cursor-pointer transition-colors"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-surface-elevated)',
              color: 'var(--ink-primary)',
            }}
            title="Simular Tela Cheia (Modo Despertar)"
          >
            <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden lg:inline truncate">Modo Despertar</span>
          </button>

          <div className="hidden lg:block">
            <PWAInstallButton compact />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sticky Compact Header + Top Tab Bar (avoids bottom-right host overlays) */}
        <header
          className="md:hidden sticky top-0 z-40 pt-safe border-b"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-nav)',
            backdropFilter: 'blur(14px)',
          }}
        >
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span
              className="font-editorial text-lg font-semibold tracking-tight whitespace-nowrap shrink-0"
              style={{ color: 'var(--ink-primary)' }}
            >
              Examine 2027
            </span>

            <span
              className="text-xs truncate"
              style={{ color: 'var(--ink-secondary)' }}
              title={`${yearText.texto} — ${yearText.citacao}`}
            >
              {yearText.citacao}
            </span>
          </div>

          <nav
            aria-label="Navegação principal móvel"
            className="grid grid-cols-4 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="min-h-[48px] py-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors border-b-2"
                  style={{
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                    borderBottomColor: active ? 'var(--accent)' : 'transparent',
                  }}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Subtle Offline Notice on Mobile */}
        {!isOnline && (
          <div
            className="md:hidden px-4 py-1.5 text-xs flex items-center justify-center gap-1.5 border-b"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-secondary)',
            }}
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Modo offline — textos disponíveis localmente</span>
          </div>
        )}

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
};
