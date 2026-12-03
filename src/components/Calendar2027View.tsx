import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  DailyTextEntry,
  DecryptedNote,
  FavoriteRecord,
  ReadProgressRecord,
} from '../types/dailyText';

interface Calendar2027ViewProps {
  entries: DailyTextEntry[];
  selectedDate: string;
  activeTodayDate: string;
  readMap: Record<string, ReadProgressRecord>;
  favoritesMap: Record<string, FavoriteRecord>;
  notesMap: Record<string, DecryptedNote>;
  onSelectDate: (date: string) => void;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const Calendar2027View: React.FC<Calendar2027ViewProps> = ({
  entries,
  selectedDate,
  activeTodayDate,
  readMap,
  favoritesMap,
  notesMap,
  onSelectDate,
}) => {
  const initialMonth = Math.max(0, Math.min(11, Number(selectedDate.split('-')[1]) - 1 || 0));
  const [monthIndex, setMonthIndex] = useState(initialMonth);
  const [searchQuery, setSearchQuery] = useState('');

  const monthEntries = useMemo(
    () => entries.filter((e) => e.monthIndex === monthIndex),
    [entries, monthIndex]
  );

  // First weekday of the month in 2027 (0 = Sunday ... 6 = Saturday)
  const leadingEmptyDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(2027, monthIndex, 1));
    return firstDay.getUTCDay();
  }, [monthIndex]);

  const monthReadCount = useMemo(
    () => monthEntries.filter((e) => Boolean(readMap[e.data])).length,
    [monthEntries, readMap]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return entries
      .filter(
        (e) =>
          e.titulo_data.toLowerCase().includes(q) ||
          e.texto_versiculo.toLowerCase().includes(q) ||
          e.citacao_biblica.toLowerCase().includes(q) ||
          e.comentario.toLowerCase().includes(q) ||
          e.referencia_estudo.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [entries, searchQuery]);

  const isSearching = searchQuery.trim().length >= 2;

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-28 md:pb-12">
      {/* Header + Search Input */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest mb-1" style={{ color: 'var(--ink-muted)' }}>
            Calendário Completo
          </p>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            365 Dias de 2027
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar versículo, tema ou referência..."
            aria-label="Buscar nos textos de 2027"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border text-sm focus:outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isSearching ? (
        <section aria-label="Resultados da busca" className="space-y-3">
          <p className="text-xs font-medium tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
            {searchResults.length}{' '}
            {searchResults.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
          </p>

          {searchResults.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                Nenhum texto encontrado para “{searchQuery}”.
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                Tente buscar por livro bíblico, palavra-chave ou mês.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {searchResults.map((item) => {
                const isRead = Boolean(readMap[item.data]);
                return (
                  <button
                    key={item.data}
                    type="button"
                    onClick={() => onSelectDate(item.data)}
                    className="text-left rounded-2xl border p-4 transition-colors cursor-pointer hover:opacity-95"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: 'var(--accent)' }}
                      >
                        {item.titulo_data}
                      </span>
                      <span
                        className="text-[11px] tabular-nums"
                        style={{ color: isRead ? 'var(--success-ink)' : 'var(--ink-muted)' }}
                      >
                        {isRead ? 'Lido' : item.citacao_biblica}
                      </span>
                    </div>
                    <p
                      className="font-editorial italic text-sm line-clamp-2"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      “{item.texto_versiculo}”
                    </p>
                    <p className="text-xs mt-1.5 line-clamp-1" style={{ color: 'var(--ink-secondary)' }}>
                      {item.citacao_biblica} · {item.referencia_estudo}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Month Grid */}
          <section
            className="lg:col-span-8 rounded-2xl border p-4 sm:p-6"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {/* Month Navigator */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <button
                type="button"
                onClick={() => setMonthIndex((m) => Math.max(0, m - 1))}
                disabled={monthIndex === 0}
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="text-center">
                <h2
                  className="font-editorial text-xl sm:text-2xl font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {MONTH_NAMES[monthIndex]} 2027
                </h2>
                <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                  {monthReadCount} de {monthEntries.length} dias lidos
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMonthIndex((m) => Math.min(11, m + 1))}
                disabled={monthIndex === 11}
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Month Strip */}
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 mb-5">
              {MONTH_NAMES.map((name, idx) => {
                const active = idx === monthIndex;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setMonthIndex(idx)}
                    className="min-h-[36px] rounded-lg text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent-fg)' : 'var(--ink-secondary)',
                    }}
                  >
                    {name.slice(0, 3)}
                  </button>
                );
              })}
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1.5 mb-2">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-medium py-1"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                <div key={`empty-${i}`} aria-hidden="true" className="min-h-[48px] sm:min-h-[56px]" />
              ))}

              {monthEntries.map((entry) => {
                const isRead = Boolean(readMap[entry.data]);
                const isSelected = entry.data === selectedDate;
                const isToday = entry.data === activeTodayDate;
                const isFav = Boolean(favoritesMap[entry.data]);
                const hasNote = Boolean(notesMap[entry.data]);
                const isCelebration = entry.data_celebracao;

                return (
                  <button
                    key={entry.data}
                    type="button"
                    onClick={() => onSelectDate(entry.data)}
                    className="min-h-[48px] sm:min-h-[58px] rounded-xl border p-1.5 flex flex-col items-center justify-between cursor-pointer transition-colors relative"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--accent)'
                        : isCelebration
                        ? 'var(--celebration-bg)'
                        : isRead
                        ? 'var(--success-bg)'
                        : 'var(--bg-surface)',
                      borderColor: isToday
                        ? 'var(--accent)'
                        : isCelebration
                        ? 'var(--celebration-border)'
                        : 'var(--border-hairline)',
                      color: isSelected
                        ? 'var(--accent-fg)'
                        : isCelebration
                        ? 'var(--celebration-ink)'
                        : 'var(--ink-primary)',
                    }}
                    aria-label={`${entry.titulo_data}${isRead ? ', lido' : ''}${
                      isCelebration ? ', Dia da Celebração' : ''
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold tabular-nums">
                      {entry.dayOfMonth}
                    </span>

                    <div className="flex items-center gap-0.5 h-3">
                      {isRead && (
                        <Check
                          className="w-3 h-3"
                          style={{ color: isSelected ? 'var(--accent-fg)' : 'var(--success-ink)' }}
                        />
                      )}
                      {isCelebration && (
                        <Sparkles
                          className="w-3 h-3"
                          style={{ color: isSelected ? 'var(--accent-fg)' : 'var(--celebration-ink)' }}
                        />
                      )}
                      {isFav && (
                        <Bookmark
                          className="w-2.5 h-2.5"
                          fill="currentColor"
                          style={{ color: isSelected ? 'var(--accent-fg)' : 'var(--accent)' }}
                        />
                      )}
                      {hasNote && (
                        <FileText
                          className="w-2.5 h-2.5"
                          style={{ color: isSelected ? 'var(--accent-fg)' : 'var(--ink-secondary)' }}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subtle Legend */}
            <div
              className="mt-5 pt-4 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--ink-secondary)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--success-ink)' }} />
                Dia lido
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--celebration-ink)' }} />
                Celebração (22 mar)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Favorito
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Com anotação
              </span>
            </div>
          </section>

          {/* Right Rail: Celebration Highlights & Month Preview */}
          <aside className="lg:col-span-4 space-y-4">
            <section
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--celebration-bg)',
                borderColor: 'var(--celebration-border)',
                color: 'var(--celebration-ink)',
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-semibold">Celebração 2027</h3>
              </div>
              <p className="text-xs leading-relaxed opacity-90 mb-3">
                Leitura especial da semana memorial: 17 a 25 de março de 2027. Data da Celebração:
                segunda-feira, 22 de março.
              </p>
              <button
                type="button"
                onClick={() => onSelectDate('2027-03-22')}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--celebration-ink)',
                  color: 'var(--celebration-bg)',
                }}
              >
                Abrir 22 de março
              </button>
            </section>

            <section
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ink-primary)' }}>
                Textos de {MONTH_NAMES[monthIndex]}
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {monthEntries.map((item) => {
                  const isRead = Boolean(readMap[item.data]);
                  return (
                    <button
                      key={item.data}
                      type="button"
                      onClick={() => onSelectDate(item.data)}
                      className="w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2"
                      style={{
                        backgroundColor:
                          item.data === selectedDate ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-xs font-semibold truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {item.titulo_data}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                          {item.citacao_biblica}
                        </p>
                      </div>
                      {isRead && (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--success-ink)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
};
