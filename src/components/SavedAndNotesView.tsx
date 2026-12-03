import React, { useMemo, useState } from 'react';
import { Bookmark, FileText, Lock, Trash2 } from 'lucide-react';
import type {
  DailyTextEntry,
  DecryptedNote,
  FavoriteRecord,
} from '../types/dailyText';

interface SavedAndNotesViewProps {
  entriesByDate: Record<string, DailyTextEntry>;
  favoritesMap: Record<string, FavoriteRecord>;
  notesMap: Record<string, DecryptedNote>;
  onSelectDate: (date: string) => void;
  onRemoveFavorite: (date: string) => void;
  onDeleteNote: (date: string) => void;
}

export const SavedAndNotesView: React.FC<SavedAndNotesViewProps> = ({
  entriesByDate,
  favoritesMap,
  notesMap,
  onSelectDate,
  onRemoveFavorite,
  onDeleteNote,
}) => {
  const [segment, setSegment] = useState<'favorites' | 'notes'>('favorites');

  const favoriteItems = useMemo(() => {
    return Object.values(favoritesMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((fav) => ({ fav, entry: entriesByDate[fav.date] }))
      .filter((x): x is { fav: FavoriteRecord; entry: DailyTextEntry } => Boolean(x.entry));
  }, [favoritesMap, entriesByDate]);

  const noteItems = useMemo(() => {
    return Object.values(notesMap)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((note) => ({ note, entry: entriesByDate[note.date] }))
      .filter((x): x is { note: DecryptedNote; entry: DailyTextEntry } => Boolean(x.entry));
  }, [notesMap, entriesByDate]);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-28 md:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest mb-1" style={{ color: 'var(--ink-muted)' }}>
            Acervo Pessoal
          </p>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Favoritos e Anotações
          </h1>
        </div>

        {/* Segmented Filter Tabs */}
        <div
          className="inline-grid grid-cols-2 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => setSegment('favorites')}
            className="min-h-[40px] px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: segment === 'favorites' ? 'var(--bg-surface-elevated)' : 'transparent',
              color: segment === 'favorites' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Favoritos ({favoriteItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSegment('notes')}
            className="min-h-[40px] px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: segment === 'notes' ? 'var(--bg-surface-elevated)' : 'transparent',
              color: segment === 'notes' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            }}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Anotações ({noteItems.length})</span>
          </button>
        </div>
      </div>

      {segment === 'favorites' ? (
        favoriteItems.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Bookmark className="w-8 h-8 mx-auto mb-3 opacity-50" style={{ color: 'var(--ink-muted)' }} />
            <p className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Nenhum texto favoritado ainda
            </p>
            <p className="text-xs mt-1 max-w-sm mx-auto" style={{ color: 'var(--ink-muted)' }}>
              Toque no ícone de marcador durante a leitura diária para guardar textos que desejar revisitar.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {favoriteItems.map(({ fav, entry }) => (
              <article
                key={fav.date}
                className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(entry.data)}
                  className="text-left cursor-pointer group"
                >
                  <p className="text-xs font-semibold tabular-nums mb-1.5" style={{ color: 'var(--accent)' }}>
                    {entry.titulo_data} · {entry.citacao_biblica}
                  </p>
                  <p
                    className="font-editorial italic text-base leading-relaxed line-clamp-3 group-hover:underline"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    “{entry.texto_versiculo}”
                  </p>
                </button>

                <div
                  className="pt-3 border-t flex items-center justify-between text-xs"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDate(entry.data)}
                    className="font-medium cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Ler dia completo
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(entry.data)}
                    className="min-h-[36px] px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-label="Remover favorito"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : noteItems.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <Lock className="w-8 h-8 mx-auto mb-3 opacity-50" style={{ color: 'var(--ink-muted)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Nenhuma anotação criptografada salva
          </p>
          <p className="text-xs mt-1 max-w-sm mx-auto" style={{ color: 'var(--ink-muted)' }}>
            Suas anotações são criptografadas no dispositivo via Web Crypto API (AES-GCM) e nunca saem do navegador.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {noteItems.map(({ note, entry }) => (
            <article
              key={note.date}
              className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => onSelectDate(entry.data)}
                    className="text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {entry.titulo_data}
                  </button>
                  <span
                    className="inline-flex items-center gap-1 text-[11px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Lock className="w-3 h-3" />
                    AES-GCM
                  </span>
                </div>
                <p
                  className="text-sm leading-relaxed whitespace-pre-wrap"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {note.text}
                </p>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between text-xs"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(entry.data)}
                  className="font-medium cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Editar no texto do dia
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(note.date)}
                  className="min-h-[36px] px-2.5 rounded-lg flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Apagar</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
