import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { DIRECT_APK_DOWNLOAD_URL } from './shareUrl';

export const GITHUB_RELEASE_API =
  'https://api.github.com/repos/elvisojedacosta-ship-it/examine-2027/releases/latest';

export interface InstalledAppInfo {
  isNative: boolean;
  platform: string;
  versionName: string;
  buildNumber: number | null;
}

export interface RemoteReleaseInfo {
  remoteBuild: number | null;
  apkDownloadUrl: string;
  updatedAt: string | null;
}

export interface UpdateCheckResult {
  installed: InstalledAppInfo;
  pwaUpdateFound: boolean;
  remoteRelease: RemoteReleaseInfo | null;
  hasNewerApk: boolean;
  statusMessage: string;
}

function parseEnvBuildNumber(): number | null {
  const raw = import.meta.env.VITE_APP_BUILD;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function getInstalledAppInfo(): Promise<InstalledAppInfo> {
  const isNative = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();
  const envBuild = parseEnvBuildNumber();

  if (isNative) {
    try {
      const info = await CapApp.getInfo();
      const nativeBuild = Number(info.build);
      const buildNumber =
        Number.isFinite(nativeBuild) && nativeBuild > 0 ? nativeBuild : envBuild;
      return {
        isNative: true,
        platform,
        versionName: info.version || (buildNumber ? `1.0.${buildNumber}` : '1.0'),
        buildNumber,
      };
    } catch {
      return {
        isNative: true,
        platform,
        versionName: envBuild ? `1.0.${envBuild}` : '1.0',
        buildNumber: envBuild,
      };
    }
  }

  return {
    isNative: false,
    platform: 'web',
    versionName: envBuild ? `1.0.${envBuild}` : 'Web / PWA',
    buildNumber: envBuild,
  };
}

async function checkPwaServiceWorkerUpdate(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;

    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(() => window.location.reload(), 300);
      return true;
    }

    await reg.update();

    const candidate = reg.installing || reg.waiting;
    if (!candidate) return false;

    const waitingBeforeWait = reg.waiting as ServiceWorker | null;
    if (waitingBeforeWait) {
      waitingBeforeWait.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(() => window.location.reload(), 300);
      return true;
    }

    const becameReady = await new Promise<boolean>((resolve) => {
      const timeout = window.setTimeout(() => resolve(true), 2200);
      candidate.addEventListener('statechange', () => {
        if (candidate.state === 'installed' || candidate.state === 'activated') {
          window.clearTimeout(timeout);
          resolve(true);
        }
      });
    });

    const waitingAfter = reg.waiting as ServiceWorker | null;
    if (becameReady && waitingAfter) {
      waitingAfter.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(() => window.location.reload(), 300);
    }

    return becameReady;
  } catch {
    return false;
  }
}

export async function fetchLatestApkRelease(): Promise<RemoteReleaseInfo | null> {
  try {
    const res = await fetch(GITHUB_RELEASE_API, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      body?: string;
      published_at?: string;
      assets?: Array<{
        name?: string;
        browser_download_url?: string;
        updated_at?: string;
      }>;
    };

    const buildMatch = typeof data.body === 'string' ? data.body.match(/Build #(\d+)/i) : null;
    const remoteBuild = buildMatch ? Number(buildMatch[1]) : null;
    const apkAsset = data.assets?.find(
      (a) => a.name?.endsWith('.apk') && a.browser_download_url
    );

    return {
      remoteBuild: Number.isFinite(remoteBuild) ? remoteBuild : null,
      apkDownloadUrl: apkAsset?.browser_download_url || DIRECT_APK_DOWNLOAD_URL,
      updatedAt: apkAsset?.updated_at || data.published_at || null,
    };
  } catch {
    return null;
  }
}

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  const installed = await getInstalledAppInfo();

  const [pwaUpdateFound, remoteRelease] = await Promise.all([
    installed.isNative ? Promise.resolve(false) : checkPwaServiceWorkerUpdate(),
    fetchLatestApkRelease(),
  ]);

  const remoteBuild = remoteRelease?.remoteBuild ?? null;
  const hasNewerApk = Boolean(
    installed.isNative &&
      remoteBuild !== null &&
      (installed.buildNumber === null || remoteBuild > installed.buildNumber)
  );

  let statusMessage = 'Seu aplicativo já está atualizado.';

  if (!installed.isNative) {
    if (pwaUpdateFound) {
      statusMessage = 'Nova versão encontrada! Aplicando atualização automaticamente…';
    } else if (remoteRelease?.remoteBuild) {
      statusMessage = `Versão Web/PWA atualizada. Último APK Android disponível: Compilação #${remoteRelease.remoteBuild}.`;
    } else {
      statusMessage = 'Você já está usando a versão Web/PWA mais recente.';
    }
  } else {
    if (!remoteRelease) {
      statusMessage =
        'Não foi possível verificar agora (verifique sua conexão com a internet).';
    } else if (hasNewerApk && remoteBuild !== null) {
      statusMessage = `Nova atualização disponível (Compilação #${remoteBuild}). Toque em "Baixar e Atualizar (.APK)" para instalar por cima sem perder seus dados.`;
    } else if (installed.buildNumber !== null && remoteBuild !== null) {
      statusMessage = `Seu aplicativo já está na versão mais recente (Compilação #${installed.buildNumber}).`;
    } else {
      statusMessage =
        'Versão mais recente encontrada no servidor. Você pode baixar o pacote de atualização abaixo.';
    }
  }

  return {
    installed,
    pwaUpdateFound,
    remoteRelease,
    hasNewerApk,
    statusMessage,
  };
}
