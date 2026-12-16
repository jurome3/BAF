import React from 'react';
import { ShieldCheck, AlertTriangle, ArrowLeft } from 'lucide-react';
import { Agent, DEPARTMENT_LABELS } from '../types/dga';
import { DGA_EMBLEM_URL } from '../data/seedAgents';
import { formatDisplayDate, formatValidityDate } from '../utils/offlineStore';

interface PublicVerificationViewProps {
  agent: Agent | null;
  queriedId: string;
  onExit: () => void;
}

export const PublicVerificationView: React.FC<PublicVerificationViewProps> = ({
  agent,
  queriedId,
  onExit,
}) => {
  const isValid = agent && agent.status === 'ATIVO';

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-[#0F2A56] px-6 py-5 text-center border-b-[3px] border-[#D4AF37]">
          <img
            src={DGA_EMBLEM_URL}
            alt="Brasão BAF"
            referrerPolicy="no-referrer"
            className="w-14 h-14 mx-auto rounded-xl bg-white p-1 object-contain mb-2.5"
          />
          <p className="text-[10px] font-bold tracking-[0.16em] text-amber-300">
            REPÚBLICA DA GUINÉ-BISSAU
          </p>
          <h1 className="font-display text-base font-extrabold text-white mt-0.5">
            BRIGADA DE ACÇÃO FISCAL (BAF)
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">Verificação Pública de Credencial</p>
        </div>

        <div className="p-6 space-y-5">
          {!agent ? (
            <div className="text-center space-y-3 py-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Credencial Não Encontrada
              </h2>
              <p className="text-xs text-slate-600">
                O identificador <span className="font-mono font-semibold">{queriedId}</span> não
                consta nos registos oficiais da Brigada de Acção Fiscal (BAF).
              </p>
            </div>
          ) : (
            <>
              <div
                className={`rounded-2xl p-3.5 border flex items-center gap-3 ${
                  isValid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {isValid ? (
                  <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="text-xs font-bold">
                    {isValid
                      ? 'Cartão Autêntico · Em Serviço Ativo'
                      : agent.status === 'RESERVA'
                      ? 'Agente em Quadro de Reserva'
                      : 'Registo de Arquivo de Honra (Inativo)'}
                  </p>
                  <p className="text-[11px] opacity-85 font-mono">{agent.cardNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-20 h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                  {agent.photoUrl && (
                    <img
                      src={agent.photoUrl}
                      alt={agent.fullName}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-top ${
                        agent.status === 'FALECIDO' ? 'grayscale' : ''
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-slate-900 leading-tight">
                    {agent.fullName}
                  </h2>
                  <p className="text-xs font-semibold text-[#B8860B] mt-1">{agent.rankTitle}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{agent.operationalRole}</p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs border-t border-slate-100 pt-2">
                <div className="py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Departamento</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {DEPARTMENT_LABELS[agent.department]}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Posto / Unidade</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {agent.postLocation}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Emissão / Validade</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatDisplayDate(agent.issueDate)} →{' '}
                    {formatValidityDate(agent.issueDate, agent.validUntil)}
                  </span>
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onExit}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar à Aplicação BAF</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PublicVerificationView;
