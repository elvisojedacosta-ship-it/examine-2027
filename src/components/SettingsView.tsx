import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  Check,
  Download,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  FontSizePreset,
  LineSpacingPreset,
  ThemeMode,
  UserSettings,
  WakeModeOption,
} from '../types/dailyText';
import {
  getNotificationPermission,
  getNotificationPermissionAsync,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../utils/notifications';
import { isValidDate2027 } from '../utils/sanitize';
import {
  checkForAppUpdates,
  getInstalledAppInfo,
  type InstalledAppInfo,
  type UpdateCheckResult,
} from '../utils/appUpdate';
import { DIRECT_APK_DOWNLOAD_URL } from '../utils/shareUrl';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareInstallSection } from './ShareInstallSection';

interface SettingsViewProps {
  settings: UserSettings;
  deviceDateIso: string;
  activeTodayDate: string;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onSimulateDeviceUnlock: () => void;
  onTestNotification: () => Promise<boolean>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  onWipeAllData: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  deviceDateIso,
  activeTodayDate,
  onUpdateSettings,
  onSimulateDeviceUnlock,
  onTestNotification,
  onExportBackup,
  onImportBackup,
  onWipeAllData,
}) => {
  const [notifPerm, setNotifPerm] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [appInfo, setAppInfo] = useState<InstalledAppInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getNotificationPermissionAsync()
      .then(setNotifPerm)
      .catch(() => {});
    getInstalledAppInfo()
      .then(setAppInfo)
      .catch(() => {});
  }, []);

  const showTempMessage = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const handleEnableReminders = async (enabled: boolean) => {
    if (enabled) {
      const perm = await requestNotificationPermission();
      setNotifPerm(perm);
      onUpdateSettings({ reminderEnabled: true });
      if (perm === 'denied') {
        showTempMessage('As notificações estão bloqueadas no navegador. Libere-as nas permissões do site.');
      } else if (perm === 'granted') {
        showTempMessage(`Lembrete diário ativado para ${settings.reminderTime}.`);
      }
    } else {
      onUpdateSettings({ reminderEnabled: false });
    }
  };

  const handleTestNotifClick = async () => {
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm !== 'granted') {
      showTempMessage('Permita notificações no navegador para testar o lembrete.');
      return;
    }
    const ok = await onTestNotification();
    showTempMessage(
      ok
        ? 'Notificação enviada! Toque nela para testar a abertura.'
        : 'Não foi possível disparar a notificação neste ambiente.'
    );
  };

  const handleDateChange = (val: string) => {
    if (!val) {
      onUpdateSettings({ simulatedDate: null });
      return;
    }
    if (isValidDate2027(val)) {
      onUpdateSettings({ simulatedDate: val });
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await onImportBackup(file);
    showTempMessage(res.message);
    e.target.value = '';
  };

  const handleWipeConfirm = async () => {
    await onWipeAllData();
    setConfirmWipe(false);
    showTempMessage('Todos os dados pessoais locais foram apagados.');
  };

  const handleCheckAppUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdates();
      setAppInfo(result.installed);
      setUpdateResult(result);
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest mb-1" style={{ color: 'var(--ink-muted)' }}>
            Preferências e Privacidade
          </p>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Ajustes do Leitor
          </h1>
        </div>

        <PWAInstallButton />
      </div>

      {feedbackMsg && (
        <div
          role="status"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Atualizações do Aplicativo (sem desinstalar) */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
            <RefreshCw className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>Atualizações do Aplicativo</span>
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {appInfo?.isNative
              ? 'Busque novas versões e atualize por cima desta instalação sem precisar desinstalar. Suas anotações, favoritos e progresso continuam salvos.'
              : 'Verifique se há uma nova versão do app imediatamente ou baixe o pacote Android atualizado sem perder seus dados.'}
          </p>
          <div
            className="flex flex-wrap items-center gap-2 text-xs pt-0.5 tabular-nums"
            style={{ color: 'var(--ink-muted)' }}
          >
            <span>Versão instalada: {appInfo?.versionName ?? '1.0'}</span>
            {appInfo?.buildNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span>Compilação #{appInfo.buildNumber}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{appInfo?.isNative ? 'Android (.APK)' : 'Web / PWA'}</span>
            {updateResult?.remoteRelease?.remoteBuild && (
              <>
                <span aria-hidden="true">·</span>
                <span>Último APK: #{updateResult.remoteRelease.remoteBuild}</span>
              </>
            )}
          </div>
        </div>

        {updateResult && (
          <div
            role="status"
            className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed"
            style={{
              backgroundColor:
                updateResult.hasNewerApk || updateResult.pwaUpdateFound
                  ? 'var(--success-bg)'
                  : 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color:
                updateResult.hasNewerApk || updateResult.pwaUpdateFound
                  ? 'var(--success-ink)'
                  : 'var(--ink-primary)',
            }}
          >
            {updateResult.statusMessage}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={handleCheckAppUpdates}
            disabled={checkingUpdate}
            className="min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] whitespace-nowrap disabled:opacity-60"
            style={{
              backgroundColor: updateResult?.hasNewerApk ? 'var(--bg-surface)' : 'var(--accent)',
              color: updateResult?.hasNewerApk ? 'var(--ink-primary)' : 'var(--accent-fg)',
              border: updateResult?.hasNewerApk ? '1px solid var(--border-hairline)' : 'none',
            }}
          >
            {checkingUpdate ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 shrink-0" />
            )}
            <span>{checkingUpdate ? 'Verificando…' : 'Verificar Atualizações'}</span>
          </button>

          <a
            href={updateResult?.remoteRelease?.apkDownloadUrl || DIRECT_APK_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            download="examine-2027.apk"
            className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            style={{
              backgroundColor: updateResult?.hasNewerApk ? 'var(--accent)' : 'var(--bg-surface)',
              color: updateResult?.hasNewerApk ? 'var(--accent-fg)' : 'var(--ink-primary)',
              border: updateResult?.hasNewerApk ? 'none' : '1px solid var(--border-hairline)',
            }}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {updateResult?.hasNewerApk ? 'Baixar e Atualizar (.APK)' : 'Baixar APK Mais Recente'}
            </span>
          </a>
        </div>
      </section>

      {/* 1. Modo Despertar & Simulador de Desbloqueio */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
              <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Modo Despertar (Tela Cheia Pós-Desbloqueio)</span>
            </h2>
            <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Como navegadores web não interceptam o desbloqueio físico do sistema operacional, você pode testar o disparo automático em tela cheia imediatamente pelo simulador abaixo.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoWakeOnAppOpen}
              onChange={(e) => onUpdateSettings({ autoWakeOnAppOpen: e.target.checked })}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span className="text-sm" style={{ color: 'var(--ink-primary)' }}>
              Abrir tela cheia ao iniciar o app se o texto de hoje ainda não foi lido
            </span>
          </label>

          <button
            type="button"
            onClick={onSimulateDeviceUnlock}
            className="min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <Smartphone className="w-4 h-4" />
            <span>Simular Desbloqueio do Aparelho</span>
          </button>
        </div>
      </section>

      {/* 2. Agendamento Diário & Notificações */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
              <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Agendamento e Notificações</span>
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
              Lembretes locais sem servidores externos. Se o texto não for aberto e lido em 1 hora, enviamos um segundo aviso: “Você leu o texto diário de hoje?”.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.reminderEnabled}
            onClick={() => handleEnableReminders(!settings.reminderEnabled)}
            className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: settings.reminderEnabled ? 'var(--accent)' : 'var(--bg-surface)',
              color: settings.reminderEnabled ? 'var(--accent-fg)' : 'var(--ink-primary)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            {settings.reminderEnabled ? 'Ativado' : 'Ativar'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="reminder-time-input"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Horário diário programado
            </label>
            <input
              id="reminder-time-input"
              type="time"
              value={settings.reminderTime}
              onChange={(e) =>
                onUpdateSettings({
                  reminderTime: e.target.value || '07:00',
                  scheduleOnboardingDone: true,
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          <div>
            <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
              Ação ao tocar na notificação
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
                const active = settings.wakeModeOption === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ wakeModeOption: opt.value })}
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
        </div>

        <div
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Permissão do navegador:{' '}
            <strong style={{ color: 'var(--ink-primary)' }}>
              {notifPerm === 'granted'
                ? 'Concedida'
                : notifPerm === 'denied'
                ? 'Bloqueada'
                : notifPerm === 'unsupported'
                ? 'Indisponível'
                : 'Aguardando solicitação'}
            </strong>
          </p>

          <button
            type="button"
            onClick={handleTestNotifClick}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
            }}
          >
            <BellRing className="w-4 h-4" />
            <span>Testar Notificação Agora</span>
          </button>
        </div>
      </section>

      {/* 3. Aparência e Tipografia */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <h2 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
          Aparência e Tipografia
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-secondary)' }}>
              Tema
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'light', label: 'Claro' },
                  { id: 'sepia', label: 'Sépia' },
                  { id: 'amoled', label: 'AMOLED' },
                ] as { id: ThemeMode; label: string }[]
              ).map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className="min-h-[42px] px-2 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent-fg)' : 'var(--ink-primary)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-secondary)' }}>
              Tamanho do Texto
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {(['sm', 'md', 'lg', 'xl'] as FontSizePreset[]).map((sz, i) => {
                const active = settings.fontSize === sz;
                const labels = ['P', 'M', 'G', 'XG'];
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: sz })}
                    className="min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent-fg)' : 'var(--ink-primary)',
                    }}
                  >
                    {labels[i]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-secondary)' }}>
              Espaçamento de Linha
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(['compact', 'comfortable', 'relaxed'] as LineSpacingPreset[]).map((sp) => {
                const active = settings.lineSpacing === sp;
                const label = sp === 'compact' ? 'Compacto' : sp === 'comfortable' ? 'Padrão' : 'Amplo';
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onUpdateSettings({ lineSpacing: sp })}
                    className="min-h-[42px] px-2 rounded-xl border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent-fg)' : 'var(--ink-primary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={settings.dropCap}
            onChange={(e) => onUpdateSettings({ dropCap: e.target.checked })}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          <span className="text-sm" style={{ color: 'var(--ink-primary)' }}>
            Exibir letra capitular editorial no primeiro parágrafo do comentário
          </span>
        </label>
      </section>

      {/* 4. Sincronização de Data & Modo Teste */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
            <Calendar className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>Sincronização de Data (Calendário 2027)</span>
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
            Data local do aparelho: <span className="tabular-nums font-medium">{deviceDateIso.split('-').reverse().join('/')}</span> · Data ativa no app:{' '}
            <span className="tabular-nums font-medium">{activeTodayDate.split('-').reverse().join('/')}</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="sim-date-input"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Simular qualquer data de 2027 (Modo Teste)
            </label>
            <input
              id="sim-date-input"
              type="date"
              min="2027-01-01"
              max="2027-12-31"
              value={settings.simulatedDate ?? ''}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => onUpdateSettings({ simulatedDate: '2027-03-22' })}
            className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--celebration-bg)',
              borderColor: 'var(--celebration-border)',
              color: 'var(--celebration-ink)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Testar Celebração (22 mar)</span>
          </button>

          {settings.simulatedDate && (
            <button
              type="button"
              onClick={() => onUpdateSettings({ simulatedDate: null })}
              className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            >
              Usar data automática
            </button>
          )}
        </div>
      </section>

      {/* 5. Privacidade, Segurança e Backup Local */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>Privacidade, Segurança e Backup Local</span>
          </h2>
          <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Armazenamento 100% local via IndexedDB. Suas anotações pessoais são criptografadas com Web Crypto API (AES-GCM 256 bits) usando chave derivada neste dispositivo. Zero rastreadores, zero analytics e zero envio de dados para servidores.
          </p>
          <p className="text-xs mt-1.5 flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
            <Lock className="w-3.5 h-3.5" />
            <span>Banco offline pré-carregado com os 365 dias de 2027.</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          >
            <Download className="w-4 h-4" />
            <span>Exportar Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          >
            <Upload className="w-4 h-4" />
            <span>Importar Backup (JSON)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
          />

          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ml-auto"
              style={{
                borderColor: 'var(--border-hairline)',
                color: '#b91c1c',
              }}
            >
              <Trash2 className="w-4 h-4" />
              <span>Apagar Todos os Dados</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleWipeConfirm}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white bg-red-700 hover:bg-red-800 cursor-pointer"
              >
                Confirmar Exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--ink-primary)',
                }}
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 6. Compartilhar App, QR Code Offline, APK (Android) e iOS */}
      <ShareInstallSection onNotify={showTempMessage} />
    </div>
  );
};
