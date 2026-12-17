import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckSquare,
  ChevronDown,
  ExternalLink,
  FileDown,
  Printer,
  Sliders,
  Square,
} from 'lucide-react';
import { Agent } from '../types/dga';
import { CardPrintSide, CardStudioConfig } from '../types/cardStudio';
import {
  agentToCardMember,
  loadCardStudioConfig,
  saveCardStudioConfig,
} from '../utils/cardStudioStore';
import { exportAgentCredentialPDF } from '../utils/exportUtils';
import { MemberCard } from './MemberCard';
import { PrintStudio } from './PrintStudio';
import { CardDesignerStudio } from './CardDesignerStudio';

interface PrintCardsViewProps {
  agents: Agent[];
  onOpenCredential: (agent: Agent) => void;
  onOpenPrintRoute?: (routePath: string) => void;
}

export const PrintCardsView: React.FC<PrintCardsViewProps> = ({
  agents,
  onOpenCredential,
  onOpenPrintRoute,
}) => {
  const printableAgents = useMemo(() => agents.filter((a) => a.status !== 'FALECIDO'), [agents]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    printableAgents.slice(0, 4).map((a) => a.id)
  );
  const [printSide, setPrintSide] = useState<CardPrintSide>('front');
  const [eligibleOpen, setEligibleOpen] = useState(false);
  const [studioMode, setStudioMode] = useState<'batch' | 'designer'>('batch');
  const [studioConfig, setStudioConfig] = useState<CardStudioConfig>(() =>
    loadCardStudioConfig()
  );
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioInitialIndex, setStudioInitialIndex] = useState(0);
  const [studioMembersOverride, setStudioMembersOverride] = useState<Agent[] | null>(null);

  const handleUpdateConfig = (next: CardStudioConfig) => {
    setStudioConfig(next);
    saveCardStudioConfig(next);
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
  const selectedMembers = useMemo(
    () => selectedAgents.map((a) => agentToCardMember(a)),
    [selectedAgents]
  );

  const studioMembers = useMemo(() => {
    const source = studioMembersOverride || (selectedAgents.length > 0 ? selectedAgents : printableAgents.slice(0, 1));
    return source.map((a) => agentToCardMember(a));
  }, [studioMembersOverride, selectedAgents, printableAgents]);

  const sampleMember = useMemo(
    () => agentToCardMember(selectedAgents[0] || printableAgents[0] || agents[0]),
    [selectedAgents, printableAgents, agents]
  );

  const handleOpenBatchStudio = () => {
    setStudioMembersOverride(null);
    setStudioInitialIndex(0);
    setStudioOpen(true);
  };

  const handleOpenSingleStudio = (agent: Agent) => {
    setStudioMembersOverride([agent]);
    setStudioInitialIndex(0);
    setStudioOpen(true);
  };

  const handleLaunchBulkPrintRoute = () => {
    if (selectedAgents.length === 0) return;
    const ids = selectedAgents.map((a) => encodeURIComponent(a.id)).join(',');
    const route = `/print/bulk?ids=${ids}&side=${printSide}&copies=1`;
    if (onOpenPrintRoute) {
      onOpenPrintRoute(route);
    } else {
      window.history.pushState({}, '', route);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <section className="max-w-7xl mx-auto space-y-5 print:max-w-none print:m-0 print:p-0 print:space-y-0">
      {/* Control Toolbar (hidden on print when PrintStudio modal is open) */}
      <div
        className={`${
          studioOpen ? 'no-print' : 'no-print'
        } bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-3.5`}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900">
              Impressão &amp; Design PVC · Padrão CR-80 (85.6 × 53.98 mm)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sistema de calibração e emissão para impressoras térmicas PVC (Zebra ZC100/ZC300) e navegador.
            </p>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 flex-nowrap shrink-0 overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center p-0.5 sm:p-1 rounded-xl bg-slate-100 border border-slate-200/80 shrink-0">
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
                  className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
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
              className="px-2 sm:px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] sm:text-xs font-semibold text-slate-700 flex items-center gap-1 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {selectedIds.length === printableAgents.length ? (
                <CheckSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F2A56] shrink-0" />
              ) : (
                <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0" />
              )}
              <span>
                {selectedIds.length === printableAgents.length
                  ? 'Desmarcar Todos'
                  : 'Selecionar Todos'}
              </span>
            </button>

            <button
              type="button"
              disabled={selectedAgents.length === 0}
              onClick={handleOpenBatchStudio}
              aria-label={`Imprimir (${selectedAgents.length})`}
              title={`Abrir Estúdio de Impressão (${selectedAgents.length})`}
              className="px-2.5 sm:px-4 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">PrintStudio ({selectedAgents.length})</span>
            </button>
          </div>
        </div>

        {/* Mode Switcher + Direct Thermal Route Bar */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setStudioMode('batch')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                studioMode === 'batch'
                  ? 'bg-white text-[#0F2A56] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Lote &amp; Impressão CR-80</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('designer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                studioMode === 'designer'
                  ? 'bg-white text-[#0F2A56] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Designer &amp; Calibração</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={selectedAgents.length === 0}
              onClick={handleLaunchBulkPrintRoute}
              className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-xs font-bold text-indigo-950 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Rota Térmica Isolada (/print/bulk)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mode 2: Zebra CardStudio Designer & Calibration */}
      {studioMode === 'designer' && sampleMember && (
        <div className="no-print">
          <CardDesignerStudio
            sampleMember={sampleMember}
            config={studioConfig}
            onChangeConfig={handleUpdateConfig}
            onOpenPrintStudio={handleOpenBatchStudio}
          />
        </div>
      )}

      {/* Collapsible Selection Chips Grid (Non-print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setEligibleOpen((prev) => !prev)}
          aria-expanded={eligibleOpen}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs sm:text-sm font-semibold text-slate-800">
              Agentes elegíveis para emissão ({printableAgents.length})
            </span>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              · {selectedIds.length} selecionados
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2A56] shrink-0">
            <span className="hidden sm:inline">{eligibleOpen ? 'Ocultar' : 'Mostrar'}</span>
            <ChevronDown
              className={`w-4.5 h-4.5 text-[#0F2A56] transition-transform duration-200 ${
                eligibleOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {eligibleOpen && (
          <div className="px-5 pb-5 pt-1 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3">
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
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Imprimir Individual no PrintStudio"
                        onClick={() => handleOpenSingleStudio(agent)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-[#0F2A56] cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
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
        )}
      </div>

      {/* Printable Preview Sheet using CR-80 MemberCard (exact 85.6mm x 53.98mm on print) */}
      {studioMode === 'batch' && selectedMembers.length > 0 && (
        <div className={studioOpen ? 'no-print space-y-3' : 'space-y-3'}>
          <p className="no-print text-xs font-semibold text-slate-600">
            Pré-visualização da Folha CR-80 (85.6 × 53.98 mm · Raio 3.18 mm)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:block">
            {selectedMembers.map((member, idx) => (
              <div
                key={member.id}
                className={`bg-white/60 rounded-2xl border border-slate-200/80 p-3 flex flex-col items-center justify-center print:bg-transparent print:border-0 print:p-0 ${
                  idx < selectedMembers.length - 1 ? 'cr80-page-break' : ''
                }`}
              >
                <MemberCard
                  member={member}
                  config={studioConfig}
                  side={printSide}
                  fitContainer
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen PrintStudio Modal (Desktop + Mobile) */}
      <PrintStudio
        isOpen={studioOpen}
        members={studioMembers}
        initialIndex={studioInitialIndex}
        initialSide={printSide}
        config={studioConfig}
        onClose={() => {
          setStudioOpen(false);
          setStudioMembersOverride(null);
        }}
        onOpenPrintRoute={(route) => {
          setStudioOpen(false);
          if (onOpenPrintRoute) {
            onOpenPrintRoute(route);
          } else {
            window.history.pushState({}, '', route);
            window.dispatchEvent(new PopStateEvent('popstate'));
          }
        }}
      />
    </section>
  );
};

export default PrintCardsView;
