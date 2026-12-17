import React, { useState } from 'react';
import { X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { DGA_EMBLEM_URL } from '../data/seedAgents';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [dismissed, setDismissed] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);

  return (
    <>
      {/* Subtle Offline Connectivity Banner when actually offline */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 lg:bottom-5 left-4 z-50 bg-amber-600 text-white px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Modo Offline — A usar dados locais sincronizados</span>
        </div>
      )}

      {/* Install Prompt Banner (only when browser fires beforeinstallprompt or on iOS non-standalone) */}
      {!isInstalled && !dismissed && (isInstallable || isIOS) && (
        <div className="no-print fixed bottom-20 lg:bottom-5 right-4 z-50 max-w-xs bg-white border border-slate-200 rounded-2xl shadow-xl p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-[#E2D4B3] p-1 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={DGA_EMBLEM_URL}
              alt="Brasão da República da Guiné-Bissau"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900">Instalar BAF Cartões</p>
            <p className="text-[11px] text-slate-500 truncate">Acesso rápido e offline</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isInstallable) {
                void install();
              } else if (isIOS) {
                setShowIOSModal(true);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-[#0F2A56] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
          >
            Instalar
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showIOSModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-xl space-y-3">
            <h3 className="font-display text-base font-bold text-[#0F2A56]">
              Instalar no iOS Safari
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              1. Toque em <strong>Partilhar</strong> na barra inferior do Safari.
              <br />
              2. Escolha <strong>Adicionar ao ecrã principal</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2 rounded-xl bg-[#0F2A56] text-white text-xs font-semibold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
};
