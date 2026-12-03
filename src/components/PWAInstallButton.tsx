import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || Capacitor.isNativePlatform()) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
          compact ? 'w-full' : ''
        }`}
        style={{
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-fg)',
        }}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar App (PWA)</span>
      </button>
    );
  }

  if (!isIOS && compact) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`min-h-[44px] px-4 py-2 rounded-xl border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
          compact ? 'w-full' : ''
        }`}
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--ink-primary)',
        }}
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'Instalar no iPhone / iPad' : 'Instalar no Celular'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-install-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-6 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 id="mobile-install-title" className="text-base font-semibold">
                {isIOS ? 'Instalar no Safari (iOS)' : 'Instalar no Android / iPhone'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
                aria-label="Fechar instruções"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {isIOS ? (
                <>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>1.</span>
                    <span>
                      Toque no botão <strong className="inline-flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>Compartilhar <Share className="w-3.5 h-3.5 inline" /></strong> na barra do Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>2.</span>
                    <span>
                      Role para baixo e toque em <strong style={{ color: 'var(--ink-primary)' }}>Adicionar à Tela de Início</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>3.</span>
                    <span>
                      Abra o app pelo ícone na tela inicial para leitura 100% offline.
                    </span>
                  </li>
                </>
              ) : (
                <>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>Android:</span>
                    <span>
                      Abra no <strong>Chrome</strong>, toque no menu <strong>⋮</strong> e escolha <strong>Instalar aplicativo</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>iPhone / iPad:</span>
                    <span>
                      Abra no <strong>Safari</strong>, toque em <strong className="inline-flex items-center gap-1" style={{ color: 'var(--ink-primary)' }}>Compartilhar <Share className="w-3.5 h-3.5 inline" /></strong> e depois em <strong>Adicionar à Tela de Início</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>Offline:</span>
                    <span>
                      Todos os 365 dias de 2027 ficam salvos localmente no aparelho.
                    </span>
                  </li>
                </>
              )}
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
