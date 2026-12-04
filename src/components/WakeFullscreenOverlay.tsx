import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, CalendarHeart, CheckCircle2, MessageCircle, Sparkles, Type } from 'lucide-react';
import type { DailyTextEntry, FontSizePreset, LineSpacingPreset, ThemeMode } from '../types/dailyText';
import { buildWhatsAppDailyTextHref } from '../utils/shareUrl';

interface WakeFullscreenOverlayProps {
  isOpen: boolean;
  entry: DailyTextEntry | null;
  deviceDateIso: string;
  isRead: boolean;
  theme: ThemeMode;
  fontSize: FontSizePreset;
  lineSpacing: LineSpacingPreset;
  dropCap: boolean;
  isSimulatedWake?: boolean;
  onCycleTheme: () => void;
  onCycleFontSize: () => void;
  onCompleteAndClose: () => void;
}

const VERSE_SIZE_CLASSES: Record<FontSizePreset, string> = {
  sm: 'text-lg sm:text-xl',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-[1.7rem]',
  xl: 'text-[1.65rem] sm:text-[1.95rem]',
};

const BODY_SIZE_CLASSES: Record<FontSizePreset, string> = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-[19px]',
  xl: 'text-[21px]',
};

const LINE_SPACING_CLASSES: Record<LineSpacingPreset, string> = {
  compact: 'leading-[1.55]',
  comfortable: 'leading-[1.75]',
  relaxed: 'leading-[1.95]',
};

export const WakeFullscreenOverlay: React.FC<WakeFullscreenOverlayProps> = ({
  isOpen,
  entry,
  deviceDateIso,
  isRead,
  theme,
  fontSize,
  lineSpacing,
  dropCap,
  isSimulatedWake,
  onCycleTheme,
  onCycleFontSize,
  onCompleteAndClose,
}) => {
  // Lock background body scroll while fullscreen wake view is active
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const themeLabel = theme === 'light' ? 'Claro' : theme === 'sepia' ? 'Sépia' : 'AMOLED';

  return (
    <AnimatePresence>
      {isOpen && entry && (
        <motion.div
          key="wake-fullscreen"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wake-overlay-title"
          className="fixed inset-0 z-[100] flex flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--ink-primary)',
          }}
        >
          {/* Minimal distraction-free top bar */}
          <header
            className="pt-safe shrink-0 border-b px-4 sm:px-8 py-3 flex items-center justify-between gap-4"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <div className="flex items-center gap-2 text-xs font-medium min-w-0" style={{ color: 'var(--ink-secondary)' }}>
              <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">
                Modo Despertar {isSimulatedWake ? '· Simulação' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap shrink-0">
                Dia {entry.dayOfYear} de 365
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onCycleFontSize}
                className="min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
                aria-label="Alternar tamanho da fonte"
              >
                <Type className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">Aa</span>
              </button>
              <button
                type="button"
                onClick={onCycleTheme}
                className="min-h-[40px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
                aria-label="Alternar tema de leitura"
              >
                {themeLabel}
              </button>
            </div>
          </header>

          {/* Scrollable centered editorial reading column */}
          <main className="flex-1 overflow-y-auto px-5 sm:px-8 md:px-12 py-8 sm:py-12">
            <article className="max-w-2xl mx-auto">
              {/* Quiet metadata line */}
              <div
                className="flex flex-wrap items-center gap-2 text-xs tracking-wide uppercase mb-3 tabular-nums"
                style={{ color: 'var(--ink-muted)' }}
              >
                <span>Examine as Escrituras · Edição 2027</span>
                <span aria-hidden="true">·</span>
                <span>
                  {!deviceDateIso.startsWith('2027-')
                    ? `Hoje ${deviceDateIso.split('-').reverse().join('/')}`
                    : entry.data.split('-').reverse().join('/')}
                </span>
                {isRead && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--success-ink)' }}>Já registrado como lido</span>
                  </>
                )}
              </div>

              <h1
                id="wake-overlay-title"
                className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight mb-6 text-balance"
                style={{ color: 'var(--ink-primary)' }}
              >
                {entry.titulo_data}
              </h1>

              {/* Celebration Banner when data_celebracao is true or leitura_celebracao exists */}
              {(entry.data_celebracao || entry.leitura_celebracao) && (
                <section
                  aria-label="Aviso de Celebração"
                  className="mb-8 rounded-2xl border p-4 sm:p-5"
                  style={{
                    backgroundColor: 'var(--celebration-bg)',
                    borderColor: 'var(--celebration-border)',
                    color: 'var(--celebration-ink)',
                  }}
                >
                  {entry.data_celebracao && (
                    <div className="flex items-start gap-3 mb-2">
                      <Sparkles className="w-5 h-5 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold">
                          Celebração da Morte de Cristo — Hoje após o pôr do sol
                        </p>
                        <p className="text-xs opacity-90 mt-0.5">
                          Dia especial de comemoração memorial de 2027 (14 de nisã).
                        </p>
                      </div>
                    </div>
                  )}
                  {entry.leitura_celebracao && (
                    <div className="flex items-start gap-3">
                      <CalendarHeart className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="text-sm font-medium leading-relaxed">
                        <span className="font-semibold">Leitura da Celebração: </span>
                        {entry.leitura_celebracao}
                      </p>
                    </div>
                  )}
                </section>
              )}

              {/* Highlighted Bible Verse */}
              <blockquote
                className="py-6 my-6 border-y"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <p
                  className={`font-editorial italic ${VERSE_SIZE_CLASSES[fontSize]} ${LINE_SPACING_CLASSES[lineSpacing]}`}
                  style={{ color: 'var(--ink-primary)' }}
                >
                  “{entry.texto_versiculo}”
                </p>
                <footer
                  className="mt-3 text-sm font-medium tracking-wide"
                  style={{ color: 'var(--accent)' }}
                >
                  — {entry.citacao_biblica}
                </footer>
              </blockquote>

              {/* Commentary */}
              <div className="space-y-4 mt-6">
                {entry.paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className={`font-ui ${BODY_SIZE_CLASSES[fontSize]} ${LINE_SPACING_CLASSES[lineSpacing]} ${
                      dropCap && index === 0 ? 'drop-cap-editorial' : ''
                    }`}
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>

              {/* Study Reference */}
              {entry.referencia_estudo && (
                <div
                  className="mt-8 pt-4 border-t flex items-center justify-between text-xs sm:text-sm"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>Referência de estudo</span>
                  <span className="font-medium tabular-nums">{entry.referencia_estudo}</span>
                </div>
              )}
            </article>
          </main>

          {/* Accessible sticky thumb-zone completion footer */}
          <footer
            className="pb-safe shrink-0 border-t px-4 sm:px-8 py-4"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-nav)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={onCompleteAndClose}
                className="flex-1 min-h-[52px] px-6 py-3 rounded-xl font-semibold text-base flex items-center justify-center gap-2.5 transition-transform active:scale-[0.99] cursor-pointer shadow-sm whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Marcar como lido e Fechar</span>
              </button>

              <a
                href={buildWhatsAppDailyTextHref(entry)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[52px] px-5 py-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--success-ink)',
                }}
                aria-label="Compartilhar este texto somente pelo WhatsApp"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
