import type {
  DailyTextEntry,
  DailyTextRaw,
  LocalBackupPayload,
  UserSettings,
} from '../types/dailyText';

/**
 * Strips any control characters or HTML-like angle brackets to guarantee strict plain-text safety.
 */
export function sanitizePlainText(input: unknown, maxLength = 20000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .slice(0, maxLength);
}

export function isValidDate2027(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== 'string') return false;
  if (!/^2027-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Maps any local device date to 2027-MM-DD (handling Feb 29 -> Feb 28 since 2027 is non-leap)
 * or uses simulatedDate when configured by the user.
 */
export function resolveActiveDate2027(simulatedDate: string | null): {
  activeDate: string;
  isSimulated: boolean;
  deviceDateIso: string;
} {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const deviceDateIso = `${y}-${m}-${d}`;

  if (simulatedDate && isValidDate2027(simulatedDate)) {
    return {
      activeDate: simulatedDate,
      isSimulated: true,
      deviceDateIso,
    };
  }

  // Synchronize with 2027 calendar using the device's local month & day
  const safeDay = m === '02' && d === '29' ? '28' : d;
  const synced2027 = `2027-${m}-${safeDay}`;

  return {
    activeDate: isValidDate2027(synced2027) ? synced2027 : '2027-01-01',
    isSimulated: false,
    deviceDateIso,
  };
}

/**
 * Losslessly normalizes raw entries from textos_diarios_2027.json where an em-dash
 * inside a scripture caused the source split across texto_versiculo / citacao_biblica / comentario.
 */
export function normalizeDailyEntry(raw: DailyTextRaw, index: number): DailyTextEntry {
  let textoVersiculo = sanitizePlainText(raw.texto_versiculo).trim();
  let citacaoBiblica = sanitizePlainText(raw.citacao_biblica).trim();
  let comentario = sanitizePlainText(raw.comentario).trim();

  // Case 1: citation does not contain chapter:verse (em-dash occurred inside verse)
  const hasVerseRef = /\d+:\d+/.test(citacaoBiblica);
  if (!hasVerseRef && citacaoBiblica.length > 0) {
    const glue = citacaoBiblica.startsWith(',') ? '' : ' ';
    const combined = `${textoVersiculo} —${glue}${citacaoBiblica} ${comentario}`.trim();
    const match = combined.match(
      /^([\s\S]+?)\s*—\s*([1-3]?\s*[A-Za-zÀ-ÿ]+\.?\s*\d+:\d+[^.]*\.)\s*([\s\S]*)$/
    );
    if (match) {
      textoVersiculo = match[1].trim();
      citacaoBiblica = match[2].trim();
      comentario = match[3].trim();
    }
  } else if (comentario.length === 0) {
    // Case 2: comentario is empty and texto_versiculo holds "verse — ref. commentary"
    if (textoVersiculo.includes(' — ')) {
      const idx = textoVersiculo.indexOf(' — ');
      const versePart = textoVersiculo.slice(0, idx).trim();
      const rest = textoVersiculo.slice(idx + 3).trim();
      const refMatch = rest.match(
        /^([1-3]?\s*[A-Za-zÀ-ÿ]+\.?\s*\d+:\d+[^.]*\.)\s*([\s\S]*)$/
      );
      if (refMatch) {
        textoVersiculo = versePart;
        const origCit = citacaoBiblica;
        citacaoBiblica = refMatch[1].trim();
        comentario = origCit ? `${refMatch[2].trim()} — ${origCit}`.trim() : refMatch[2].trim();
      }
    } else {
      // Case 3: comentario is empty and citacao_biblica holds "Ref. Commentary..."
      const citMatch = citacaoBiblica.match(
        /^([1-3]?\s*[A-Za-zÀ-ÿ]+\.?\s*\d+:\d+[^.]*\.)\s+([\s\S]+)$/
      );
      if (citMatch) {
        citacaoBiblica = citMatch[1].trim();
        comentario = citMatch[2].trim();
      }
    }
  }

  const [, mStr, dStr] = raw.data.split('-');
  const monthIndex = Math.max(0, Math.min(11, Number(mStr) - 1));
  const dayOfMonth = Number(dStr) || 1;

  // Split commentary cleanly into readable paragraphs if long, keeping natural breaks
  const rawParagraphs = comentario
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    data: raw.data,
    dia_semana: sanitizePlainText(raw.dia_semana),
    titulo_data: sanitizePlainText(raw.titulo_data),
    texto_versiculo: textoVersiculo,
    citacao_biblica: citacaoBiblica,
    comentario,
    referencia_estudo: sanitizePlainText(raw.referencia_estudo),
    leitura_celebracao: raw.leitura_celebracao
      ? sanitizePlainText(raw.leitura_celebracao)
      : null,
    data_celebracao: Boolean(raw.data_celebracao),
    dayOfYear: index + 1,
    monthIndex,
    dayOfMonth,
    paragraphs: rawParagraphs.length > 0 ? rawParagraphs : comentario ? [comentario] : [],
  };
}

export function validateBackupPayload(input: unknown): LocalBackupPayload | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (obj.app !== 'examine-2027' || obj.version !== 1) return null;
  if (!Array.isArray(obj.readProgress) || !Array.isArray(obj.favorites) || !Array.isArray(obj.notes)) {
    return null;
  }

  const rawSettings = (obj.settings || {}) as Partial<UserSettings>;
  const settings: UserSettings = {
    id: 'user_settings',
    theme:
      rawSettings.theme === 'sepia' || rawSettings.theme === 'amoled' || rawSettings.theme === 'light'
        ? rawSettings.theme
        : 'light',
    fontSize:
      rawSettings.fontSize === 'sm' ||
      rawSettings.fontSize === 'md' ||
      rawSettings.fontSize === 'lg' ||
      rawSettings.fontSize === 'xl'
        ? rawSettings.fontSize
        : 'md',
    lineSpacing:
      rawSettings.lineSpacing === 'compact' ||
      rawSettings.lineSpacing === 'comfortable' ||
      rawSettings.lineSpacing === 'relaxed'
        ? rawSettings.lineSpacing
        : 'comfortable',
    dropCap: typeof rawSettings.dropCap === 'boolean' ? rawSettings.dropCap : true,
    reminderEnabled: Boolean(rawSettings.reminderEnabled),
    reminderTime:
      typeof rawSettings.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(rawSettings.reminderTime)
        ? rawSettings.reminderTime
        : '07:00',
    wakeModeOption:
      rawSettings.wakeModeOption === 'notification_only'
        ? 'notification_only'
        : 'notification_and_fullscreen',
    autoWakeOnAppOpen:
      typeof rawSettings.autoWakeOnAppOpen === 'boolean' ? rawSettings.autoWakeOnAppOpen : true,
    simulatedDate: isValidDate2027(rawSettings.simulatedDate) ? rawSettings.simulatedDate : null,
    lastNotifiedDate: isValidDate2027(rawSettings.lastNotifiedDate)
      ? rawSettings.lastNotifiedDate
      : null,
    lastNotifiedAt:
      typeof rawSettings.lastNotifiedAt === 'number' && Number.isFinite(rawSettings.lastNotifiedAt)
        ? rawSettings.lastNotifiedAt
        : null,
    lastFollowupNotifiedDate: isValidDate2027(rawSettings.lastFollowupNotifiedDate)
      ? rawSettings.lastFollowupNotifiedDate
      : null,
    lastWakeShownDate: isValidDate2027(rawSettings.lastWakeShownDate)
      ? rawSettings.lastWakeShownDate
      : null,
    scheduleOnboardingDone:
      typeof rawSettings.scheduleOnboardingDone === 'boolean'
        ? rawSettings.scheduleOnboardingDone
        : false,
    lastWeeklyCelebrationDate: isValidDate2027(rawSettings.lastWeeklyCelebrationDate)
      ? rawSettings.lastWeeklyCelebrationDate
      : null,
  };

  const readProgress = obj.readProgress
    .filter(
      (r): r is { date: string; readAt: string; viaWakeMode: boolean } =>
        Boolean(r && typeof r === 'object' && isValidDate2027((r as { date?: unknown }).date))
    )
    .map((r) => ({
      date: r.date,
      readAt: sanitizePlainText(r.readAt || new Date().toISOString(), 64),
      viaWakeMode: Boolean(r.viaWakeMode),
    }));

  const favorites = obj.favorites
    .filter(
      (f): f is { date: string; createdAt: string } =>
        Boolean(f && typeof f === 'object' && isValidDate2027((f as { date?: unknown }).date))
    )
    .map((f) => ({
      date: f.date,
      createdAt: sanitizePlainText(f.createdAt || new Date().toISOString(), 64),
    }));

  const notes = obj.notes
    .filter(
      (n): n is { date: string; text: string; updatedAt: string } =>
        Boolean(
          n &&
            typeof n === 'object' &&
            isValidDate2027((n as { date?: unknown }).date) &&
            typeof (n as { text?: unknown }).text === 'string'
        )
    )
    .map((n) => ({
      date: n.date,
      text: sanitizePlainText(n.text, 10000),
      updatedAt: sanitizePlainText(n.updatedAt || new Date().toISOString(), 64),
    }));

  return {
    version: 1,
    exportedAt: sanitizePlainText(obj.exportedAt || new Date().toISOString(), 64),
    app: 'examine-2027',
    settings,
    readProgress,
    favorites,
    notes,
  };
}
