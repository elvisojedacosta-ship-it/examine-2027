export interface DailyTextRaw {
  data: string;
  dia_semana: string;
  titulo_data: string;
  texto_versiculo: string;
  citacao_biblica: string;
  comentario: string;
  referencia_estudo: string;
  leitura_celebracao: string | null;
  data_celebracao: boolean;
}

export interface DailyTextEntry extends DailyTextRaw {
  dayOfYear: number;
  monthIndex: number; // 0-11
  dayOfMonth: number; // 1-31
  paragraphs: string[];
}

export interface YearText {
  texto: string;
  citacao: string;
}

export interface PublicationJson {
  titulo: string;
  idioma: string;
  codigo_publicacao: string;
  texto_do_ano: YearText;
  total_dias: number;
  textos_diarios: DailyTextRaw[];
}

export interface PublicationMeta {
  id: 'meta';
  titulo: string;
  idioma: string;
  codigo_publicacao: string;
  texto_do_ano: YearText;
  total_dias: number;
  seededAt: string;
}

export type ThemeMode = 'light' | 'sepia' | 'amoled';
export type FontSizePreset = 'sm' | 'md' | 'lg' | 'xl';
export type LineSpacingPreset = 'compact' | 'comfortable' | 'relaxed';
export type WakeModeOption = 'notification_and_fullscreen' | 'notification_only';
export type AppTab = 'today' | 'calendar' | 'saved' | 'settings';

export interface UserSettings {
  id: 'user_settings';
  theme: ThemeMode;
  fontSize: FontSizePreset;
  lineSpacing: LineSpacingPreset;
  dropCap: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // HH:mm
  wakeModeOption: WakeModeOption;
  autoWakeOnAppOpen: boolean;
  simulatedDate: string | null; // YYYY-MM-DD in 2027 or null for local device date
  lastNotifiedDate: string | null;
  lastNotifiedAt: number | null;
  lastFollowupNotifiedDate: string | null;
  lastWakeShownDate: string | null;
  scheduleOnboardingDone: boolean;
  lastWeeklyCelebrationDate: string | null;
}

export interface ReadProgressRecord {
  date: string;
  readAt: string;
  viaWakeMode: boolean;
}

export interface FavoriteRecord {
  date: string;
  createdAt: string;
}

export interface EncryptedNoteRecord {
  date: string;
  iv: string; // base64
  ciphertext: string; // base64
  updatedAt: string;
}

export interface DecryptedNote {
  date: string;
  text: string;
  updatedAt: string;
}

export interface LocalBackupPayload {
  version: 1;
  exportedAt: string;
  app: 'examine-2027';
  settings: UserSettings;
  readProgress: ReadProgressRecord[];
  favorites: FavoriteRecord[];
  notes: DecryptedNote[];
}
