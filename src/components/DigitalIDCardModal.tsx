import React, { useCallback, useEffect, useState } from 'react';
import { X, RotateCw } from 'lucide-react';
import { Agent } from '../types/dga';
import {
  CARD_BG_ROSETTE_URL,
  CARD_BG_WAVES_URL,
  CARD_SEAL_URL,
  COMMANDER_STAMP_URL,
  GB_CREST_URL,
} from '../utils/cardAssets';
import { OfficialDGACard } from './OfficialDGACard';

interface DigitalIDCardModalProps {
  agent: Agent;
  onClose: () => void;
  onOpenPublicVerify?: (agentId: string) => void;
}

const BafSealLoader: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="A carregar cartão oficial BAF"
    className="flex flex-col items-center justify-center gap-3.5 select-none"
  >
    <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
      {/* Subtle circular seal track */}
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="#FFFEFA"
          stroke="#E5D7B8"
          strokeWidth="3.5"
        />
        <circle
          cx="60"
          cy="60"
          r="45"
          fill="none"
          stroke="#D8C292"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.75"
        />
      </svg>

      {/* Animated circular loading border */}
      <svg
        viewBox="0 0 120 120"
        style={{ animationDuration: '1.15s' }}
        className="absolute inset-0 w-full h-full animate-spin"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bafLoaderRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A94F48" />
            <stop offset="50%" stopColor="#B0843C" />
            <stop offset="100%" stopColor="#467C65" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="url(#bafLoaderRingGrad)"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeDasharray="92 240"
        />
      </svg>

      {/* Center BAF seal lettering (exact styling from OfficialDGACard seal) */}
      <svg
        viewBox="0 0 120 120"
        className="relative z-10 w-[76%] h-[76%]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bafLoaderTextGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A94F48" />
            <stop offset="50%" stopColor="#B0843C" />
            <stop offset="100%" stopColor="#467C65" />
          </linearGradient>
        </defs>
        <text
          x="60"
          y="62"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="url(#bafLoaderTextGrad)"
          fillOpacity="0.88"
          stroke="#3C2D22"
          strokeWidth="0.85"
          strokeOpacity="0.55"
          paintOrder="stroke fill"
          fontSize="30"
          fontWeight="900"
          letterSpacing="3.5"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          BAF
        </text>
      </svg>
    </div>

    <p className="font-display text-xs sm:text-[13px] font-bold tracking-wide text-[#0F2A56]">
      A carregar cartão oficial...
    </p>
  </div>
);

export const DigitalIDCardModal: React.FC<DigitalIDCardModalProps> = ({
  agent,
  onClose,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [frontReady, setFrontReady] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [forceReady, setForceReady] = useState(false);

  const handleFrontReady = useCallback(() => {
    setFrontReady(true);
  }, []);

  useEffect(() => {
    setFrontReady(false);
    setAssetsReady(false);
    setMinDelayDone(false);
    setForceReady(false);

    let active = true;

    const minTimer = window.setTimeout(() => {
      if (active) setMinDelayDone(true);
    }, 650);

    const maxTimer = window.setTimeout(() => {
      if (active) setForceReady(true);
    }, 3500);

    const urlsToPreload = [
      CARD_BG_WAVES_URL,
      CARD_BG_ROSETTE_URL,
      CARD_SEAL_URL,
      GB_CREST_URL,
      COMMANDER_STAMP_URL,
      ...(agent.photoUrl ? [agent.photoUrl] : []),
    ];

    Promise.all(
      urlsToPreload.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          })
      )
    ).then(() => {
      if (active) setAssetsReady(true);
    });

    return () => {
      active = false;
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [agent.id, agent.photoUrl]);

  useEffect(() => {
    let active = true;
    const verifyLink = `${window.location.origin}/?verify=${encodeURIComponent(agent.id)}`;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(verifyLink, {
          width: 360,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#000000', light: '#FFFFFF' },
        })
      )
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [agent.id]);

  const isCardLoaded = (frontReady && assetsReady && Boolean(qrUrl) && minDelayDone) || forceReady;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full p-5 sm:p-7 space-y-5">
        {/* Top Bar: Centered Flip Button + Right Close Action */}
        <div className="relative flex items-center justify-center min-h-[38px]">
          <button
            type="button"
            disabled={!isCardLoaded}
            onClick={() => setFlipped((prev) => !prev)}
            className="px-4 py-2 rounded-xl bg-[#F4F6FA] hover:bg-[#E8EEF7] disabled:opacity-50 disabled:cursor-not-allowed border border-slate-200 text-xs font-semibold text-[#0F2A56] flex items-center gap-2 transition cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>{flipped ? 'Ver Frente' : 'Virar Verso'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-0 w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Flip Card Stage (9:5 PVC Standard) with BAF Seal Circular Loading State */}
        <div className="relative perspective-1200 w-full max-w-[650px] mx-auto">
          {!isCardLoaded && (
            <div className="absolute inset-0 z-20 rounded-2xl bg-[#FAF6EC]/95 border border-[#DFC99B] flex items-center justify-center shadow-inner">
              <BafSealLoader />
            </div>
          )}

          <div
            onClick={() => {
              if (isCardLoaded) setFlipped((prev) => !prev);
            }}
            style={{
              transition:
                'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
              WebkitTransformStyle: 'preserve-3d',
            }}
            className={`relative w-full aspect-[9/5] preserve-3d ${
              isCardLoaded ? 'opacity-100 cursor-pointer' : 'opacity-0 pointer-events-none'
            } ${flipped ? 'rotate-y-180' : 'rotate-y-0'}`}
          >
            {/* FRONT FACE */}
            <div
              style={{ WebkitBackfaceVisibility: 'hidden', backfaceVisibility: 'hidden' }}
              className={`absolute inset-0 w-full h-full backface-hidden flip-face-front ${
                flipped ? 'pointer-events-none' : ''
              }`}
            >
              <OfficialDGACard
                agent={agent}
                side="front"
                qrDataUrl={qrUrl}
                onReady={handleFrontReady}
                className="shadow-xl h-full"
              />
            </div>

            {/* BACK FACE */}
            <div
              style={{ WebkitBackfaceVisibility: 'hidden', backfaceVisibility: 'hidden' }}
              className={`absolute inset-0 w-full h-full backface-hidden flip-face-back ${
                !flipped ? 'pointer-events-none' : ''
              }`}
            >
              <OfficialDGACard
                agent={agent}
                side="back"
                qrDataUrl={qrUrl}
                className="shadow-xl h-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DigitalIDCardModal;
