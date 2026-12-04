import { Capacitor } from '@capacitor/core';
import type { DailyTextEntry } from '../types/dailyText';

export const APP_PUBLIC_NAME = 'Examine as Escrituras — 2027';
export const APP_PUBLIC_SLUG = 'examine-2027';
export const DIRECT_APK_DOWNLOAD_URL =
  'https://github.com/elvisojedacosta-ship-it/examine-2027/releases/latest/download/examine-2027.apk';
export const DIRECT_IOS_DOWNLOAD_URL =
  'https://github.com/elvisojedacosta-ship-it/examine-2027/releases/latest/download/Examine2027-iOS-unsigned.ipa';
const STORAGE_KEY = 'examine2027_public_url';

export interface ResolvedShareState {
  url: string;
  isReady: boolean;
  source: 'custom' | 'origin' | 'unconfigured';
}

export function normalizePublicUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    // Block internal ephemeral preview/dev hosts that trigger redirect warnings or 404 externally
    if (
      parsed.hostname.includes('ais-dev-') ||
      parsed.hostname.includes('ais-pre-')
    ) {
      return null;
    }
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return null;
  }
}

export function loadSavedPublicUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) ?? '';
    return normalizePublicUrl(saved) ?? '';
  } catch {
    return '';
  }
}

export function savePublicUrl(rawInput: string): string | null {
  if (typeof window === 'undefined') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return '';
  }
  const normalized = normalizePublicUrl(trimmed);
  if (!normalized) return null;
  try {
    window.localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
  return normalized;
}

export function resolveShareState(savedCustomUrl?: string): ResolvedShareState {
  const custom = normalizePublicUrl(savedCustomUrl ?? loadSavedPublicUrl());
  if (custom) {
    return { url: custom, isReady: true, source: 'custom' };
  }

  if (typeof window === 'undefined' || Capacitor.isNativePlatform()) {
    return { url: '', isReady: false, source: 'unconfigured' };
  }

  const { origin, hostname } = window.location;
  const isPrivateOrLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.includes('ais-dev-') ||
    hostname.includes('ais-pre-');

  if (/^https?:/.test(origin) && !isPrivateOrLocal) {
    return { url: origin, isReady: true, source: 'origin' };
  }

  return { url: '', isReady: false, source: 'unconfigured' };
}

export function getPWABuilderUrl(targetUrl: string): string {
  return `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(targetUrl)}`;
}

export function getWhatsAppShareHref(targetUrl: string): string {
  const message = `${APP_PUBLIC_NAME}\nAcesse e instale no celular (leitura 100% offline):\n${targetUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDailyTextHref(entry: DailyTextEntry): string {
  const parts: string[] = [
    `*${entry.titulo_data}*`,
    '',
    `“${entry.texto_versiculo}” — _${entry.citacao_biblica}_`,
    '',
    ...entry.paragraphs,
  ];

  if (entry.leitura_celebracao) {
    parts.push('', `Leitura da Celebração: ${entry.leitura_celebracao}`);
  }
  if (entry.referencia_estudo) {
    parts.push('', `Fonte: ${entry.referencia_estudo}`);
  }
  parts.push('', APP_PUBLIC_NAME);

  return `https://wa.me/?text=${encodeURIComponent(parts.join('\n'))}`;
}
