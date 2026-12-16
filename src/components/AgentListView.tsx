import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Droplets,
  FileDown,
  FileText,
  LayoutGrid,
  List,
  Pencil,
  Search,
  SearchCode,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Agent,
  BLOOD_TYPES,
  BloodType,
  DEPARTMENT_LABELS,
  DEPARTMENT_SHORT_LABELS,
  DepartmentId,
  RankCategory,
  UserPermissions,
} from '../types/dga';
import { GB_CREST_URL } from './OfficialDGACard';
import { formatDisplayDate, getAgentPatente } from '../utils/offlineStore';
import { exportAgentCredentialPDF, exportAgentWord } from '../utils/exportUtils';

interface AgentListViewProps {
  agents: Agent[];
  title: string;
  subtitle?: string;
  fixedDepartment?: DepartmentId;
  permissions: UserPermissions;
  onSelectAgent: (agent: Agent) => void;
  onEditAgent: (agent: Agent) => void;
  onOpenCredential: (agent: Agent) => void;
  onInspectTerminal: (agent: Agent) => void;
  onAddAgent: () => void;
}

type SortOption = 'card_asc' | 'card_desc' | 'name_asc';
type ViewMode = 'grid' | 'list';

const RANK_CATEGORIES: RankCategory[] = [
  'Quadros Superiores',
  'Verificadores e Fiscais',
  'Agentes Operacionais',
];

function compactPostLocation(post: string): string {
  if (!post) return '—';
  const beforeDash = post.split('—')[0].trim();
  if (beforeDash.length <= 24) return beforeDash;
  return `${beforeDash.slice(0, 22)}…`;
}

export const AgentListView: React.FC<AgentListViewProps> = ({
  agents,
  title,
  fixedDepartment,
  permissions,
  onSelectAgent,
  onEditAgent,
  onOpenCredential,
  onInspectTerminal,
  onAddAgent,
}) => {
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState<DepartmentId | ''>('');
  const [selectedRank, setSelectedRank] = useState<RankCategory | ''>('');
  const [selectedBlood, setSelectedBlood] = useState<BloodType | ''>('');
  const [sortBy, setSortBy] = useState<SortOption>('card_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleCount, setVisibleCount] = useState(24);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(24);
  }, [search, selectedDept, selectedRank, selectedBlood, fixedDepartment, sortBy]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  // Scoped base list (respects fixedDepartment when viewing a specific unit)
  const scopedAgents = useMemo(() => {
    if (!fixedDepartment) return agents;
    return agents.filter((ag) => ag.department === fixedDepartment);
  }, [agents, fixedDepartment]);

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedAgents.filter((ag) => {
      if (!fixedDepartment && selectedDept && ag.department !== selectedDept) return false;
      if (selectedRank && ag.rankCategory !== selectedRank) return false;
      if (selectedBlood && ag.bloodType !== selectedBlood) return false;

      if (!q) return true;
      return (
        ag.fullName.toLowerCase().includes(q) ||
        ag.cardNumber.toLowerCase().includes(q) ||
        ag.operationalRole.toLowerCase().includes(q) ||
        ag.rankTitle.toLowerCase().includes(q) ||
        getAgentPatente(ag).toLowerCase().includes(q) ||
        ag.postLocation.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.fullName.localeCompare(b.fullName, 'pt');
      if (sortBy === 'card_desc') return b.cardNumber.localeCompare(a.cardNumber);
      return a.cardNumber.localeCompare(b.cardNumber);
    });
  }, [scopedAgents, search, fixedDepartment, selectedDept, selectedRank, selectedBlood, sortBy]);

  const displayedAgents = filteredAgents.slice(0, visibleCount);
  const activeFilterCount =
    (!fixedDepartment && selectedDept ? 1 : 0) + (selectedRank ? 1 : 0) + (selectedBlood ? 1 : 0);

  return (
    <section
      aria-label={title}
      className="max-w-7xl mx-auto rounded-3xl bg-[#FBF9F3] border border-[#E5DCC7] shadow-sm overflow-hidden"
    >
      {/* 1. EXECUTIVE NAVY INSTITUTIONAL HEADER + GOLD ORNAMENTAL TRIM */}
      <div className="relative bg-gradient-to-r from-[#091D40] via-[#0F2A56] to-[#091D40] text-white px-4 sm:px-7 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Crest & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={GB_CREST_URL}
              alt="Brasão da República da Guiné-Bissau"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-xs sm:text-sm font-extrabold tracking-[0.02em] text-white uppercase truncate">
                REPÚBLICA DA GUINÉ-BISSAU • BRIGADA DE ACÇÃO FISCAL
              </p>
              <p className="text-[11px] text-[#E6D3A3] truncate">
                BAF • Sistema Integrado de Gestão de Recursos Humanos
              </p>
            </div>
          </div>

          {/* Center Hanging Medallion Ornament (Desktop) */}
          <div
            aria-hidden="true"
            className="hidden xl:flex flex-col items-center pointer-events-none select-none"
          >
            <div className="flex h-3 w-5 overflow-hidden rounded-t-xs border border-white/25">
              <span className="w-1/2 bg-[#CE1126]" />
              <span className="w-1/2 bg-[#009E49]" />
            </div>
            <div className="w-6 h-6 -mt-0.5 rounded-full bg-gradient-to-br from-[#FFF099] via-[#D4AF37] to-[#9A6E04] border border-[#FFF5C0] shadow-md flex items-center justify-center text-[#091D40] text-[10px] font-black">
              ★
            </div>
          </div>

          {/* Right Quick Action */}
          <div className="flex items-center gap-2">
            {permissions.canAddAgents && (
              <button
                type="button"
                onClick={onAddAgent}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#E7C667] to-[#C6992A] hover:from-[#F2D57E] hover:to-[#D4A637] text-[#091D40] text-[11.5px] font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Novo Agente</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Geometric Gold/Tricolor Ornamental Strip */}
      <div
        aria-hidden="true"
        className="h-2 w-full border-y border-[#B89036]/60"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #D4AF37 0 6px, #0F2A56 6px 12px, #CE1126 12px 15px, #009E49 15px 18px)',
        }}
      />

      {/* MAIN CONTENT BODY */}
      <div className="p-4 sm:p-6 lg:p-7 space-y-5">
        {/* 2. FULL-WIDTH PILL SEARCH BAR (WITH INTEGRATED FILTER ICON ON RIGHT) + VIEW TOGGLE */}
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-3" ref={popoverRef}>
          {/* Main Search Bar occupying primary horizontal width */}
          <div className="flex-1 flex items-center bg-white rounded-full border border-[#0F2A56]/75 focus-within:border-[#0F2A56] focus-within:ring-2 focus-within:ring-[#0F2A56]/12 shadow-2xs transition overflow-hidden">
            <Search className="w-4.5 h-4.5 text-[#334E7B] ml-4 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por nome, nº de cartão, patente, posto ou função..."
              className="w-full py-2.5 sm:py-3 px-3 text-sm bg-transparent text-slate-900 placeholder:text-[#5B6B82] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-1.5 mr-1 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                aria-label="Limpar pesquisa"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <span aria-hidden="true" className="h-5 w-px bg-slate-200 shrink-0" />
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-label="Abrir filtros"
              title="Filtros"
              className={`relative px-4 py-2.5 sm:py-3 flex items-center justify-center transition cursor-pointer shrink-0 ${
                filterOpen || activeFilterCount > 0
                  ? 'text-[#0F2A56] bg-[#EEF3FB]'
                  : 'text-[#334E7B] hover:text-[#0F2A56] hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4.5 h-4.5" />
              {activeFilterCount > 0 && (
                <span className="ml-1.5 font-mono text-[10px] font-extrabold bg-[#0F2A56] text-white w-4 h-4 rounded-full flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Grid / List View Mode Toggle */}
          <div className="self-end sm:self-auto flex items-center bg-[#FFFEFA] p-1 rounded-full border border-[#DFC99B] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#FAF0D5] text-[#0F2A56] border border-[#DFC58A]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grelha</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#FAF0D5] text-[#0F2A56] border border-[#DFC58A]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
          </div>

          {/* Integrated Filters Popover */}
          {filterOpen && (
            <div className="absolute right-0 top-full mt-2 w-full sm:w-[400px] bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] shadow-xl p-5 z-30 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0F2A56]">
                  Filtros e Ordenação
                </h3>
                {(activeFilterCount > 0 || sortBy !== 'card_asc') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDept('');
                      setSelectedRank('');
                      setSelectedBlood('');
                      setSortBy('card_asc');
                    }}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>

              {!fixedDepartment && (
                <div>
                  <label className="block text-xs font-semibold text-[#6B5D45] mb-1.5">
                    Unidade / Departamento
                  </label>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(['DIRECAO_GERAL', 'FISCALIZACAO', 'FRONTEIRAS'] as DepartmentId[]).map(
                      (dept) => (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => setSelectedDept(selectedDept === dept ? '' : dept)}
                          className={`px-3 py-2 rounded-xl text-left text-xs font-semibold border transition cursor-pointer ${
                            selectedDept === dept
                              ? 'bg-[#0F2A56] text-white border-[#0F2A56]'
                              : 'bg-[#FAF6EC] text-slate-700 border-[#E5D7B8] hover:bg-[#F3E9D2]'
                          }`}
                        >
                          {DEPARTMENT_LABELS[dept]}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#6B5D45] mb-1.5">
                  Quadro / Grupo
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {RANK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedRank(selectedRank === cat ? '' : cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        selectedRank === cat
                          ? 'bg-[#0F2A56] text-white border-[#0F2A56]'
                          : 'bg-[#FAF6EC] text-slate-700 border-[#E5D7B8] hover:bg-[#F3E9D2]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B5D45] mb-1.5">
                  Grupo Sanguíneo
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {BLOOD_TYPES.map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => setSelectedBlood(selectedBlood === bt ? '' : bt)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                        selectedBlood === bt
                          ? 'bg-[#C81E2B] text-white border-[#C81E2B]'
                          : 'bg-[#FAF6EC] text-slate-700 border-[#E5D7B8] hover:bg-[#F3E9D2]'
                      }`}
                    >
                      {bt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B5D45] mb-1.5">
                  Ordenar por
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Ordenar por"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6EC] border border-[#E5D7B8] text-xs font-semibold text-[#0F2A56] focus:outline-none focus:border-[#0F2A56] cursor-pointer"
                >
                  <option value="card_asc">Nº de Cartão (Crescente)</option>
                  <option value="card_desc">Nº de Cartão (Decrescente)</option>
                  <option value="name_asc">Nome (A–Z)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Active Filter Removal Chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {!fixedDepartment && selectedDept && (
              <button
                type="button"
                onClick={() => setSelectedDept('')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0F2A56] text-white font-semibold cursor-pointer"
              >
                <span>{DEPARTMENT_SHORT_LABELS[selectedDept]}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedRank && (
              <button
                type="button"
                onClick={() => setSelectedRank('')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF0D5] border border-[#D4B46A] text-[#7A5610] font-semibold cursor-pointer"
              >
                <span>{selectedRank}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedBlood && (
              <button
                type="button"
                onClick={() => setSelectedBlood('')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 border border-rose-200 text-[#B91C1C] font-semibold cursor-pointer"
              >
                <span>Sangue {selectedBlood}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* 4. EMPTY STATE OR GRID / LIST CONTENT */}
        {filteredAgents.length === 0 ? (
          <div className="bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] p-12 text-center">
            <p className="font-display text-base font-bold text-[#0F2A56]">
              Nenhum agente corresponde aos critérios selecionados
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Ajuste a pesquisa, limpe os filtros ativos ou registe um novo efetivo da BAF.
            </p>
            {permissions.canAddAgents && (
              <button
                type="button"
                onClick={onAddAgent}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2A56] text-white text-sm font-semibold hover:bg-[#16386F] transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Novo Registo de Agente</span>
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {displayedAgents.map((agent) => {
              const isDeceased = agent.status === 'FALECIDO';
              const patente = getAgentPatente(agent);
              const statusMeta =
                agent.status === 'ATIVO'
                  ? {
                      label: 'Ativo',
                      cls: 'bg-emerald-50 border-emerald-200 text-emerald-700',
                      dot: 'bg-emerald-500',
                    }
                  : agent.status === 'RESERVA'
                  ? {
                      label: 'Reserva',
                      cls: 'bg-amber-50 border-amber-200 text-amber-800',
                      dot: 'bg-amber-500',
                    }
                  : {
                      label: 'Honra',
                      cls: 'bg-rose-50 border-rose-200 text-rose-700',
                      dot: 'bg-rose-600',
                    };

              return (
                <article
                  key={agent.id}
                  onClick={() => onSelectAgent(agent)}
                  className="group relative bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] hover:border-[#C29734] p-[5px] shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col"
                >
                  <div className="rounded-xl border border-[#EDE0C4] overflow-hidden flex flex-col flex-1 bg-[#FFFEFA]">
                    {/* Portrait Photo Area */}
                    <div className="relative aspect-[3/3.3] bg-white overflow-hidden">
                      {agent.photoUrl ? (
                        <img
                          src={agent.photoUrl}
                          alt={agent.fullName}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03] ${
                            isDeceased ? 'grayscale contrast-110' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#E8EEF7] text-[#0F2A56] font-display text-3xl font-bold">
                          {agent.fullName
                            .split(' ')
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join('')}
                        </div>
                      )}

                      {/* Top-Left Red Blood Type Pill */}
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#C81E2B] text-white text-[11px] font-mono font-bold shadow-xs flex items-center gap-1">
                        <Droplets className="w-3 h-3" />
                        <span>{agent.bloodType}</span>
                      </span>

                      {/* Top-Right Dark Navy Department Pill */}
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#0F2A56] text-white text-[10.5px] font-bold shadow-xs">
                        {DEPARTMENT_SHORT_LABELS[agent.department]}
                      </span>

                      {/* FALECIDO Stamp */}
                      {isDeceased && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <div className="px-4 py-1.5 border-[3px] border-[#C81E2B] bg-white/90 text-[#C81E2B] font-display font-extrabold text-sm tracking-[0.2em] uppercase -rotate-12 shadow-lg animate-pulse">
                            FALECIDO
                          </div>
                        </div>
                      )}

                      {/* Hover Quick Actions Sidebar */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-2.5 right-2.5 flex items-center gap-1 opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-200 z-10"
                      >
                        <button
                          type="button"
                          title="Ver Credencial 3D"
                          onClick={() => onOpenCredential(agent)}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-[#0F2A56] text-[#0F2A56] hover:text-white shadow-sm border border-[#DFC99B] flex items-center justify-center transition cursor-pointer"
                        >
                          <BadgeCheck className="w-3.5 h-3.5" />
                        </button>
                        {permissions.canEditAgents && (
                          <button
                            type="button"
                            title="Editar Agente"
                            onClick={() => onEditAgent(agent)}
                            className="w-7 h-7 rounded-lg bg-white/95 hover:bg-[#0F2A56] text-slate-700 hover:text-white shadow-sm border border-[#DFC99B] flex items-center justify-center transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Consulta no Terminal"
                          onClick={() => onInspectTerminal(agent)}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-[#0F2A56] text-slate-700 hover:text-white shadow-sm border border-[#DFC99B] flex items-center justify-center transition cursor-pointer"
                        >
                          <SearchCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Exportar Cartão PDF"
                          onClick={() => void exportAgentCredentialPDF(agent)}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-rose-600 text-rose-600 hover:text-white shadow-sm border border-[#DFC99B] flex items-center justify-center transition cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Exportar Dossier Word"
                          onClick={() => exportAgentWord(agent)}
                          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-sky-700 text-sky-700 hover:text-white shadow-sm border border-[#DFC99B] flex items-center justify-center transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Subtle Gold Filigree Divider */}
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full bg-gradient-to-r from-[#EDE0C4] via-[#D4AF37]/65 to-[#EDE0C4]"
                    />

                    {/* Card Details Body */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#FAF6EC] border border-[#E2D2AE] font-mono text-[11px] font-bold text-[#3C3424]">
                          Nº : {agent.cardNumber}
                        </span>

                        <h3 className="font-display text-[15px] font-extrabold text-[#0F2A56] mt-1.5 leading-snug group-hover:text-[#8A681F] transition-colors line-clamp-1">
                          {agent.fullName}
                        </h3>

                        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-[#FAF0D5] border border-[#DFC58A] text-[11px] font-bold text-[#7A5610] line-clamp-1">
                          {patente}
                        </span>

                        <p className="text-[11.5px] font-medium text-slate-600 mt-1 line-clamp-1">
                          {agent.rankTitle}
                        </p>

                        <p className="text-[10.5px] text-slate-500 mt-1.5 flex items-center justify-between gap-2">
                          <span className="truncate">
                            <strong className="font-semibold text-slate-600">Lotação:</strong>{' '}
                            {compactPostLocation(agent.postLocation)}
                          </span>
                          <span className="shrink-0 font-mono">
                            {formatDisplayDate(agent.issueDate)}
                          </span>
                        </p>
                      </div>

                      {/* Footer Link + Status Pill */}
                      <div className="mt-3 pt-2 border-t border-[#EFE7D6] flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#0F2A56] group-hover:text-[#8A681F] transition-colors">
                          <span>Ver Dossier</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${statusMeta.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                          <span>{statusMeta.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* List View */
          <div className="bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DBC0] bg-[#FAF4E4] text-[10.5px] font-bold uppercase tracking-wider text-[#7A5610]">
                    <th className="py-3 px-4">Agente</th>
                    <th className="py-3 px-4">Nº Cartão</th>
                    <th className="py-3 px-4">Categoria Militar</th>
                    <th className="py-3 px-4">Função</th>
                    <th className="py-3 px-4">Unidade</th>
                    <th className="py-3 px-4">Sangue</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7D6] text-xs">
                  {displayedAgents.map((agent) => {
                    const patente = getAgentPatente(agent);
                    const statusLabel =
                      agent.status === 'ATIVO'
                        ? 'Ativo'
                        : agent.status === 'RESERVA'
                        ? 'Reserva'
                        : 'Honra';
                    const statusCls =
                      agent.status === 'ATIVO'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : agent.status === 'RESERVA'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700';

                    return (
                      <tr
                        key={agent.id}
                        onClick={() => onSelectAgent(agent)}
                        className="hover:bg-[#FAF6EC]/70 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {agent.photoUrl ? (
                              <img
                                src={agent.photoUrl}
                                alt={agent.fullName}
                                className="w-9 h-9 rounded-lg object-cover object-top border border-[#DFC99B] shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-[#E8EEF7] text-[#0F2A56] font-bold flex items-center justify-center shrink-0">
                                {agent.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <span className="font-display font-bold text-[#0F2A56] whitespace-nowrap">
                              {agent.fullName}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold text-[#3C3424] whitespace-nowrap">
                          {agent.cardNumber}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-[#FAF0D5] border border-[#DFC58A] font-bold text-[#7A5610]">
                            {patente}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{agent.rankTitle}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-[#0F2A56]">
                          {DEPARTMENT_SHORT_LABELS[agent.department]}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#C81E2B] text-white font-mono font-bold text-[11px]">
                            {agent.bloodType}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${statusCls}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td
                          className="py-2.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Ver Credencial 3D"
                              onClick={() => onOpenCredential(agent)}
                              className="p-1.5 rounded-lg border border-[#DFC99B] bg-white hover:bg-[#0F2A56] text-[#0F2A56] hover:text-white transition cursor-pointer"
                            >
                              <BadgeCheck className="w-3.5 h-3.5" />
                            </button>
                            {permissions.canEditAgents && (
                              <button
                                type="button"
                                title="Editar"
                                onClick={() => onEditAgent(agent)}
                                className="p-1.5 rounded-lg border border-[#DFC99B] bg-white hover:bg-[#0F2A56] text-slate-700 hover:text-white transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Ver Dossier"
                              onClick={() => onSelectAgent(agent)}
                              className="p-1.5 rounded-lg border border-[#DFC99B] bg-white hover:bg-[#FAF0D5] text-[#0F2A56] transition cursor-pointer"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Progressive Rendering Controls */}
        {visibleCount < filteredAgents.length && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 24)}
              className="px-5 py-2.5 rounded-xl bg-[#FFFEFA] border border-[#DFC99B] hover:border-[#0F2A56] text-xs sm:text-sm font-semibold text-[#0F2A56] transition cursor-pointer"
            >
              Carregar mais ({filteredAgents.length - visibleCount} restantes)
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(filteredAgents.length)}
              className="px-5 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
            >
              Ver todos
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
