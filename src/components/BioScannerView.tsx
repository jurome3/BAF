import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  QrCode,
  Upload,
  Search,
  ShieldCheck,
  AlertTriangle,
  X,
  RotateCw,
} from 'lucide-react';
import { Agent } from '../types/dga';
import { OfficialDGACard } from './OfficialDGACard';
import { fetchPublicVerificationAgent } from '../utils/supabaseApi';

interface BioScannerViewProps {
  agents: Agent[];
  onSelectAgent: (agent: Agent) => void;
  onOpenCredential: (agent: Agent) => void;
}

export const BioScannerView: React.FC<BioScannerViewProps> = ({
  agents,
  onSelectAgent,
  onOpenCredential,
}) => {
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [resultAgent, setResultAgent] = useState<Agent | null>(null);
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [scanMessage, setScanMessage] = useState('');
  const [scanError, setScanError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const resolveCode = async (raw: string) => {
    setScanError('');
    setScanMessage('');
    const cleaned = raw.trim();
    if (!cleaned) return;

    // Extract verify param if full URL
    let lookup = cleaned;
    try {
      const url = new URL(cleaned);
      const verifyParam = url.searchParams.get('verify');
      if (verifyParam) lookup = verifyParam;
    } catch {
      // plain code
    }

    const q = lookup.toLowerCase();
    let matched: Agent | null =
      agents.find(
        (a) =>
          a.id.toLowerCase() === q ||
          a.cardNumber.toLowerCase() === q ||
          a.nfcTagId.toLowerCase() === q
      ) || null;

    if (!matched) {
      matched = await fetchPublicVerificationAgent(lookup);
    }

    if (matched) {
      setCardSide('front');
      setResultAgent(matched);
      setScanMessage(`Cartão oficial validado: ${matched.cardNumber}`);
      stopCamera();
    } else {
      setResultAgent(null);
      setScanError(`Nenhum cartão BAF corresponde ao código "${lookup}".`);
    }
  };

  const startLiveScanner = async () => {
    setScanError('');
    setScanMessage('');
    setResultAgent(null);

    try {
      const [{ default: jsQR }, stream] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        }),
      ]);

      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play();

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = () => {
          if (!streamRef.current || !videoRef.current) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              void resolveCode(decoded.data);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 100);
    } catch {
      setScanError(
        'Não foi possível iniciar a câmara. Pode carregar uma imagem de QR Code ou introduzir o N.º de Cartão.'
      );
      setScanning(false);
    }
  };

  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    const { default: jsQR } = await import('jsqr');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded?.data) {
          void resolveCode(decoded.data);
        } else {
          setScanError('Não foi detetado nenhum QR Code válido na imagem selecionada.');
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2A56]">
              Bio-Scan · Leitor QR e Verificação de Cartões
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Aponte a câmara para o código QR no verso do cartão oficial BAF ou pesquise pelo código.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!scanning ? (
              <button
                type="button"
                onClick={startLiveScanner}
                className="px-4 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Ativar Câmara QR</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Parar Leitura</span>
              </button>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadQrImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Ler Imagem</span>
            </button>
          </div>
        </div>

        {/* Scanner Viewport */}
        <div className="relative rounded-2xl overflow-hidden bg-[#F4F6FA] border border-slate-200 aspect-[16/9] max-h-[340px] flex items-center justify-center">
          {scanning ? (
            <>
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-52 h-52 rounded-2xl border-2 border-[#D4AF37] shadow-[0_0_0_9999px_rgba(15,42,86,0.35)]" />
              </div>
            </>
          ) : (
            <div className="text-center p-6">
              <QrCode className="w-12 h-12 text-[#0F2A56]/35 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700">Pronto para leitura de QR Code</p>
              <p className="text-xs text-slate-500 mt-1">
                Suporta leitura em tempo real por câmara, imagem carregada ou código manual abaixo.
              </p>
            </div>
          )}
        </div>

        {/* Manual Code Lookup */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void resolveCode(manualCode);
          }}
          className="flex gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Validar por N.º Cartão (ex.: BAF-2026-0001) ou NFC Tag..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm text-slate-900 focus:bg-white focus:border-[#0F2A56] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Verificar
          </button>
        </form>

        {scanError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-rose-700 text-xs font-medium">
            <AlertTriangle className="w-4.5 h-4.5 shrink-0" />
            <span>{scanError}</span>
          </div>
        )}

        {resultAgent && (
          <div className="rounded-3xl bg-emerald-50/60 border border-emerald-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                <span>{scanMessage || 'Cartão Oficial Verificado'}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCardSide((prev) => (prev === 'front' ? 'back' : 'front'))
                  }
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#0F2A56] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{cardSide === 'front' ? 'Ver Verso' : 'Ver Frente'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCredential(resultAgent)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F2A56] text-white text-xs font-semibold cursor-pointer"
                >
                  Cartão 3D
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAgent(resultAgent)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Abrir Dossier
                </button>
              </div>
            </div>

            <div className="max-w-[600px] mx-auto">
              <OfficialDGACard agent={resultAgent} side={cardSide} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default BioScannerView;
