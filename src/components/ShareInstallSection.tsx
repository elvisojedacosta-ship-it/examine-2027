import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_PUBLIC_NAME,
  DIRECT_APK_DOWNLOAD_URL,
  getWhatsAppShareHref,
  loadSavedPublicUrl,
  resolveShareState,
  savePublicUrl,
} from '../utils/shareUrl';

const GITHUB_RELEASE_API =
  'https://api.github.com/repos/elvisojedacosta-ship-it/examine-2027/releases/latest';
const GITHUB_ACTIONS_API =
  'https://api.github.com/repos/elvisojedacosta-ship-it/examine-2027/actions/runs?per_page=1';
const GITHUB_ACTIONS_URL =
  'https://github.com/elvisojedacosta-ship-it/examine-2027/actions';

interface ShareInstallSectionProps {
  onNotify: (message: string) => void;
}

export const ShareInstallSection: React.FC<ShareInstallSectionProps> = ({ onNotify }) => {
  const isNative = Capacitor.isNativePlatform();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [savedCustomUrl, setSavedCustomUrl] = useState<string>(() => loadSavedPublicUrl());
  const [urlInput, setUrlInput] = useState<string>(() => loadSavedPublicUrl());
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [checkingApk, setCheckingApk] = useState(false);
  const [apkStatusNote, setApkStatusNote] = useState<string | null>(null);

  const shareState = resolveShareState(savedCustomUrl);
  const activeUrl = shareState.url;

  useEffect(() => {
    if (!shareState.isReady || !activeUrl) {
      setQrDataUrl('');
      return;
    }

    let active = true;
    QRCode.toDataURL(activeUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#1E3A5F',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeUrl, shareState.isReady]);

  const handleSavePublicUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const res = savePublicUrl(urlInput);
    if (res === null) {
      onNotify(
        'Informe um endereço público válido com o nome do app (ex.: https://examine-2027.netlify.app), sem links temporários de preview.'
      );
      return;
    }
    setSavedCustomUrl(res);
    setUrlInput(res);
    onNotify(
      res
        ? 'Link público salvo! QR Code e compartilhamento atualizados com o nome do app.'
        : 'Link personalizado removido.'
    );
  };

  const handleCopyShareLink = async () => {
    if (!activeUrl) return;
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopiedLink(true);
      onNotify('Link copiado! Envie para celulares Android ou iPhone.');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onNotify(`Copie este link: ${activeUrl}`);
    }
  };

  const handleNativeShare = async () => {
    if (!activeUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: APP_PUBLIC_NAME,
          text: `${APP_PUBLIC_NAME} — Leitura diária offline para Android e iPhone.`,
          url: activeUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyShareLink();
  };

  const handleDownloadQrSvg = async () => {
    if (!activeUrl) return;
    try {
      const svgString = await QRCode.toString(activeUrl, {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#1E3A5F',
          light: '#FFFFFF',
        },
      });
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'examine-2027-qrcode.svg';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      onNotify('QR Code salvo em SVG com o endereço do aplicativo.');
    } catch {
      onNotify('Não foi possível gerar o arquivo SVG do QR Code.');
    }
  };

  const handleInstallNow = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onNotify('Aplicativo instalado neste aparelho com suporte offline!');
      }
      return;
    }
    if (isIOS) {
      onNotify(
        'No iPhone/iPad: toque em Compartilhar no Safari e escolha "Adicionar à Tela de Início".'
      );
      return;
    }
    onNotify(
      'No Android Chrome: toque no menu (⋮) e selecione "Instalar aplicativo" ou "Adicionar à tela inicial".'
    );
  };

  const handleDownloadApk = async () => {
    setCheckingApk(true);
    setApkStatusNote(null);
    try {
      const releaseRes = await fetch(GITHUB_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (releaseRes.ok) {
        const data = (await releaseRes.json()) as {
          assets?: Array<{ name?: string; browser_download_url?: string }>;
        };
        const apkAsset = data.assets?.find(
          (a) => a.name?.endsWith('.apk') && a.browser_download_url
        );
        if (apkAsset?.browser_download_url) {
          const link = document.createElement('a');
          link.href = apkAsset.browser_download_url;
          link.download = apkAsset.name || 'examine-2027.apk';
          document.body.appendChild(link);
          link.click();
          link.remove();
          onNotify('Download do examine-2027.apk iniciado!');
          return;
        }
      }

      // Check latest GitHub Actions run status to give honest feedback instead of 404
      const actionsRes = await fetch(GITHUB_ACTIONS_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (actionsRes.ok) {
        const runsData = (await actionsRes.json()) as {
          workflow_runs?: Array<{ status?: string; conclusion?: string | null }>;
        };
        const latest = runsData.workflow_runs?.[0];
        if (latest?.status === 'in_progress' || latest?.status === 'queued') {
          setApkStatusNote(
            'O arquivo .apk ainda está sendo compilado no GitHub (leva cerca de 3 minutos). Aguarde um instante e toque novamente.'
          );
          return;
        }
        if (latest?.conclusion === 'failure') {
          setApkStatusNote(
            'A compilação do APK no GitHub Actions encontrou um erro. Toque em "Ver Compilação no GitHub" abaixo para conferir.'
          );
          return;
        }
      }

      // Fallback direct URL attempt
      const fallbackLink = document.createElement('a');
      fallbackLink.href = DIRECT_APK_DOWNLOAD_URL;
      fallbackLink.download = 'examine-2027.apk';
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      fallbackLink.remove();
    } catch {
      setApkStatusNote(
        'Não foi possível verificar o arquivo agora. Confira na aba Actions do GitHub se a geração do APK já concluiu.'
      );
    } finally {
      setCheckingApk(false);
    }
  };

  const whatsAppHref = shareState.isReady ? getWhatsAppShareHref(activeUrl) : '';

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2
            className="text-base font-semibold flex items-center gap-2"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Share2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>Compartilhar {APP_PUBLIC_NAME} (Android APK e iOS)</span>
          </h2>
          <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Configure um endereço público com o nome do app (sem redirecionamento nem erro 404) para compartilhar por QR Code, WhatsApp e gerar os pacotes <strong>.APK</strong> e <strong>iOS</strong>.
          </p>
        </div>

        {!isNative && !isInstalled && (
          <button
            type="button"
            onClick={handleInstallNow}
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>{isInstallable ? 'Instalar Agora' : 'Como Instalar Aqui'}</span>
          </button>
        )}
      </div>

      {/* Campo para endereço público com o nome do app */}
      <form
        onSubmit={handleSavePublicUrl}
        className="rounded-xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <label
          htmlFor="custom-public-url"
          className="text-xs font-semibold flex items-center gap-1.5"
          style={{ color: 'var(--ink-primary)' }}
        >
          <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>Link público do aplicativo (com o nome Examine 2027)</span>
        </label>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="custom-public-url"
            type="text"
            inputMode="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://examine-2027.netlify.app"
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            Salvar Link do App
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {shareState.isReady ? (
            <>
              Endereço ativo:{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>{activeUrl}</strong> — pronto para abrir direto em Android e iOS sem avisos.
            </>
          ) : (
            <>
              O ambiente atual é apenas um preview privado (por isso links automáticos geram aviso ou 404). Publique a pasta <code>dist</code> gratuitamente com o nome <strong>examine-2027</strong> (via Netlify Drop, Vercel ou GitHub Pages) e cole o endereço acima para liberar o QR Code e o link direto.
            </>
          )}
        </p>
      </form>

      {/* Opção 1: QR Code + WhatsApp + Compartilhamento */}
      {shareState.isReady && (
        <div
          className="rounded-xl border p-4 sm:p-5 flex flex-col md:flex-row items-center gap-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="shrink-0 flex flex-col items-center gap-2">
            <div
              className="w-36 h-36 rounded-xl border bg-white p-2 flex items-center justify-center overflow-hidden"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code para abrir Examine as Escrituras 2027 em outro celular"
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrCode className="w-10 h-10 opacity-40" style={{ color: 'var(--ink-muted)' }} />
              )}
            </div>
            <button
              type="button"
              onClick={handleDownloadQrSvg}
              className="min-h-[36px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar QR Code</span>
            </button>
          </div>

          <div className="flex-1 min-w-0 w-full space-y-3">
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {APP_PUBLIC_NAME}
              </p>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                Aponte a câmera de outro celular para o QR Code ou envie o convite abaixo. Ao abrir no Chrome (Android) ou Safari (iOS), o leitor funciona 100% offline.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Share2 className="w-4 h-4" />
                <span>Compartilhar App</span>
              </button>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--ink-primary)',
                }}
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Copiado' : 'Copiar Link'}</span>
              </button>

              <a
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--ink-primary)',
                }}
              >
                <MessageCircle className="w-4 h-4" style={{ color: '#15803d' }} />
                <span>Enviar no WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Opção 2: Pacotes Nativos .APK (Android) e iOS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className="rounded-xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Baixar Aplicativo Android (.APK)
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Clique no botão abaixo para baixar o arquivo <strong>examine-2027.apk</strong> diretamente para instalar ou enviar pelo WhatsApp.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleDownloadApk}
              disabled={checkingApk}
              className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              {checkingApk ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>{checkingApk ? 'Verificando APK…' : 'Baixar APK Direto (Android)'}</span>
            </button>

            {apkStatusNote && (
              <div className="space-y-1.5">
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {apkStatusNote}
                </p>
                <a
                  href={GITHUB_ACTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Ver Compilação no GitHub</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <div
          className="rounded-xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Instalar no iPhone / iPad (iOS)
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              No iPhone, abra o link no <strong>Safari</strong>, toque em <strong>Compartilhar</strong> e escolha <strong>Adicionar à Tela de Início</strong> para abrir em tela cheia e funcionar 100% offline.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onNotify(
                'No iPhone/iPad: abra o link no Safari → toque em Compartilhar → "Adicionar à Tela de Início".'
              )
            }
            className="min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Ver Passo a Passo iOS</span>
          </button>
        </div>
      </div>
    </section>
  );
};
