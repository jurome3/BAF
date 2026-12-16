import React, { useEffect, useState } from 'react';
import { X, RotateCw, FileDown } from 'lucide-react';
import { Agent } from '../types/dga';
import { OfficialDGACard } from './OfficialDGACard';
import { exportAgentCredentialPDF } from '../utils/exportUtils';

interface DigitalIDCardModalProps {
  agent: Agent;
  onClose: () => void;
  onOpenPublicVerify?: (agentId: string) => void;
}

export const DigitalIDCardModal: React.FC<DigitalIDCardModalProps> = ({
  agent,
  onClose,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    const verifyLink = `${window.location.origin}/?verify=${encodeURIComponent(agent.id)}`;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(verifyLink, {
          width: 240,
          margin: 0,
          color: { dark: '#0B1324', light: '#00000000' },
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

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await exportAgentCredentialPDF(agent);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full p-5 sm:p-7 space-y-5">
        {/* Top Bar: Centered Flip Button + Right Close Action */}
        <div className="relative flex items-center justify-center min-h-[38px]">
          <button
            type="button"
            onClick={() => setFlipped((prev) => !prev)}
            className="px-4 py-2 rounded-xl bg-[#F4F6FA] hover:bg-[#E8EEF7] border border-slate-200 text-xs font-semibold text-[#0F2A56] flex items-center gap-2 transition cursor-pointer"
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

        {/* 3D Flip Card Stage (9:5 PVC Standard) */}
        <div className="perspective-1200 w-full max-w-[650px] mx-auto">
          <div
            onClick={() => setFlipped((prev) => !prev)}
            style={{ transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            className={`relative w-full aspect-[9/5] preserve-3d cursor-pointer ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* FRONT FACE */}
            <div className="absolute inset-0 backface-hidden">
              <OfficialDGACard agent={agent} side="front" qrDataUrl={qrUrl} className="shadow-xl" />
            </div>

            {/* BACK FACE */}
            <div className="absolute inset-0 backface-hidden rotate-y-180">
              <OfficialDGACard agent={agent} side="back" qrDataUrl={qrUrl} className="shadow-xl" />
            </div>
          </div>
        </div>

        {/* Bottom Action Button: Centered PDF Export */}
        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="px-5 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>{exportingPdf ? 'A gerar PDF...' : 'Exportar PDF PVC (9×5)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DigitalIDCardModal;
