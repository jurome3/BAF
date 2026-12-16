import React, { useMemo, useState } from 'react';
import { Printer, CheckSquare, Square, FileDown, BadgeCheck, FileImage } from 'lucide-react';
import { Agent } from '../types/dga';
import { OfficialDGACard } from './OfficialDGACard';
import { exportAgentCredentialPDF, exportBlankCardTemplateJPG } from '../utils/exportUtils';

interface PrintCardsViewProps {
  agents: Agent[];
  onOpenCredential: (agent: Agent) => void;
}

export const PrintCardsView: React.FC<PrintCardsViewProps> = ({ agents, onOpenCredential }) => {
  const printableAgents = useMemo(() => agents.filter((a) => a.status !== 'FALECIDO'), [agents]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    printableAgents.slice(0, 4).map((a) => a.id)
  );
  const [printSide, setPrintSide] = useState<'front' | 'back' | 'both'>('front');
  const [exportingTemplate, setExportingTemplate] = useState(false);
  const [templateInfo, setTemplateInfo] = useState<string>('');

  const handleDownloadBlankTemplate = async () => {
    setExportingTemplate(true);
    try {
      const info = await exportBlankCardTemplateJPG();
      setTemplateInfo(`${info.width}×${info.height} · ${info.sizeKb} KB`);
    } finally {
      setExportingTemplate(false);
    }
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (selectedIds.length === printableAgents.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(printableAgents.map((a) => a.id));
    }
  };

  const selectedAgents = printableAgents.filter((a) => selectedIds.includes(a.id));

  return (
    <section className="max-w-7xl mx-auto space-y-6">
      {/* Control Toolbar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Impressão em Placa PVC · Padrão 9×5 (90 × 50 mm)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Selecione os efetivos da Brigada de Acção Fiscal (BAF) para imprimir diretamente no formato 9×5 cm ou exportar em PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            {(
              [
                { id: 'front', label: 'Frente' },
                { id: 'back', label: 'Verso' },
                { id: 'both', label: 'Frente e Verso' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPrintSide(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  printSide === opt.id
                    ? 'bg-white text-[#0F2A56] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
          >
            {selectedIds.length === printableAgents.length ? (
              <CheckSquare className="w-4 h-4 text-[#0F2A56]" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>
              {selectedIds.length === printableAgents.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingTemplate}
            onClick={handleDownloadBlankTemplate}
            className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-xs font-semibold text-[#9A6E04] flex items-center gap-2 cursor-pointer"
          >
            <FileImage className="w-4 h-4" />
            <span>
              {exportingTemplate
                ? 'A gerar...'
                : templateInfo
                ? `Modelo Sem Dados (${templateInfo})`
                : 'Modelo Sem Dados (KB)'}
            </span>
          </button>

          <button
            type="button"
            disabled={selectedAgents.length === 0}
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir ({selectedAgents.length})</span>
          </button>
        </div>
      </div>

      {/* Selection Chips Grid (Non-print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
        <p className="text-xs font-semibold text-slate-600 mb-3">
          Agentes elegíveis para emissão ({printableAgents.length})
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {printableAgents.map((agent) => {
            const checked = selectedIds.includes(agent.id);
            return (
              <div
                key={agent.id}
                onClick={() => toggleId(agent.id)}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                  checked
                    ? 'bg-[#F4F7FC] border-[#0F2A56]/50'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {checked ? (
                    <CheckSquare className="w-4.5 h-4.5 text-[#0F2A56] shrink-0" />
                  ) : (
                    <Square className="w-4.5 h-4.5 text-slate-300 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{agent.fullName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{agent.cardNumber}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    title="Pré-visualizar 3D"
                    onClick={() => onOpenCredential(agent)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-[#0F2A56] cursor-pointer"
                  >
                    <BadgeCheck className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Exportar PDF"
                    onClick={() => void exportAgentCredentialPDF(agent)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Printable Preview Sheet using OfficialDGACard (exact 90x50mm on print) */}
      {selectedAgents.length > 0 && (
        <div className="space-y-3">
          <p className="no-print text-xs font-semibold text-slate-600">
            Pré-visualização da Folha de Impressão Oficial (90 × 50 mm)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:flex print:flex-wrap print:gap-[6mm]">
            {selectedAgents.map((agent) => (
              <React.Fragment key={agent.id}>
                {(printSide === 'front' || printSide === 'both') && (
                  <div className="print-card-break pvc-print-card">
                    <OfficialDGACard agent={agent} side="front" className="h-full w-full" />
                  </div>
                )}
                {(printSide === 'back' || printSide === 'both') && (
                  <div className="print-card-break pvc-print-card">
                    <OfficialDGACard agent={agent} side="back" className="h-full w-full" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default PrintCardsView;
