import { useCallback, useEffect, useMemo, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AppShell } from './components/AppShell';
import { Calendar2027View } from './components/Calendar2027View';
import { DailyReaderView } from './components/DailyReaderView';
import { SavedAndNotesView } from './components/SavedAndNotesView';
import { SettingsView } from './components/SettingsView';
import { WakeFullscreenOverlay } from './components/WakeFullscreenOverlay';
import { WakeScheduleModal } from './components/WakeScheduleModal';
import { WeeklyCelebrationModal } from './components/WeeklyCelebrationModal';
import {
  DEFAULT_USER_SETTINGS,
  exportLocalBackup,
  getAllDecryptedNotes,
  getFavoritesMap,
  getReadProgressMap,
  getUserSettings,
  importLocalBackup,
  initializeAndLoadCatalog,
  saveEncryptedNote,
  saveUserSettings,
  setDayFavorite,
  setDayReadStatus,
  wipeAllUserData,
} from './db/indexedDb';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  AppTab,
  DailyTextEntry,
  DecryptedNote,
  FavoriteRecord,
  FontSizePreset,
  PublicationMeta,
  ReadProgressRecord,
  ThemeMode,
  UserSettings,
} from './types/dailyText';
import {
  dispatchDailyNotification,
  dispatchFollowupReminderNotification,
  isFollowupTimeReachedToday,
  isTimeReachedToday,
  syncNativeDailySchedule,
} from './utils/notifications';
import {
  isValidDate2027,
  resolveActiveDate2027,
  validateBackupPayload,
} from './utils/sanitize';
import { calculateReadingStats, getSundaySevenDayStatus } from './utils/streak';

const THEME_META_COLORS: Record<ThemeMode, string> = {
  light: '#FBF9F5',
  sepia: '#F4ECD8',
  amoled: '#000000',
};

export default function App() {
  const isOnline = useOnlineStatus();

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [entries, setEntries] = useState<DailyTextEntry[]>([]);
  const [meta, setMeta] = useState<PublicationMeta | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [readMap, setReadMap] = useState<Record<string, ReadProgressRecord>>({});
  const [favoritesMap, setFavoritesMap] = useState<Record<string, FavoriteRecord>>({});
  const [notesMap, setNotesMap] = useState<Record<string, DecryptedNote>>({});

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>('2027-01-01');
  const [wakeOverlayOpen, setWakeOverlayOpen] = useState(false);
  const [wakeSimulated, setWakeSimulated] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [weeklyCelebrationOpen, setWeeklyCelebrationOpen] = useState(false);

  // Sync theme attributes to documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.theme === 'amoled') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[settings.theme]);
    }
  }, [settings.theme]);

  // Initial local-first hydration from IndexedDB
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [{ entries: loadedEntries, meta: loadedMeta }, loadedSettings, loadedRead, loadedFavs, loadedNotes] =
          await Promise.all([
            initializeAndLoadCatalog(),
            getUserSettings(),
            getReadProgressMap(),
            getFavoritesMap(),
            getAllDecryptedNotes(),
          ]);

        if (cancelled) return;

        setEntries(loadedEntries);
        setMeta(loadedMeta);
        setSettings(loadedSettings);
        setReadMap(loadedRead);
        setFavoritesMap(loadedFavs);
        setNotesMap(loadedNotes);

        const { activeDate } = resolveActiveDate2027(loadedSettings.simulatedDate);

        // Check URL params if launched from notification click
        const params = new URLSearchParams(window.location.search);
        const paramDate = params.get('date');
        const paramWake = params.get('wake') === '1';

        const initialDate = isValidDate2027(paramDate) ? paramDate : activeDate;
        setSelectedDate(initialDate);

        if (paramWake) {
          setWakeOverlayOpen(true);
          setWakeSimulated(false);
          window.history.replaceState({}, '', window.location.pathname);
        } else if (
          loadedSettings.autoWakeOnAppOpen &&
          !loadedRead[activeDate] &&
          loadedSettings.lastWakeShownDate !== activeDate
        ) {
          setWakeOverlayOpen(true);
          setWakeSimulated(false);
          const updated = { ...loadedSettings, lastWakeShownDate: activeDate };
          setSettings(updated);
          saveUserSettings(updated).catch(() => {});
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Erro ao carregar o banco de textos de 2027.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const entriesByDate = useMemo(() => {
    const map: Record<string, DailyTextEntry> = {};
    for (const e of entries) {
      map[e.data] = e;
    }
    return map;
  }, [entries]);

  const { activeDate: activeTodayDate, isSimulated: isSimulatedDate, deviceDateIso } = useMemo(
    () => resolveActiveDate2027(settings.simulatedDate),
    [settings.simulatedDate]
  );

  const selectedEntry = entriesByDate[selectedDate] ?? entries[0] ?? null;
  const activeTodayEntry = entriesByDate[activeTodayDate] ?? entries[0] ?? null;

  const selectedIndex = useMemo(
    () => entries.findIndex((e) => e.data === (selectedEntry?.data ?? '')),
    [entries, selectedEntry]
  );

  const stats = useMemo(
    () => calculateReadingStats(entries, readMap, activeTodayDate),
    [entries, readMap, activeTodayDate]
  );

  const sundayWeekStatus = useMemo(
    () => getSundaySevenDayStatus(activeTodayDate, deviceDateIso, isSimulatedDate, readMap),
    [activeTodayDate, deviceDateIso, isSimulatedDate, readMap]
  );

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const resetNotifTracking =
        'reminderTime' in patch && patch.reminderTime !== prev.reminderTime
          ? {
              lastNotifiedDate: null,
              lastNotifiedAt: null,
              lastFollowupNotifiedDate: null,
            }
          : {};
      const next: UserSettings = { ...prev, ...patch, ...resetNotifTracking };
      saveUserSettings(next).catch(() => {});
      return next;
    });
  }, []);

  // Listen to Service Worker notification clicks / foreground notification clicks / Capacitor native events
  useEffect(() => {
    const handleOpenDaily = (dateStr: string | null, wake: boolean) => {
      const target = isValidDate2027(dateStr) ? dateStr : activeTodayDate;
      setSelectedDate(target);
      setActiveTab('today');
      if (wake) {
        setWakeSimulated(false);
        setWakeOverlayOpen(true);
      }
    };

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OPEN_DAILY_READING') {
        handleOpenDaily(event.data.date, Boolean(event.data.wake));
      }
    };

    const onCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ date?: string; wake?: boolean }>).detail;
      handleOpenDaily(detail?.date ?? null, Boolean(detail?.wake));
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    window.addEventListener('examine-open-daily', onCustomEvent);

    let removeNativeNotifListener: (() => Promise<void>) | null = null;
    if (Capacitor.isNativePlatform()) {
      LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const extra = (action.notification.extra ?? {}) as {
          date?: string;
          wakeMode?: boolean;
        };
        const shouldWake =
          typeof extra.wakeMode === 'boolean'
            ? extra.wakeMode
            : settings.wakeModeOption === 'notification_and_fullscreen';
        handleOpenDaily(extra.date ?? null, shouldWake);
      })
        .then((handle) => {
          removeNativeNotifListener = () => handle.remove();
        })
        .catch(() => {});
    }

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('examine-open-daily', onCustomEvent);
      if (removeNativeNotifListener) {
        removeNativeNotifListener().catch(() => {});
      }
    };
  }, [activeTodayDate, settings.wakeModeOption]);

  // Native Capacitor foreground resume check for Wake Mode
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeAppListener: (() => Promise<void>) | null = null;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return;
      if (
        settings.autoWakeOnAppOpen &&
        !readMap[activeTodayDate] &&
        settings.lastWakeShownDate !== activeTodayDate
      ) {
        setSelectedDate(activeTodayDate);
        setActiveTab('today');
        setWakeSimulated(false);
        setWakeOverlayOpen(true);
        updateSettings({ lastWakeShownDate: activeTodayDate });
      }
    })
      .then((handle) => {
        removeAppListener = () => handle.remove();
      })
      .catch(() => {});

    return () => {
      if (removeAppListener) {
        removeAppListener().catch(() => {});
      }
    };
  }, [
    settings.autoWakeOnAppOpen,
    settings.lastWakeShownDate,
    activeTodayDate,
    readMap,
    updateSettings,
  ]);

  // Show first-time home page pop-up to personalize wake-up notification schedule
  useEffect(() => {
    if (isLoading || loadError) return;
    if (activeTab === 'today' && !wakeOverlayOpen && !settings.scheduleOnboardingDone) {
      setScheduleModalOpen(true);
    }
  }, [isLoading, loadError, activeTab, wakeOverlayOpen, settings.scheduleOnboardingDone]);

  // Show Sunday celebration pop-up when all 7 days of the week are read
  useEffect(() => {
    if (isLoading || loadError) return;
    if (wakeOverlayOpen || scheduleModalOpen) return;
    if (
      sundayWeekStatus.isSunday &&
      sundayWeekStatus.isFullWeekRead &&
      settings.lastWeeklyCelebrationDate !== activeTodayDate
    ) {
      setWeeklyCelebrationOpen(true);
    }
  }, [
    isLoading,
    loadError,
    wakeOverlayOpen,
    scheduleModalOpen,
    sundayWeekStatus.isSunday,
    sundayWeekStatus.isFullWeekRead,
    settings.lastWeeklyCelebrationDate,
    activeTodayDate,
  ]);

  const isActiveTodayRead = Boolean(readMap[activeTodayDate]);

  // Sync native OS repeating alarm + 1-hour unread follow-up when schedule or read status changes
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    syncNativeDailySchedule(
      settings.reminderEnabled,
      settings.reminderTime,
      activeTodayEntry,
      settings.wakeModeOption,
      isActiveTodayRead
    ).catch(() => {});
  }, [
    settings.reminderEnabled,
    settings.reminderTime,
    settings.wakeModeOption,
    activeTodayEntry,
    isActiveTodayRead,
  ]);

  // Scheduled Daily Reminder + 1-Hour Follow-up Scheduler (Web foreground + PWA)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    if (!settings.reminderEnabled || !activeTodayEntry) return;

    const checkSchedule = async () => {
      if (readMap[activeTodayDate]) {
        return;
      }

      // 1. Primary notification at scheduled wake-up time
      if (
        settings.lastNotifiedDate !== activeTodayDate &&
        isTimeReachedToday(settings.reminderTime)
      ) {
        const sent = await dispatchDailyNotification(
          activeTodayEntry,
          settings.wakeModeOption
        );
        if (sent) {
          updateSettings({
            lastNotifiedDate: activeTodayDate,
            lastNotifiedAt: Date.now(),
          });
        }
        if (settings.wakeModeOption === 'notification_and_fullscreen') {
          setSelectedDate(activeTodayDate);
          setWakeSimulated(false);
          setWakeOverlayOpen(true);
        }
        return;
      }

      // 2. Follow-up reminder 1 hour later if today's text still hasn't been read
      if (
        settings.lastNotifiedDate === activeTodayDate &&
        settings.lastFollowupNotifiedDate !== activeTodayDate &&
        isFollowupTimeReachedToday(settings.reminderTime, settings.lastNotifiedAt)
      ) {
        const sentFollowup = await dispatchFollowupReminderNotification(
          activeTodayEntry,
          settings.wakeModeOption
        );
        if (sentFollowup) {
          updateSettings({ lastFollowupNotifiedDate: activeTodayDate });
        }
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 20000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSchedule();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    settings.reminderEnabled,
    settings.reminderTime,
    settings.wakeModeOption,
    settings.lastNotifiedDate,
    settings.lastNotifiedAt,
    settings.lastFollowupNotifiedDate,
    activeTodayDate,
    activeTodayEntry,
    readMap,
    updateSettings,
  ]);

  // When simulatedDate changes, jump reader to that date smoothly
  const handleUpdateSettingsFromView = useCallback(
    (patch: Partial<UserSettings>) => {
      updateSettings(patch);
      if ('simulatedDate' in patch) {
        const { activeDate } = resolveActiveDate2027(patch.simulatedDate ?? null);
        setSelectedDate(activeDate);
      }
    },
    [updateSettings]
  );

  const handleToggleRead = async (date: string, viaWake = false) => {
    const nextState = !readMap[date];
    const rec = await setDayReadStatus(date, nextState, viaWake);
    setReadMap((prev) => {
      const next = { ...prev };
      if (rec) next[date] = rec;
      else delete next[date];
      return next;
    });
  };

  const handleWakeCompleteAndClose = async () => {
    const targetDate = wakeSimulated ? selectedDate : activeTodayDate;
    if (!readMap[targetDate]) {
      const rec = await setDayReadStatus(targetDate, true, true);
      if (rec) {
        setReadMap((prev) => ({ ...prev, [targetDate]: rec }));
      }
    }
    setWakeOverlayOpen(false);
    setWakeSimulated(false);
  };

  const handleToggleFavorite = async (date: string) => {
    const nextState = !favoritesMap[date];
    const rec = await setDayFavorite(date, nextState);
    setFavoritesMap((prev) => {
      const next = { ...prev };
      if (rec) next[date] = rec;
      else delete next[date];
      return next;
    });
  };

  const handleSaveNote = async (date: string, text: string) => {
    const saved = await saveEncryptedNote(date, text);
    setNotesMap((prev) => {
      const next = { ...prev };
      if (saved) next[date] = saved;
      else delete next[date];
      return next;
    });
  };

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['light', 'sepia', 'amoled'];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    updateSettings({ theme: next });
  };

  const handleCycleFontSize = () => {
    const order: FontSizePreset[] = ['sm', 'md', 'lg', 'xl'];
    const next = order[(order.indexOf(settings.fontSize) + 1) % order.length];
    updateSettings({ fontSize: next });
  };

  const handleSimulateDeviceUnlock = () => {
    setSelectedDate(activeTodayDate);
    setActiveTab('today');
    setWakeSimulated(true);
    setWakeOverlayOpen(true);
  };

  const handleTestNotification = async (): Promise<boolean> => {
    if (!activeTodayEntry) return false;
    return dispatchDailyNotification(activeTodayEntry, settings.wakeModeOption);
  };

  const handleExportBackup = async () => {
    const payload = await exportLocalBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `examine-2027-backup-${deviceDateIso}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (
    file: File
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const valid = validateBackupPayload(parsed);
      if (!valid) {
        return {
          ok: false,
          message: 'Arquivo de backup inválido ou incompatível com Examine 2027.',
        };
      }
      await importLocalBackup(valid);
      const [loadedSettings, loadedRead, loadedFavs, loadedNotes] = await Promise.all([
        getUserSettings(),
        getReadProgressMap(),
        getFavoritesMap(),
        getAllDecryptedNotes(),
      ]);
      setSettings(loadedSettings);
      setReadMap(loadedRead);
      setFavoritesMap(loadedFavs);
      setNotesMap(loadedNotes);
      return {
        ok: true,
        message: 'Backup importado com sucesso e notas re-criptografadas localmente.',
      };
    } catch {
      return {
        ok: false,
        message: 'Não foi possível ler o arquivo JSON selecionado.',
      };
    }
  };

  const handleWipeAllData = async () => {
    await wipeAllUserData();
    setReadMap({});
    setFavoritesMap({});
    setNotesMap({});
    setSettings({ ...DEFAULT_USER_SETTINGS });
    const { activeDate } = resolveActiveDate2027(null);
    setSelectedDate(activeDate);
  };

  if (isLoading) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center px-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
      >
        <div className="text-center space-y-2">
          <p className="font-editorial text-xl font-semibold">Examine as Escrituras — 2027</p>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Preparando acervo offline de 365 dias…
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !selectedEntry || !meta) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center px-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
      >
        <div
          className="max-w-md rounded-2xl border p-6 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h1 className="font-editorial text-lg font-semibold">Não foi possível iniciar o leitor</h1>
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {loadError || 'Dados dos textos de 2027 indisponíveis.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  const wakeEntry = wakeSimulated ? activeTodayEntry : entriesByDate[selectedDate] ?? activeTodayEntry;

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenWakeMode={handleSimulateDeviceUnlock}
        isOnline={isOnline}
        stats={stats}
        yearText={meta.texto_do_ano}
      >
        {activeTab === 'today' && (
          <DailyReaderView
            entry={selectedEntry}
            yearText={meta.texto_do_ano}
            deviceDateIso={deviceDateIso}
            activeTodayDate={activeTodayDate}
            isSimulatedDate={isSimulatedDate}
            isRead={Boolean(readMap[selectedEntry.data])}
            isFavorite={Boolean(favoritesMap[selectedEntry.data])}
            note={notesMap[selectedEntry.data]}
            stats={stats}
            settings={settings}
            canGoPrev={selectedIndex > 0}
            canGoNext={selectedIndex >= 0 && selectedIndex < entries.length - 1}
            onPrevDay={() => {
              if (selectedIndex > 0) setSelectedDate(entries[selectedIndex - 1].data);
            }}
            onNextDay={() => {
              if (selectedIndex < entries.length - 1) setSelectedDate(entries[selectedIndex + 1].data);
            }}
            onGoToToday={() => setSelectedDate(activeTodayDate)}
            onToggleRead={() => handleToggleRead(selectedEntry.data, false)}
            onToggleFavorite={() => handleToggleFavorite(selectedEntry.data)}
            onSaveNote={(text) => handleSaveNote(selectedEntry.data, text)}
            onOpenWakeMode={() => {
              setWakeSimulated(false);
              setWakeOverlayOpen(true);
            }}
            onOpenScheduleModal={() => setScheduleModalOpen(true)}
            onUpdateTypography={(patch) => updateSettings(patch)}
          />
        )}

        {activeTab === 'calendar' && (
          <Calendar2027View
            entries={entries}
            selectedDate={selectedEntry.data}
            activeTodayDate={activeTodayDate}
            readMap={readMap}
            favoritesMap={favoritesMap}
            notesMap={notesMap}
            onSelectDate={(date) => {
              setSelectedDate(date);
              setActiveTab('today');
            }}
          />
        )}

        {activeTab === 'saved' && (
          <SavedAndNotesView
            entriesByDate={entriesByDate}
            favoritesMap={favoritesMap}
            notesMap={notesMap}
            onSelectDate={(date) => {
              setSelectedDate(date);
              setActiveTab('today');
            }}
            onRemoveFavorite={(date) => handleToggleFavorite(date)}
            onDeleteNote={(date) => handleSaveNote(date, '')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            deviceDateIso={deviceDateIso}
            activeTodayDate={activeTodayDate}
            onUpdateSettings={handleUpdateSettingsFromView}
            onSimulateDeviceUnlock={handleSimulateDeviceUnlock}
            onTestNotification={handleTestNotification}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onWipeAllData={handleWipeAllData}
          />
        )}
      </AppShell>

      {/* Home Page Wake-Up Schedule Customization Pop-up */}
      <WakeScheduleModal
        isOpen={scheduleModalOpen}
        initialTime={settings.reminderTime}
        initialMode={settings.wakeModeOption}
        reminderEnabled={settings.reminderEnabled}
        onSave={async ({ reminderTime, wakeModeOption, reminderEnabled }) => {
          handleUpdateSettingsFromView({
            reminderTime,
            wakeModeOption,
            reminderEnabled,
            scheduleOnboardingDone: true,
          });
          setScheduleModalOpen(false);
        }}
        onDismiss={() => {
          updateSettings({ scheduleOnboardingDone: true });
          setScheduleModalOpen(false);
        }}
      />

      {/* Fullscreen Mandatory Wake / Post-Unlock Overlay */}
      <WakeFullscreenOverlay
        isOpen={wakeOverlayOpen}
        entry={wakeEntry}
        deviceDateIso={deviceDateIso}
        isRead={Boolean(wakeEntry && readMap[wakeEntry.data])}
        theme={settings.theme}
        fontSize={settings.fontSize}
        lineSpacing={settings.lineSpacing}
        dropCap={settings.dropCap}
        isSimulatedWake={wakeSimulated}
        onCycleTheme={handleCycleTheme}
        onCycleFontSize={handleCycleFontSize}
        onCompleteAndClose={handleWakeCompleteAndClose}
      />
      {/* Sunday 7-Day Completion Celebration Pop-up */}
      <WeeklyCelebrationModal
        isOpen={weeklyCelebrationOpen}
        weekDays={sundayWeekStatus.weekDays}
        stats={stats}
        onClose={() => {
          setWeeklyCelebrationOpen(false);
          updateSettings({ lastWeeklyCelebrationDate: activeTodayDate });
        }}
      />
    </>
  );
}
