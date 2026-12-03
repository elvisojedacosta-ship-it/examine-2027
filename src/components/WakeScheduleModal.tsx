import React, { useEffect, useState } from 'react';
import { Bell, Check, Clock, Sun, X } from 'lucide-react';
import type { WakeModeOption } from '../types/dailyText';
import { requestNotificationPermission } from '../utils/notifications';

interface WakeScheduleModalProps {
  isOpen: boolean;
  initialTime: string;
  initialMode: WakeModeOption;
  reminderEnabled: boolean;
  onSave: (payload: {
    reminderTime: string;
    wakeModeOption: WakeModeOption;
    reminderEnabled: boolean;
  }) => Promise<void>;
  onDismiss: () => void;
}

const PRESET_TIMES = ['06:00', '06:30', '07:00', '07:30', '08:00', '20:00'];

export const WakeScheduleModal: React.FC<WakeScheduleModalProps> = ({
  isOpen,
  initialTime,
  initialMode,
  reminderEnabled,
  onSave,
  onDismiss,
}) => {
  const [time, setTime] = useState(initialTime || '07:00');
  const [mode, setMode] = useState<WakeModeOption>(initialMode);
  const [saving, setSaving] = useState(false);
  const [permWarning, setPermWarning] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTime(initialTime || '07:00');
      setMode(initialMode);
      setPermWarning(null);
    }
  }, [isOpen, initialTime, initialMode]);

  if (!isOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setPermWarning(null);
    try {
      const perm = await requestNotificationPermission();
      if (perm === 'denied') {
        setPermWarning(
          'As notificações estão bloqueadas nas configurações do navegador ou celular. Seu horário foi salvo mesmo assim.'
        );
      }
      await onSave({
        reminderTime: time || '07:00',
        wakeModeOption: mode,
        reminderEnabled: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wake-schedule-modal-title"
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
          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Horário de Leitura Diária</span>
            </div>
            <h2
              id="wake-schedule-modal-title"
              className="font-editorial text-xl font-semibold tracking-tight"
            >
              Qual é a sua hora de acordar?
            </h2>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
            aria-label="Fechar janela de horário"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          Personalize o horário da sua primeira notificação. Se você não abrir para ler dentro de 1 hora, enviaremos um lembrete perguntando: <strong style={{ color: 'var(--ink-primary)' }}>“Você leu o texto diário de hoje?”</strong>
        </p>

        <form onSubmit={handleConfirm} className="space-y-4">
          {/* Quick Time Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Sugestões rápidas
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_TIMES.map((preset) => {
                const selected = time === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTime(preset)}
                    className="min-h-[42px] rounded-xl border text-xs font-semibold tabular-nums cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                      color: selected ? 'var(--accent-fg)' : 'var(--ink-primary)',
                    }}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact Custom Time Input */}
          <div>
            <label
              htmlFor="home-wake-time-input"
              className="flex items-center gap-1.5 text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Ou escolha um horário exato</span>
            </label>
            <input
              id="home-wake-time-input"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value || '07:00')}
              className="w-full min-h-[46px] px-3.5 rounded-xl border text-base font-medium tabular-nums"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          {/* Notification Action Mode */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Ao tocar na notificação
            </p>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    value: 'notification_and_fullscreen',
                    label: 'Notificação + Tela Cheia ao abrir',
                  },
                  {
                    value: 'notification_only',
                    label: 'Apenas Notificação',
                  },
                ] as { value: WakeModeOption; label: string }[]
              ).map((opt) => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    className="min-h-[42px] px-3 rounded-xl border text-left text-xs font-medium flex items-center justify-between cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent)' : 'var(--ink-primary)',
                    }}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {permWarning && (
            <p className="text-xs leading-relaxed" style={{ color: '#b45309' }}>
              {permWarning}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[46px] px-4 rounded-xl border text-xs font-semibold cursor-pointer sm:w-auto"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            >
              {reminderEnabled ? 'Cancelar' : 'Agora não'}
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span>{saving ? 'Salvando…' : 'Salvar horário e ativar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
