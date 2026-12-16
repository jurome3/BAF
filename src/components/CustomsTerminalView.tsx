import React, { useMemo, useState } from 'react';
import { Search, BadgeCheck, FileSpreadsheet, ExternalLink, Copy, Check } from 'lucide-react';
import { Agent, DEPARTMENT_LABELS } from '../types/dga';
import { formatDisplayDate, formatValidityDate } from '../utils/offlineStore';
import { exportAgentsCSV } from '../utils/exportUtils';

interface CustomsTerminalViewProps {
  agents: Agent[];
  initialQuery?: string;
  onSelectAgent: (agent: Agent) => void;
  onOpenCredential: (agent: Agent) => void;
}

export const CustomsTerminalView: React.FC<CustomsTerminalViewProps> = ({
  agents,
  initialQuery = '',
  onSelectAgent,
  onOpenCredential,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.cardNumber.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.nfcTagId.toLowerCase().includes(q) ||
        a.postLocation.toLowerCase().includes(q) ||
        a.rankTitle.toLowerCase().includes(q) ||
        a.bloodType.toLowerCase().includes(q) ||
        DEPARTMENT_LABELS[a.department].toLowerCase().includes(q)
    );
  }, [agents, query]);

  const copyVerifyLink = (agentId: string) => {
    const link = `${window.location.origin}/?verify=${encodeURIComponent(agentId)}`;
    navigator.clipboard?.writeText(link).catch(() => undefined);
    setCopiedId(agentId);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <section className="max-w-7xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F2A56]">
              Terminal de Consulta e Verificação · BAF
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pesquisa rápida por número de cartão, identificador NFC, nome, posto ou departamento.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportAgentsCSV(results, 'Consulta_BAF_Guine_Bissau.csv')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Exportar Tabela CSV</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Introduza N.º Cartão (ex.: BAF-2026-0001), Tag NFC, Posto ou Nome..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:bg-white focus:border-[#0F2A56] focus:outline-none focus:ring-2 focus:ring-[#0F2A56]/10"
          />
        </div>
      </div>

      {/* High-Density Institutional Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFBFD] border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">N.º Cartão</th>
                <th className="py-3 px-4">Agente</th>
                <th className="py-3 px-4">Departamento / Posto</th>
                <th className="py-3 px-4">NFC</th>
                <th className="py-3 px-4">Validade</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {results.map((agent) => (
                <tr key={agent.id} className="hover:bg-[#F8FAFD] transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-[#0F2A56] whitespace-nowrap">
                    {agent.cardNumber}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{agent.fullName}</p>
                    <p className="text-[11px] text-slate-500">{agent.rankTitle}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-800">{DEPARTMENT_LABELS[agent.department]}</p>
                    <p className="text-[11px] text-slate-500 max-w-[240px] truncate">
                      {agent.postLocation}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    {agent.nfcTagId}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    {formatDisplayDate(agent.issueDate)} →{' '}
                    {formatValidityDate(agent.issueDate, agent.validUntil)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-semibold">
                    <span
                      className={
                        agent.status === 'ATIVO'
                          ? 'text-emerald-700'
                          : agent.status === 'RESERVA'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }
                    >
                      {agent.status === 'ATIVO'
                        ? 'Ativo'
                        : agent.status === 'RESERVA'
                        ? 'Reserva'
                        : 'Falecido'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenCredential(agent)}
                        title="Abrir Credencial 3D"
                        className="p-1.5 rounded-lg border border-slate-200 hover:border-[#0F2A56] text-[#0F2A56] cursor-pointer"
                      >
                        <BadgeCheck className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyVerifyLink(agent.id)}
                        title="Copiar link de verificação pública"
                        className="p-1.5 rounded-lg border border-slate-200 hover:border-[#0F2A56] text-slate-600 cursor-pointer"
                      >
                        {copiedId === agent.id ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectAgent(agent)}
                        title="Abrir Dossier"
                        className="p-1.5 rounded-lg border border-slate-200 hover:border-[#0F2A56] text-slate-600 cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {results.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Nenhum registo encontrado para esta pesquisa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default CustomsTerminalView;
