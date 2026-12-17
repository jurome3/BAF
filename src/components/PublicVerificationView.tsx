import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, RotateCw } from 'lucide-react';
import { Agent } from '../types/dga';
import { DGA_EMBLEM_URL } from '../data/seedAgents';
import { OfficialDGACard } from './OfficialDGACard';

interface PublicVerificationViewProps {
  agent: Agent | null;
  queriedId: string;
  onExit?: () => void;
}

export const PublicVerificationView: React.FC<PublicVerificationViewProps> = ({
  agent,
  queriedId,
}) => {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const isValid = agent && agent.status === 'ATIVO';

  return (
    <div className="min-h-screen baf-canvas-bg flex flex-col items-center justify-center px-3 sm:px-6 py-6 sm:py-10">
      <div className="w-full max-w-[680px] space-y-4">
        {/* Institutional Header Bar */}
        <div className="bg-[#0F2A56] rounded-2xl px-5 py-4 border-b-[3px] border-[#D4AF37] shadow-sm flex items-center gap-3">
          <img
            src={DGA_EMBLEM_URL}
            alt="Brasão da República da Guiné-Bissau"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl bg-white p-1 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.16em] text-amber-300 uppercase">
              REPÚBLICA DA GUINÉ-BISSAU
            </p>
            <h1 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
              BRIGADA DE ACÇÃO FISCAL (BAF)
            </h1>
            <p className="text-[11px] text-slate-300">Verificação Oficial por Código QR</p>
          </div>
        </div>

        {!agent ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Credencial Não Encontrada
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              O identificador <span className="font-mono font-semibold">{queriedId}</span> não
              consta nos registos oficiais da Brigada de Acção Fiscal (BAF).
            </p>
          </div>
        ) : (
          <>
            {/* Status + Side Toggle Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                className={`flex-1 min-w-[230px] rounded-2xl px-4 py-2.5 border flex items-center gap-2.5 ${
                  isValid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {isValid ? (
                  <ShieldCheck className="w-4.5 h-4.5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4.5 h-4.5 shrink-0 text-amber-600" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isValid
                      ? 'Cartão Oficial Autêntico · Em Serviço Ativo'
                      : agent.status === 'RESERVA'
                      ? 'Agente em Quadro de Reserva'
                      : 'Registo de Arquivo de Honra (Inativo)'}
                  </p>
                  <p className="text-[11px] opacity-85 font-mono">{agent.cardNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSide('front')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    side === 'front'
                      ? 'bg-[#0F2A56] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Frente
                </button>
                <button
                  type="button"
                  onClick={() => setSide('back')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    side === 'back'
                      ? 'bg-[#0F2A56] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Verso
                </button>
              </div>
            </div>

            {/* Official PVC Card Model */}
            <div className="bg-white/60 rounded-3xl border border-slate-200/80 p-2.5 sm:p-4 shadow-sm">
              <OfficialDGACard agent={agent} side={side} />
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0F2A56] inline-flex items-center gap-2 shadow-2xs transition cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{side === 'front' ? 'Ver Verso do Cartão' : 'Ver Frente do Cartão'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PublicVerificationView;
