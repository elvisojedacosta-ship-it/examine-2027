import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Bookmark,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  Maximize2,
  MessageCircle,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  DailyTextEntry,
  DecryptedNote,
  FontSizePreset,
  LineSpacingPreset,
  ThemeMode,
  UserSettings,
  YearText,
} from '../types/dailyText';
import type { ReadingStats } from '../utils/streak';
import { buildWhatsAppDailyTextHref } from '../utils/shareUrl';

interface DailyReaderViewProps {
  entry: DailyTextEntry;
  yearText: YearText;
  deviceDateIso: string;
  activeTodayDate: string;
  isSimulatedDate: boolean;
  isRead: boolean;
  isFavorite: boolean;
  note: DecryptedNote | undefined;
  stats: ReadingStats;
  settings: UserSettings;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  onGoToToday: () => void;
  onToggleRead: () => void;
  onToggleFavorite: () => void;
  onSaveNote: (text: string) => Promise<void>;
  onOpenWakeMode: () => void;
  onOpenScheduleModal: () => void;
  onUpdateTypography: (patch: Partial<Pick<UserSettings, 'theme' | 'fontSize' | 'lineSpacing' | 'dropCap'>>) => void;
}

const VERSE_SIZE_CLASSES: Record<FontSizePreset, string> = {
  sm: 'text-lg sm:text-xl',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-[1.65rem]',
  xl: 'text-[1.6rem] sm:text-[1.9rem]',
};

const BODY_SIZE_CLASSES: Record<FontSizePreset, string> = {
  sm: 'text-[15px]',
  md: 'text-[16.5px]',
  lg: 'text-[18.5px]',
  xl: 'text-[20.5px]',
};

const LINE_SPACING_CLASSES: Record<LineSpacingPreset, string> = {
  compact: 'leading-[1.55]',
  comfortable: 'leading-[1.75]',
  relaxed: 'leading-[1.95]',
};

export const DailyReaderView: React.FC<DailyReaderViewProps> = ({
  entry,
  yearText,
  deviceDateIso,
  activeTodayDate,
  isSimulatedDate,
  isRead,
  isFavorite,
  note,
  stats,
  settings,
  canGoPrev,
  canGoNext,
  onPrevDay,
  onNextDay,
  onGoToToday,
  onToggleRead,
  onToggleFavorite,
  onSaveNote,
  onOpenWakeMode,
  onOpenScheduleModal,
  onUpdateTypography,
}) => {
  const [noteDraft, setNoteDraft] = useState(note?.text ?? '');
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [showTypographyBar, setShowTypographyBar] = useState(false);
  const [swipeDir, setSwipeDir] = useState<1 | -1>(1);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setNoteDraft(note?.text ?? '');
    setNoteStatus('idle');
  }, [entry.data, note?.text]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    // Horizontal swipe only when clearly horizontal (prevents accidental vertical scroll triggers)
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && canGoNext) {
        setSwipeDir(1);
        onNextDay();
      } else if (dx > 0 && canGoPrev) {
        setSwipeDir(-1);
        onPrevDay();
      }
    }
  };

  const handlePrevClick = () => {
    if (!canGoPrev) return;
    setSwipeDir(-1);
    onPrevDay();
  };

  const handleNextClick = () => {
    if (!canGoNext) return;
    setSwipeDir(1);
    onNextDay();
  };

  const handleSaveNoteSubmit = async () => {
    setNoteStatus('saving');
    await onSaveNote(noteDraft);
    setNoteStatus('saved');
    setTimeout(() => setNoteStatus('idle'), 2000);
  };

  const handleDeleteNote = async () => {
    setNoteDraft('');
    setNoteStatus('saving');
    await onSaveNote('');
    setNoteStatus('idle');
  };

  const isViewingActiveToday = entry.data === activeTodayDate;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-7 pb-28 md:pb-12"
    >
      {/* Compact Editorial Context & Progress Header */}
      <div
        className="pb-4 mb-6 border-b flex flex-col gap-3"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
              {isViewingActiveToday ? (isSimulatedDate ? 'Hoje (Simulado)' : 'Hoje') : 'Leitura de Arquivo'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Dia {entry.dayOfYear} de {stats.totalDays}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              {stats.currentStreak} {stats.currentStreak === 1 ? 'dia seguido' : 'dias seguidos'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!isViewingActiveToday && (
              <button
                type="button"
                onClick={onGoToToday}
                className="min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ir para Hoje</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTypographyBar((v) => !v)}
              className="min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              style={{
                borderColor: showTypographyBar ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: showTypographyBar ? 'var(--accent-soft)' : 'var(--bg-surface)',
                color: showTypographyBar ? 'var(--accent)' : 'var(--ink-primary)',
              }}
              aria-expanded={showTypographyBar}
              aria-label="Ajustar tipografia e tema"
            >
              <Type className="w-3.5 h-3.5" />
              <span>Leitura</span>
            </button>

            <button
              type="button"
              onClick={onOpenScheduleModal}
              className="min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              style={{
                borderColor: settings.reminderEnabled ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: settings.reminderEnabled ? 'var(--accent-soft)' : 'var(--bg-surface)',
                color: settings.reminderEnabled ? 'var(--accent)' : 'var(--ink-primary)',
              }}
              title="Personalizar horário da notificação diária"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {settings.reminderEnabled ? settings.reminderTime : 'Horário'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenWakeMode}
              className="min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink-primary)',
              }}
              title="Abrir leitura em tela cheia"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tela Cheia</span>
            </button>
          </div>
        </div>

        {/* Annual Reading Progress Bar */}
        <div className="flex items-center gap-3">
          <div
            className="flex-1 h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            role="progressbar"
            aria-valuenow={stats.readCount}
            aria-valuemin={0}
            aria-valuemax={stats.totalDays}
            aria-label="Progresso anual de leitura"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, stats.percentComplete)}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
          <span
            className="text-xs font-medium tabular-nums whitespace-nowrap shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {stats.readCount}/{stats.totalDays} ({stats.percentComplete}%)
          </span>
        </div>

        {/* Quick Inline Typography & Theme Controls */}
        <AnimatePresence>
          {showTypographyBar && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="mt-1 p-3 sm:p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <p className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
                  Aparência
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(['light', 'sepia', 'amoled'] as ThemeMode[]).map((t) => {
                    const active = settings.theme === t;
                    const label = t === 'light' ? 'Claro' : t === 'sepia' ? 'Sépia' : 'AMOLED';
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onUpdateTypography({ theme: t })}
                        className="min-h-[38px] px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface-elevated)',
                          color: active ? 'var(--accent-fg)' : 'var(--ink-primary)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
                  Tamanho da Fonte
                </p>
                <div className="grid grid-cols-4 gap-1">
                  {(['sm', 'md', 'lg', 'xl'] as FontSizePreset[]).map((sz, i) => {
                    const active = settings.fontSize === sz;
                    const labels = ['P', 'M', 'G', 'XG'];
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateTypography({ fontSize: sz })}
                        className="min-h-[38px] px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface-elevated)',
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
                <p className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
                  Espaçamento
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(['compact', 'comfortable', 'relaxed'] as LineSpacingPreset[]).map((sp) => {
                    const active = settings.lineSpacing === sp;
                    const label = sp === 'compact' ? 'Compacto' : sp === 'comfortable' ? 'Padrão' : 'Amplo';
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => onUpdateTypography({ lineSpacing: sp })}
                        className="min-h-[38px] px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface-elevated)',
                          color: active ? 'var(--accent-fg)' : 'var(--ink-primary)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tablet/Desktop 2-Column Editorial Grid; Mobile 1-Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Main Reading Column */}
        <div className="lg:col-span-7 xl:col-span-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={entry.data}
              initial={{ opacity: 0, x: swipeDir * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: swipeDir * -18 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border p-5 sm:p-8"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {/* Date & Action Row */}
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <p
                    className="text-xs uppercase tracking-widest mb-1.5 tabular-nums"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {!isSimulatedDate &&
                    !deviceDateIso.startsWith('2027-') &&
                    entry.data === activeTodayDate
                      ? `Hoje (${deviceDateIso.split('-').reverse().join('/')}) · Edição 2027`
                      : `${entry.data.split('-').reverse().join('/')} · Edição 2027`}
                  </p>
                  <h1
                    className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-balance"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {entry.titulo_data}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  style={{
                    borderColor: isFavorite ? 'var(--accent)' : 'var(--border-hairline)',
                    backgroundColor: isFavorite ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    color: isFavorite ? 'var(--accent)' : 'var(--ink-secondary)',
                  }}
                  aria-label={isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  aria-pressed={isFavorite}
                >
                  <Bookmark className="w-5 h-5" fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>

              {/* Celebration Notice */}
              {(entry.data_celebracao || entry.leitura_celebracao) && (
                <section
                  aria-label="Celebração"
                  className="mb-6 rounded-xl border p-4"
                  style={{
                    backgroundColor: 'var(--celebration-bg)',
                    borderColor: 'var(--celebration-border)',
                    color: 'var(--celebration-ink)',
                  }}
                >
                  {entry.data_celebracao && (
                    <div className="flex items-start gap-2.5 mb-2">
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold">
                          Celebração da Morte de Cristo — Hoje após o pôr do sol
                        </p>
                        <p className="text-xs opacity-90 mt-0.5">
                          Comemoração anual de 2027 (14 de nisã).
                        </p>
                      </div>
                    </div>
                  )}
                  {entry.leitura_celebracao && (
                    <div className="flex items-start gap-2.5">
                      <CalendarHeart className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="text-xs sm:text-sm font-medium leading-relaxed">
                        <span className="font-semibold">Leitura da Celebração: </span>
                        {entry.leitura_celebracao}
                      </p>
                    </div>
                  )}
                </section>
              )}

              {/* Highlighted Scripture Verse */}
              <blockquote
                className="py-5 my-5 border-y"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <p
                  className={`font-editorial italic ${VERSE_SIZE_CLASSES[settings.fontSize]} ${LINE_SPACING_CLASSES[settings.lineSpacing]}`}
                  style={{ color: 'var(--ink-primary)' }}
                >
                  “{entry.texto_versiculo}”
                </p>
                <footer
                  className="mt-2.5 text-sm font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  — {entry.citacao_biblica}
                </footer>
              </blockquote>

              {/* Commentary */}
              <div className="space-y-4 mt-5">
                {entry.paragraphs.map((p, idx) => (
                  <p
                    key={idx}
                    className={`font-ui ${BODY_SIZE_CLASSES[settings.fontSize]} ${LINE_SPACING_CLASSES[settings.lineSpacing]} ${
                      settings.dropCap && idx === 0 ? 'drop-cap-editorial' : ''
                    }`}
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {p}
                  </p>
                ))}
              </div>

              {/* Study Reference */}
              {entry.referencia_estudo && (
                <div
                  className="mt-7 pt-4 border-t flex items-center justify-between text-xs sm:text-sm"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>Fonte de estudo</span>
                  <span className="font-medium tabular-nums">{entry.referencia_estudo}</span>
                </div>
              )}

              {/* Primary Action: Mark as Read, WhatsApp Share & Prev/Next Controls */}
              <div
                className="mt-7 pt-5 border-t flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onToggleRead}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: isRead ? 'var(--success-bg)' : 'var(--accent)',
                      color: isRead ? 'var(--success-ink)' : 'var(--accent-fg)',
                      border: isRead ? '1px solid var(--border-hairline)' : 'none',
                    }}
                  >
                    {isRead ? <Check className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    <span>{isRead ? 'Leitura concluída' : 'Marcar como lido'}</span>
                  </button>

                  <a
                    href={buildWhatsAppDailyTextHref(entry)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--success-ink)',
                    }}
                    aria-label="Compartilhar este texto somente pelo WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Enviar no WhatsApp</span>
                  </a>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={handlePrevClick}
                    disabled={!canGoPrev}
                    className="min-h-[44px] flex-1 sm:flex-initial px-4 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Dia anterior</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextClick}
                    disabled={!canGoNext}
                    className="min-h-[44px] flex-1 sm:flex-initial px-4 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <span>Próximo dia</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
          <p className="text-center text-xs mt-3 md:hidden" style={{ color: 'var(--ink-muted)' }}>
            Deslize para os lados para trocar de dia
          </p>
        </div>

        {/* Right Margin Column on Tablet/Desktop (Stacked Below on Mobile) */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Encrypted Personal Notes */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Anotações pessoais
              </h2>
              <span
                className="inline-flex items-center gap-1 text-[11px]"
                style={{ color: 'var(--ink-muted)' }}
                title="Criptografada localmente via Web Crypto AES-GCM"
              >
                <Lock className="w-3 h-3" />
                <span>AES-GCM local</span>
              </span>
            </div>

            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={5}
              maxLength={10000}
              placeholder="Escreva suas reflexões ou pontos para aplicação prática..."
              className="w-full rounded-xl border p-3 text-sm resize-y focus:outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              {note?.text ? (
                <button
                  type="button"
                  onClick={handleDeleteNote}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-80"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              ) : (
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Salvo apenas neste aparelho
                </span>
              )}

              <button
                type="button"
                onClick={handleSaveNoteSubmit}
                disabled={noteStatus === 'saving'}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                {noteStatus === 'saved' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Salvo</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>{noteStatus === 'saving' ? 'Criptografando...' : 'Salvar nota'}</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Year Text 2027 */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: 'var(--ink-muted)' }}>
              Texto do Ano · 2027
            </p>
            <p
              className="font-editorial italic text-xl font-medium"
              style={{ color: 'var(--ink-primary)' }}
            >
              “{yearText.texto}”
            </p>
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              {yearText.citacao}
            </p>
          </section>

          {/* Annual Streak Summary */}
          <section
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--ink-primary)' }}>
              Constância em 2027
            </h2>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Sequência atual
                </dt>
                <dd
                  className="text-2xl font-semibold tabular-nums mt-0.5"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {stats.currentStreak}d
                </dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Melhor sequência
                </dt>
                <dd
                  className="text-2xl font-semibold tabular-nums mt-0.5"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {stats.longestStreak}d
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
};
