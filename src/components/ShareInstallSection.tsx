import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_PUBLIC_NAME,
  getPWABuilderUrl,
  getWhatsAppShareHref,
  loadSavedPublicUrl,
  resolveShareState,
  savePublicUrl,
} from '../utils/shareUrl';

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

  const pwaBuilderHref = shareState.isReady ? getPWABuilderUrl(activeUrl) : '';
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
              Gerar Arquivo .APK (Android)
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              O projeto nativo Capacitor (<code>/android</code>) com o nome <strong>Examine 2027</strong> e o workflow automático <code>build-mobile.yml</code> geram o arquivo <code>app-debug.apk</code> pronto para enviar pelo WhatsApp. Se publicar o site acima, também pode gerar via PWABuilder em 1 clique.
            </p>
          </div>

          {shareState.isReady ? (
            <a
              href={pwaBuilderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent)',
              }}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Empacotar .APK via PWABuilder</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                onNotify(
                  'Salve acima seu link público (ou rode ./gradlew assembleDebug / GitHub Actions em build-mobile.yml) para gerar o .APK.'
                )
              }
              className="min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Como Gerar o .APK</span>
            </button>
          )}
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
              Versão iPhone / iPad (iOS)
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              No Safari, use <strong>Compartilhar → Adicionar à Tela de Início</strong> para instalar com o nome e ícone do Examine 2027 sem precisar de App Store. Para TestFlight/App Store, o projeto <code>/ios</code> e o job macOS em <code>build-mobile.yml</code> já geram o pacote <code>.ipa</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onNotify(
                'No iPhone/iPad: abra seu link público no Safari → toque em Compartilhar → "Adicionar à Tela de Início". Para Xcode, use npm run cap:ios.'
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
            <span>Ver Guia Rápido iOS</span>
          </button>
        </div>
      </div>
    </section>
  );
};
