import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Calendar,
  CreditCard,
  Droplets,
  Fingerprint,
  KeyRound,
  MapPin,
  Network,
  Pencil,
  ScanLine,
  SearchCode,
  Shield,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Agent,
  DEPARTMENT_DIVISIONS,
  DEPARTMENT_LABELS,
  UserPermissions,
} from '../types/dga';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentPatente,
} from '../utils/offlineStore';

interface AgentDetailViewProps {
  agent: Agent;
  permissions: UserPermissions;
  sidebarExpanded?: boolean;
  onBack: () => void;
  onOpenCredential: (agent: Agent) => void;
  onEdit: (agent: Agent) => void;
  onDelete: (agent: Agent) => void;
  onInspectTerminal: (agent: Agent) => void;
}

const GoldCornerGlyph: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M2 26 V2 H26 M6 26 V6 H26 M6 14 H14 V6 M10 26 V18 H2 V10"
      fill="none"
      stroke="#C9A860"
      strokeWidth="1.25"
      strokeLinecap="square"
    />
  </svg>
);

const LeftCardCorners: React.FC = () => (
  <>
    <GoldCornerGlyph className="pointer-events-none absolute top-1.5 left-1.5 w-6 h-6 opacity-90" />
    <GoldCornerGlyph className="pointer-events-none absolute top-1.5 right-1.5 w-6 h-6 opacity-90 -scale-x-100" />
    <GoldCornerGlyph className="pointer-events-none absolute bottom-1.5 left-1.5 w-6 h-6 opacity-90 -scale-y-100" />
    <GoldCornerGlyph className="pointer-events-none absolute bottom-1.5 right-1.5 w-6 h-6 opacity-90 -scale-x-100 -scale-y-100" />
  </>
);

function buildBarcodeBars(value: string): { x: number; w: number }[] {
  const bars: { x: number; w: number }[] = [];
  let cursor = 2;
  const seed = value || 'BAF-2026-0001';
  // Start guard
  bars.push({ x: cursor, w: 2 }, { x: cursor + 4, w: 1 });
  cursor += 8;

  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    const pattern = [
      (code % 3) + 1,
      ((code >> 1) % 2) + 1,
      ((code >> 2) % 3) + 1,
      ((code >> 3) % 2) + 1,
    ];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j];
      if (j % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w + 1.5;
    }
  }

  // Stop guard
  bars.push({ x: cursor, w: 1.5 }, { x: cursor + 3.5, w: 2.5 });
  return bars;
}

export const AgentDetailView: React.FC<AgentDetailViewProps> = ({
  agent,
  permissions,
  sidebarExpanded = false,
  onBack,
  onOpenCredential,
  onEdit,
  onDelete,
  onInspectTerminal,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    let settleTimer: number | undefined;
    const handleScrollMove = () => {
      setIsScrolling(true);
      if (settleTimer !== undefined) {
        window.clearTimeout(settleTimer);
      }
      settleTimer = window.setTimeout(() => {
        setIsScrolling(false);
      }, 260);
    };

    window.addEventListener('scroll', handleScrollMove, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', handleScrollMove, { capture: true });
      if (settleTimer !== undefined) {
        window.clearTimeout(settleTimer);
      }
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(agent.id)}`;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(verifyUrl, {
          width: 160,
          margin: 0,
          color: { dark: '#0B1324', light: '#00000000' },
        })
      )
      .then((url) => {
        if (mounted) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [agent.id]);

  const barcodeBars = useMemo(() => buildBarcodeBars(agent.cardNumber), [agent.cardNumber]);
  const barcodeWidth = useMemo(() => {
    if (barcodeBars.length === 0) return 140;
    const last = barcodeBars[barcodeBars.length - 1];
    return Math.ceil(last.x + last.w + 2);
  }, [barcodeBars]);

  const isDeceased = agent.status === 'FALECIDO';
  const patente = getAgentPatente(agent);
  const agentCode = getAgentCode(agent);
  const biNumber = getAgentBiNumber(agent);
  const biIssueDate = getAgentBiIssueDate(agent);
  const issueFormatted = formatDisplayDate(agent.issueDate);
  const validUntilFormatted = formatValidityDate(agent.issueDate, agent.validUntil);

  const statusMeta =
    agent.status === 'ATIVO'
      ? {
          label: 'EM SERVIÇO',
          pillBg: 'bg-[#198754] text-white',
          dot: 'bg-emerald-200',
          shortTag: '[ Válido ]',
          shortTagClass: 'bg-[#DCFCE7] border-[#A7F3D0] text-[#15803D]',
          validitySub: 'Validade Regulamentar (Em Serviço Ativo)',
        }
      : agent.status === 'RESERVA'
      ? {
          label: 'EM RESERVA',
          pillBg: 'bg-amber-600 text-white',
          dot: 'bg-amber-200',
          shortTag: '[ Reserva ]',
          shortTagClass: 'bg-amber-100 border-amber-300 text-amber-800',
          validitySub: 'Quadro de Reserva Técnica Institucional',
        }
      : {
          label: 'FALECIDO',
          pillBg: 'bg-rose-700 text-white',
          dot: 'bg-rose-200',
          shortTag: '[ Arquivo Honra ]',
          shortTagClass: 'bg-rose-100 border-rose-300 text-rose-800',
          validitySub: 'Registo Histórico • Arquivo de Honra',
        };

  const deptRightPill =
    agent.department === 'DIRECAO_GERAL'
      ? '[ Comando Nacional ]'
      : agent.department === 'FISCALIZACAO'
      ? '[ Fiscalização Ativa ]'
      : '[ Controlo Fronteiriço ]';

  const postRightPill =
    agent.department === 'DIRECAO_GERAL' ? '[ Posto de Comando ]' : '[ Posto de Serviço ]';

  const categorySub =
    agent.rankCategory === 'Quadros Superiores'
      ? 'Hierarquia Superior ★ Direção'
      : agent.rankCategory === 'Verificadores e Fiscais'
      ? 'Quadro Técnico ★ Brigada'
      : 'Quadro Operacional ★ BAF';

  return (
    <div
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(214, 202, 178, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(214, 202, 178, 0.16) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
      className="max-w-6xl mx-auto rounded-3xl bg-[#F8F4EA] border border-[#E5DCC7] shadow-sm overflow-hidden"
    >
      {/* Discreet Navigation & Terminal Utility Bar */}
      <div className="px-4 sm:px-6 py-2.5 bg-white/85 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC9]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F2A56] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar aos Agentes</span>
        </button>

        <button
          type="button"
          onClick={() => onInspectTerminal(agent)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F4F6FA] hover:bg-[#E8EEF7] border border-slate-200 text-[11px] font-semibold text-[#0F2A56] transition cursor-pointer"
        >
          <SearchCode className="w-3.5 h-3.5" />
          <span>Consulta BAF</span>
        </button>
      </div>

      {/* Main Two-Column Executive Dossier Layout */}
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[276px_1fr] gap-5 items-start">
        {/* LEFT PROFILE CARD (With Stepped Gold Corners, Portrait, Details, Barcode & QR Stamp) */}
        <div className="relative bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] shadow-[0_8px_24px_-12px_rgba(30,40,60,0.16)] p-5">
          <LeftCardCorners />

          {/* Portrait Box with Status Badge inside Top-Right */}
          <div className="relative w-full aspect-[4/4.3] rounded-xl overflow-hidden bg-slate-100 border border-[#D4B475]/80 shadow-xs">
            {agent.photoUrl ? (
              <img
                src={agent.photoUrl}
                alt={agent.fullName}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-top ${
                  isDeceased ? 'grayscale' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-[#E8EEF7] text-[#0F2A56] font-display text-4xl font-bold">
                {agent.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div
              className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wide shadow-sm ${statusMeta.pillBg}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
              <span>{statusMeta.label}</span>
            </div>

            {isDeceased && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="px-3 py-1 border-2 border-[#C81E2B] bg-white/90 text-[#C81E2B] font-display font-extrabold text-xs tracking-widest -rotate-12">
                  FALECIDO
                </span>
              </div>
            )}
          </div>

          {/* Agent Full Name */}
          <h2 className="mt-4 text-center font-display text-base sm:text-[17px] font-extrabold text-[#0B1D3B] uppercase leading-snug tracking-tight">
            {agent.fullName}
          </h2>

          {/* Structured Identification List */}
          <div className="mt-3.5 space-y-2 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                N.º de Registo: <strong className="text-[#0B1D3B]">{agent.cardNumber}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                Código Interno: <strong className="text-[#0B1D3B]">{agentCode}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                Unidade: <strong className="text-[#0B1D3B]">{DEPARTMENT_LABELS[agent.department]}</strong>
              </span>
            </div>

            {/* Verified Blood Group Bar */}
            <div className="mt-1.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FCE9EA] border border-[#F3C2C5] text-[#B91C1C] font-semibold">
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11.5px] truncate">
                Grupo Sanguíneo: <strong>{agent.bloodType} (Verificado)</strong>
              </span>
            </div>
          </div>

          {/* Bottom Security Block: Barcode + QR + Round Authenticated Stamp */}
          <div className="mt-4 pt-3 border-t border-[#EFE7D6] relative flex items-end justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <svg
                viewBox={`0 0 ${barcodeWidth} 32`}
                preserveAspectRatio="none"
                className="w-full h-9 text-[#0B1324]"
                aria-label={`Código de barras ${agent.cardNumber}`}
              >
                {barcodeBars.map((bar, idx) => (
                  <rect key={idx} x={bar.x} y={0} width={bar.w} height={32} fill="currentColor" />
                ))}
              </svg>
              <p className="mt-1 text-center font-mono text-[10.5px] font-bold tracking-wider text-slate-700">
                {agent.cardNumber}
              </p>
              <p className="mt-1.5 text-[10.5px] text-slate-600 truncate">
                Autenticação Digital: <strong className="text-[#0B1D3B]">BAF</strong>
              </p>
            </div>

            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center bg-white rounded-md p-1 border border-slate-200/80">
              {qrUrl ? (
                <img src={qrUrl} alt="QR Code Verificação" className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full bg-slate-100 rounded-xs" />
              )}

              {/* Subtle Overlapping Circular "AUTENTICADO" Stamp */}
              <svg
                viewBox="0 0 80 80"
                className="pointer-events-none absolute -left-6 -bottom-3 w-12 h-12 -rotate-12 opacity-65"
                aria-hidden="true"
              >
                <circle cx="40" cy="40" r="34" fill="none" stroke="#475569" strokeWidth="2" />
                <circle cx="40" cy="40" r="27" fill="none" stroke="#475569" strokeWidth="1" strokeDasharray="3 2" />
                <rect x="6" y="31" width="68" height="18" rx="3" fill="#FFFEFA" fillOpacity="0.9" stroke="#475569" strokeWidth="1.2" />
                <text
                  x="40"
                  y="43"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#334155"
                  fontFamily="sans-serif"
                >
                  AUTENTICADO
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: TWO-SECTION OFFICIAL 2x2 RECORD SHEET */}
        <div className="bg-[#FFFEFA] rounded-2xl border border-[#DFC99B] shadow-[0_8px_24px_-12px_rgba(30,40,60,0.16)] overflow-hidden">
          {/* SECTION 1 HEADER */}
          <div className="bg-[#F6F0E0] px-5 py-3 border-b border-[#E5D7B8] flex items-center gap-2.5">
            <Award className="w-4.5 h-4.5 text-[#0F2A56] shrink-0" />
            <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#0B1D3B] uppercase">
              1. ENQUADRAMENTO E DIVISÃO DO GRUPO
            </h3>
          </div>
          <div
            aria-hidden="true"
            className="h-1.5 w-full opacity-40"
            style={{
              backgroundImage:
                'repeating-linear-gradient(45deg, #C9A860 0 4px, transparent 4px 8px)',
            }}
          />

          {/* SECTION 1: 2x2 GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 border-b border-[#E5D7B8]">
            {/* Cell 1: Divisão do Grupo */}
            <div className="p-4 sm:p-5 border-b md:border-r border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0 mt-0.5">
                <Network className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  DIVISÃO DO GRUPO
                </p>
                <p className="font-display text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {DEPARTMENT_DIVISIONS[agent.department]}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Grupo Operacional · {agent.rankCategory}
                </p>
              </div>
            </div>

            {/* Cell 2: Categoria Militar */}
            <div className="p-4 sm:p-5 border-b border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0 mt-0.5">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  CATEGORIA MILITAR
                </p>
                <p className="font-display text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {patente}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{categorySub}</p>
              </div>
            </div>

            {/* Cell 3: Função Operacional */}
            <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
                <Target className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  FUNÇÃO OPERACIONAL
                </p>
                <p className="font-display text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {agent.rankTitle}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {agent.operationalRole || 'Carga Fiscal • Atividades de Inspeção Aduaneira'}
                </p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-[#E0ECFF] border border-[#BFD6FA] text-[11px] font-bold text-[#1E40AF]">
                  {deptRightPill}
                </span>
              </div>
            </div>

            {/* Cell 4: Lotação / Posto de Serviço */}
            <div className="p-4 sm:p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 mt-0.5">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  LOTAÇÃO / POSTO DE SERVIÇO
                </p>
                <p className="font-display text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {agent.postLocation}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {DEPARTMENT_LABELS[agent.department]} · Brigada de Acção Fiscal (BAF)
                </p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-[#DCFCE7] border border-[#A7F3D0] text-[11px] font-bold text-[#15803D]">
                  {postRightPill}
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 2 HEADER */}
          <div className="bg-[#F6F0E0] px-5 py-3 border-b border-[#E5D7B8] flex items-center gap-2.5">
            <ShieldCheck className="w-4.5 h-4.5 text-[#0F2A56] shrink-0" />
            <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#0B1D3B] uppercase">
              2. CREDENCIAIS E IDENTIFICAÇÃO CIVIL
            </h3>
          </div>
          <div
            aria-hidden="true"
            className="h-1.5 w-full opacity-40"
            style={{
              backgroundImage:
                'repeating-linear-gradient(45deg, #C9A860 0 4px, transparent 4px 8px)',
            }}
          />

          {/* SECTION 2: 2x2 GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Cell 1: Data de Emissão */}
            <div className="p-4 sm:p-5 border-b md:border-r border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0 mt-0.5">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  DATA DE EMISSÃO
                </p>
                <p className="font-display tabular-nums text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {issueFormatted}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Emissão e Autenticação no Sistema Digital
                </p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1]">
                  [ Homologado ]
                </span>
              </div>
            </div>

            {/* Cell 2: Validade da Credencial */}
            <div className="p-4 sm:p-5 border-b border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  VALIDADE DA CREDENCIAL
                </p>
                <p className="font-display tabular-nums text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {validUntilFormatted}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{statusMeta.validitySub}</p>
                <span
                  className={`inline-block mt-2 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${statusMeta.shortTagClass}`}
                >
                  {statusMeta.shortTag}
                </span>
              </div>
            </div>

            {/* Cell 3: Bilhete de Identidade (BI) */}
            <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r border-[#EDE4CE] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#E0E7FF] text-[#3730A3] flex items-center justify-center shrink-0 mt-0.5">
                <CreditCard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  BILHETE DE IDENTIDADE (BI)
                </p>
                <p className="font-display tabular-nums text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  {biNumber}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Emitido em {biIssueDate} • Arquivo Civil
                </p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-[#E0E7FF] border border-[#C7D2FE] text-[11px] font-bold text-[#3730A3]">
                  [ Identificado ]
                </span>
              </div>
            </div>

            {/* Cell 4: Autenticação Digital */}
            <div className="p-4 sm:p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0 mt-0.5">
                <ScanLine className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  AUTENTICAÇÃO DIGITAL
                </p>
                <p className="font-display text-sm sm:text-[15px] font-extrabold text-[#0B1D3B] mt-0.5 leading-snug">
                  BAF Guiné-Bissau
                </p>
                <p className="text-xs text-slate-600 mt-0.5">Sincronizado com Sistema Central</p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1]">
                  [ Ativo ]
                </span>
              </div>
            </div>
          </div>

          {/* BOTTOM CERTIFICATION FOOTER */}
          <div className="bg-[#F6F0E0]/85 border-t border-[#E5D7B8] px-5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0B1D3B]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F2A56]" />
              <span>Certificação Digital da BAF Guiné-Bissau</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Fingerprint className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Chave Eletrónica Ativa • Sincronizado com Sistema Central</span>
            </span>
          </div>
        </div>
      </div>

      {/* Fixed Bottom Action Menu Bar (Hides during scroll movement, fixes when idle) */}
      <nav
        aria-label="Ações do Dossier"
        style={{
          transition:
            'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, left 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`no-print fixed bottom-0 left-0 right-0 z-40 bg-[#FFFEFA]/95 backdrop-blur-md border-t border-[#DEC899] shadow-[0_-10px_30px_-10px_rgba(15,42,86,0.18)] ${
          sidebarExpanded ? 'lg:left-64' : 'lg:left-[76px]'
        } ${
          isScrolling
            ? 'translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] flex items-center justify-center gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => onOpenCredential(agent)}
            className="flex-1 sm:flex-initial sm:min-w-[165px] px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#173668] to-[#0D2246] hover:from-[#1D427E] hover:to-[#102954] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <BadgeCheck className="w-4 h-4 text-[#F4CA4B] shrink-0" />
            <span>Credenciais</span>
          </button>

          <button
            type="button"
            disabled={!permissions.canEditAgents}
            onClick={() => onEdit(agent)}
            className={`flex-1 sm:flex-initial sm:min-w-[145px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-2xs transition ${
              permissions.canEditAgents
                ? 'bg-white hover:bg-[#FAF5E8] border-[#D8C59A] text-[#0F2A56] cursor-pointer'
                : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Pencil className="w-4 h-4 text-[#8A681F] shrink-0" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            disabled={!permissions.canDeleteAgents}
            onClick={() => setConfirmDelete(true)}
            className={`flex-1 sm:flex-initial sm:min-w-[145px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
              permissions.canDeleteAgents
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700 cursor-pointer'
                : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Eliminar</span>
          </button>
        </div>
      </nav>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900">Eliminar Dossier?</h3>
            <p className="text-sm text-slate-600 mt-2">
              Tem a certeza que pretende remover permanentemente o registo de{' '}
              <strong className="text-slate-900">{agent.fullName}</strong> ({agent.cardNumber})?
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDelete(agent);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                Eliminar Dossier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
