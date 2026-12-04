import React, { useEffect } from 'react';
import { Award, Check, X } from 'lucide-react';
import type { ReadingStats, WeekDayStatus } from '../utils/streak';

interface WeeklyCelebrationModalProps {
  isOpen: boolean;
  weekDays: WeekDayStatus[];
  stats: ReadingStats;
  onClose: () => void;
}

export const WeeklyCelebrationModal: React.FC<WeeklyCelebrationModalProps> = ({
  isOpen,
  weekDays,
  stats,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[106] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-celebration-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-xl space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--ink-primary)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--celebration-bg)',
                borderColor: 'var(--celebration-border)',
                color: 'var(--celebration-ink)',
              }}
            >
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium" style={{ color: 'var(--celebration-ink)' }}>
                Domingo · 7 de 7 dias lidos
              </p>
              <h2
                id="weekly-celebration-title"
                className="font-editorial text-xl font-semibold tracking-tight text-balance"
              >
                Parabéns! Semana completa!
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
            aria-label="Fechar parabéns da semana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          Você conseguiu ler os textos diários de todos os <strong style={{ color: 'var(--ink-primary)' }}>7 dias desta semana</strong>. Que excelente exemplo de constância espiritual!
        </p>

        {/* 7-day Monday-to-Sunday completion grid */}
        <div
          className="rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekDays.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {day.shortLabel}
                </span>
                <div
                  className="w-9 h-9 rounded-lg border flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--success-ink)',
                  }}
                  title={`${day.shortLabel} (${day.date.split('-').reverse().join('/')})`}
                >
                  <Check className="w-4 h-4" />
                </div>
                <span
                  className="text-[11px] tabular-nums"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {day.dayNumber}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Clean 2-column reading summary */}
        <dl
          className="grid grid-cols-2 gap-4 pt-3 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <dt className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Sequência atual
            </dt>
            <dd className="text-lg font-semibold tabular-nums mt-0.5">
              {stats.currentStreak} {stats.currentStreak === 1 ? 'dia' : 'dias'}
            </dd>
          </div>
          <div>
            <dt className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Leitura em 2027
            </dt>
            <dd className="text-lg font-semibold tabular-nums mt-0.5">
              {stats.readCount}/{stats.totalDays}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] px-5 rounded-xl text-sm font-semibold flex items-center justify-center cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          Continuar
        </button>
      </div>
    </div>
  );
};
