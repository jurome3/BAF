import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  Droplets,
  FileText,
  KeyRound,
  LogOut,
  Map,
  MapPin,
  Pencil,
  Shield,
  Trash2,
} from 'lucide-react';
import { Agent, DEPARTMENT_LABELS, UserAccount, UserPermissions } from '../types/dga';
import { PORTRAIT_ASSETS } from '../data/seedAgents';
import { CARD_SEAL_URL } from '../utils/cardAssets';
import { getCachedGooglePhotoUrl } from '../utils/googleDriveAuth';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentCondolenceNote,
  getAgentDeceasedDate,
  getAgentPatente,
  getAgentReserveDate,
} from '../utils/offlineStore';

interface AgentDetailViewProps {
  agent: Agent;
  currentUser: UserAccount;
  permissions: UserPermissions;
  sidebarExpanded?: boolean;
  onBack: () => void;
  onOpenCredential: (agent: Agent) => void;
  onEdit: (agent: Agent) => void;
  onDelete: (agent: Agent) => void;
  onInspectTerminal?: (agent: Agent) => void;
  onLogout?: () => void;
}

function buildBarcodeBars(value: string): { x: number; w: number }[] {
  const bars: { x: number; w: number }[] = [];
  let cursor = 2;
  const seed = value || 'BAF-2026-0001';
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

  bars.push({ x: cursor, w: 1.5 }, { x: cursor + 3.5, w: 2.5 });
  return bars;
}

export const AgentDetailView: React.FC<AgentDetailViewProps> = ({
  agent,
  currentUser,
  permissions,
  sidebarExpanded = false,
  onBack,
  onOpenCredential,
  onEdit,
  onDelete,
  onLogout,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [userMenuOpen]);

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
  const isReserve = agent.status === 'RESERVA';
  const patente = getAgentPatente(agent);
  const agentCode = getAgentCode(agent);
  const biNumber = getAgentBiNumber(agent);
  const biIssueDate = getAgentBiIssueDate(agent);
  const issueFormatted = formatDisplayDate(agent.issueDate);
  const validUntilFormatted = formatValidityDate(agent.issueDate, agent.validUntil);
  const reserveDate = getAgentReserveDate(agent);
  const deceasedDate = getAgentDeceasedDate(agent);
  const condolenceNote = getAgentCondolenceNote(agent);

  const loggedUserAvatar =
    currentUser.avatarUrl ||
    getCachedGooglePhotoUrl() ||
    (currentUser.role === 'SUPER_ADMIN'
      ? PORTRAIT_ASSETS.director
      : currentUser.role === 'ADMIN'
      ? PORTRAIT_ASSETS.chief
      : PORTRAIT_ASSETS.officer);

  const loggedUserRoleFull =
    currentUser.role === 'SUPER_ADMIN'
      ? 'Super Administrador'
      : currentUser.role === 'ADMIN'
      ? 'Administrador'
      : 'Utilizador';

  const loggedUserInitials = useMemo(() => {
    const cleaned = currentUser.name
      .replace(/^(Dr\.|Dra\.|Insp\.|Ag\.|Maj\.|Cap\.)\s+/i, '')
      .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'BF';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [currentUser.name]);

  return (
    <div className="w-full min-h-screen pb-24 baf-canvas-bg">
      {/* Single Sticky Top Header with Voltar Button + Logged-in User Icon */}
      <header className="no-print sticky top-0 z-30 w-full h-14 px-2.5 sm:px-4 bg-white/95 backdrop-blur-md flex items-center justify-between gap-2 border-b border-[#E6DEC9]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-xl bg-[#FAF6EC] hover:bg-[#F3EBD8] border border-[#E2D4B3] text-xs font-bold text-[#0F2A56] inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>

          <h1 className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3B] truncate">
            Dossier do Agente
          </h1>
        </div>

        {/* Top-Right Logged-in User Avatar Button */}
        <div className="relative shrink-0" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            title={`${currentUser.name} (${loggedUserRoleFull})`}
            aria-label={`Utilizador ligado: ${currentUser.name} (${loggedUserRoleFull})`}
            className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#D4B475] hover:border-[#0F2A56] bg-[#EEF4FC] text-[#0F2A56] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            {loggedUserAvatar && !avatarError ? (
              <img
                src={loggedUserAvatar}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <span className="font-display text-[11px] font-extrabold">
                {loggedUserInitials}
              </span>
            )}
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#DFC99B] shadow-lg py-2 z-50">
              <div className="px-3.5 py-2 border-b border-slate-100 flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D4B475] bg-[#EEF4FC] text-[#0F2A56] flex items-center justify-center shrink-0">
                  {loggedUserAvatar && !avatarError ? (
                    <img
                      src={loggedUserAvatar}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-display text-xs font-extrabold">
                      {loggedUserInitials}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B1D3B] truncate">{currentUser.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{currentUser.title}</p>
                  <p className="text-[10.5px] font-mono font-bold text-[#8A681F] mt-0.5">
                    {loggedUserRoleFull}
                  </p>
                </div>
              </div>
              {onLogout && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Terminar Sessão</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* MOBILE VIEW (< lg): Institutional 3-Card Dossier Model */}
      <div className="lg:hidden w-full max-w-[680px] mx-auto px-3 py-3.5 space-y-3.5">
        {/* CARD 1: Profile & Informações do Agente */}
        <section className="relative bg-white rounded-[20px] border border-[#DFD8CA] shadow-[0_10px_28px_-16px_rgba(15,42,86,0.16)] px-3.5 py-4 overflow-hidden">
          {/* Subtle Decorative Golden Corner Filigrees */}
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 w-9 h-9 text-[#D4B475]/60"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 w-9 h-9 text-[#D4B475]/60 -scale-x-100"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 w-9 h-9 text-[#D4B475]/60 -scale-y-100"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 right-2 w-9 h-9 text-[#D4B475]/60 scale-[-1]"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 flex items-start gap-3 sm:gap-4">
            {/* Portrait + Status Dot */}
            <div className="shrink-0 flex flex-col items-center gap-1.5">
              <div className="w-[86px] h-[96px] sm:w-[106px] sm:h-[118px] rounded-[18px] overflow-hidden border-[3px] border-[#69BAC9] bg-[#E8F2F6] shadow-xs">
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
                  <div className="w-full h-full flex items-center justify-center bg-[#E8EEF7] text-[#0F2A56] font-display text-2xl font-extrabold">
                    {agent.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wide uppercase ${
                  isDeceased
                    ? 'text-slate-600'
                    : isReserve
                    ? 'text-amber-700'
                    : 'text-[#15803D]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isDeceased
                      ? 'bg-slate-500'
                      : isReserve
                      ? 'bg-amber-500'
                      : 'bg-[#16A34A]'
                  }`}
                />
                {isDeceased ? 'EM MEMÓRIA' : isReserve ? 'RESERVA' : 'ATIVO'}
              </span>
            </div>

            {/* Right Side: Header, Full Name, Subtitle & (on sm+) 2x2 Key Fields */}
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <div className="flex items-center gap-1 text-[#0F2A56]">
                  <span className="font-display text-[10.5px] sm:text-xs font-extrabold tracking-[0.05em] uppercase">
                    INFORMAÇÕES DO AGENTE
                  </span>
                  <Shield className="w-3.5 h-3.5 text-[#0F2A56] shrink-0" />
                </div>
                <h2 className="font-display text-[17px] sm:text-xl font-extrabold text-[#0B1D3B] uppercase tracking-tight leading-tight mt-0.5 break-words">
                  {agent.fullName}
                </h2>
                <p className="text-[11.5px] sm:text-xs font-medium text-slate-600 truncate mt-0.5">
                  {agent.rankTitle} • BAF
                </p>
              </div>

              {/* Tablet / Landscape Phone (sm to < lg): 2x2 Grid beside Portrait */}
              <div className="hidden sm:grid grid-cols-[1.25fr_1fr] gap-x-3 gap-y-1.5 text-[12.5px] text-slate-700">
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-[#1E4B8E] shrink-0" />
                  <p className="whitespace-nowrap">
                    <span className="font-semibold text-slate-600">N.º Cartão:</span>{' '}
                    <strong className="font-mono text-[#0B1D3B] tabular-nums">
                      {agent.cardNumber}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <KeyRound className="w-3.5 h-3.5 text-[#C69320] shrink-0" />
                  <p className="whitespace-nowrap">
                    <span className="font-semibold text-slate-600">Chave:</span>{' '}
                    <strong className="font-mono text-[#0B1D3B]">{agentCode}</strong>
                  </p>
                </div>

                <div className="flex items-start gap-1.5 min-w-0">
                  <Award className="w-3.5 h-3.5 text-[#C81E2B] shrink-0 mt-0.5" />
                  <p className="leading-tight">
                    <span className="font-semibold text-slate-600">Categoria:</span>{' '}
                    <strong className="text-[#0B1D3B]">{patente}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <Droplets className="w-3.5 h-3.5 text-[#C81E2B] shrink-0" />
                  <p className="whitespace-nowrap">
                    <span className="font-semibold text-slate-600">Grupo Sanguíneo:</span>{' '}
                    <strong className="text-[#B91C1C] font-extrabold">{agent.bloodType}</strong>
                  </p>
                </div>
              </div>

              <div className="hidden sm:block pt-0.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold tracking-wide uppercase ${
                    isDeceased
                      ? 'bg-slate-100 border-slate-300 text-slate-700'
                      : isReserve
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-[#ECFDF3] border-[#A7F3D0] text-[#15803D]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isDeceased
                        ? 'bg-slate-500'
                        : isReserve
                        ? 'bg-amber-500'
                        : 'bg-[#16A34A]'
                    }`}
                  />
                  <span>
                    REGISTO INSTITUCIONAL ·{' '}
                    {isDeceased ? 'EM MEMÓRIA' : isReserve ? 'RESERVA' : 'ATIVO'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Narrow Mobile (< sm): Full-width 2x2 Key Fields + Institutional Badge inside Card 1 */}
          <div className="relative z-10 sm:hidden mt-3 pt-2.5 border-t border-dashed border-[#E6DEC9] space-y-2.5">
            <div className="grid grid-cols-[1.22fr_1fr] gap-x-2 gap-y-2 text-[11.5px] text-slate-700">
              <div className="flex items-center gap-1.5 min-w-0">
                <FileText className="w-3.5 h-3.5 text-[#1E4B8E] shrink-0" />
                <p className="leading-tight">
                  <span className="font-semibold text-slate-600">N.º Cartão:</span>{' '}
                  <strong className="font-mono text-[#0B1D3B] tabular-nums whitespace-nowrap">
                    {agent.cardNumber}
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <KeyRound className="w-3.5 h-3.5 text-[#C69320] shrink-0" />
                <p className="leading-tight">
                  <span className="font-semibold text-slate-600">Chave:</span>{' '}
                  <strong className="font-mono text-[#0B1D3B] whitespace-nowrap">{agentCode}</strong>
                </p>
              </div>

              <div className="flex items-start gap-1.5 min-w-0">
                <Award className="w-3.5 h-3.5 text-[#C81E2B] shrink-0 mt-0.5" />
                <p className="leading-tight">
                  <span className="font-semibold text-slate-600">Categoria:</span>{' '}
                  <strong className="text-[#0B1D3B]">{patente}</strong>
                </p>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <Droplets className="w-3.5 h-3.5 text-[#C81E2B] shrink-0" />
                <p className="leading-tight">
                  <span className="font-semibold text-slate-600">Grupo Sanguíneo:</span>{' '}
                  <strong className="text-[#B91C1C] font-extrabold whitespace-nowrap">
                    {agent.bloodType}
                  </strong>
                </p>
              </div>
            </div>

            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold tracking-wide uppercase ${
                  isDeceased
                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                    : isReserve
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-[#ECFDF3] border-[#A7F3D0] text-[#15803D]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isDeceased
                      ? 'bg-slate-500'
                      : isReserve
                      ? 'bg-amber-500'
                      : 'bg-[#16A34A]'
                  }`}
                />
                <span>
                  REGISTO INSTITUCIONAL ·{' '}
                  {isDeceased ? 'EM MEMÓRIA' : isReserve ? 'RESERVA' : 'ATIVO'}
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* CARD 2: LOTAÇÃO & POSTO DE SERVIÇO */}
        <section className="relative bg-white rounded-[20px] border border-[#DFD8CA] shadow-[0_10px_28px_-16px_rgba(15,42,86,0.14)] px-4 py-4 overflow-hidden">
          {/* Isometric Map Motif in Top-Right Corner */}
          <svg
            viewBox="0 0 110 86"
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-3 w-20 h-16 opacity-90"
          >
            <polygon
              points="10,24 40,12 70,22 100,10 100,56 70,68 40,58 10,70"
              fill="#EEF3F9"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <path
              d="M40 12 V58 M70 22 V68"
              stroke="#CBD5E1"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <path
              d="M22 44 C38 30, 52 50, 82 32"
              fill="none"
              stroke="#69BAC9"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="32" cy="30" r="6" fill="#D8111F" />
            <circle cx="32" cy="30" r="2.2" fill="#FFFFFF" />
            <circle cx="62" cy="40" r="5.5" fill="#16A34A" />
            <circle cx="62" cy="40" r="2" fill="#FFFFFF" />
            <circle cx="80" cy="24" r="6" fill="#EAB308" />
            <circle cx="80" cy="24" r="2.2" fill="#FFFFFF" />
          </svg>

          <div className="relative z-10 space-y-2.5">
            <div className="flex items-center gap-2 text-[#0F2A56] pr-20">
              <Map className="w-4 h-4 text-[#1E4B8E] shrink-0" />
              <h3 className="font-display text-[13px] sm:text-sm font-extrabold tracking-[0.04em] uppercase leading-tight">
                LOTAÇÃO &amp; POSTO DE SERVIÇO
              </h3>
            </div>

            <div className="space-y-2 text-[12.5px] sm:text-[13px] text-slate-700">
              <div className="flex items-start gap-2.5 pr-20">
                <MapPin className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                <p className="leading-snug">
                  <span className="font-medium text-slate-600 block text-[11.5px]">
                    Posto de Serviço:
                  </span>
                  <strong className="text-[#0B1D3B]">{agent.postLocation}</strong>
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <Briefcase className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                <p className="leading-snug">
                  <span className="font-medium text-slate-600 block text-[11.5px]">Função:</span>
                  <strong className="text-[#0B1D3B]">
                    {agent.rankTitle}
                    {agent.operationalRole ? ` — ${agent.operationalRole}` : ''}
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-0.5">
                <Building2 className="w-4 h-4 text-[#64748B] shrink-0" />
                <p className="leading-snug">
                  <span className="font-medium text-slate-600">Unidade:</span>{' '}
                  <strong className="text-[#0B1D3B]">{DEPARTMENT_LABELS[agent.department]}</strong>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 3: Deep Navy-Teal Digital Banner + Parchment Credentials & Auth Panel */}
        <section className="rounded-[20px] border border-[#9EC3DB]/80 bg-[#FCF7EC] shadow-[0_12px_32px_-18px_rgba(6,24,48,0.28)] overflow-hidden relative">
          {/* Deep Navy-Teal Digital Header Bar */}
          <div
            style={{
              background:
                'linear-gradient(90deg, #061830 0%, #092546 56%, #0D3C63 82%, #145379 100%)',
            }}
            className="relative px-3.5 sm:px-5 py-3 border-b-[2px] border-[#38BDF8]/40 flex items-center justify-between gap-2 overflow-hidden"
          >
            {/* Right-Half Binary Code Backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-y-0 right-10 w-[210px] sm:w-[280px] flex flex-col justify-center font-mono text-[9px] leading-[1.35] tracking-[0.1em] text-[#7DD3FC]/15 overflow-hidden"
            >
              <span className="whitespace-nowrap">1000110101110101010010110101</span>
              <span className="whitespace-nowrap">1100101110100001011010011101</span>
              <span className="whitespace-nowrap">0110101001110101011001011010</span>
              <span className="whitespace-nowrap">1001001110101001101011001011</span>
            </div>

            {/* Right-Anchored Proportional Circuit Traces */}
            <svg
              viewBox="0 0 360 64"
              preserveAspectRatio="xMaxYMid meet"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 h-full w-auto text-[#7DD3FC]/30"
            >
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M90 16 H142 L156 28 H206" />
                <path d="M108 46 H158 L174 34 H228" />
                <path d="M268 18 H312 L326 28 H354" />
                <path d="M282 48 H318 L334 38 H356" />
                <circle cx="90" cy="16" r="2.2" fill="currentColor" />
                <circle cx="108" cy="46" r="2.2" fill="currentColor" />
                <circle cx="206" cy="28" r="2.2" fill="currentColor" />
                <circle cx="228" cy="34" r="2.2" fill="currentColor" />
                <circle cx="268" cy="18" r="2.2" fill="currentColor" />
                <circle cx="282" cy="48" r="2.2" fill="currentColor" />
              </g>
            </svg>

            {/* Right-Edge Proportional Circular Seal Watermark */}
            <img
              src={CARD_SEAL_URL}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute right-1 top-1/2 -translate-y-1/2 w-[84px] h-[84px] object-contain opacity-[0.20] brightness-200 contrast-125 saturate-0"
            />

            <div className="relative z-10 flex items-center gap-2 min-w-0">
              <Shield className="w-4.5 h-4.5 text-[#38BDF8] shrink-0" />
              <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-[0.04em] text-white uppercase truncate">
                CREDENCIAIS &amp; AUTENTICAÇÃO
              </h3>
            </div>

            <div className="relative z-10 shrink-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#09353F]/85 border border-[#34D399]/65 text-[10px] sm:text-[11px] font-bold tracking-wide text-[#86EFAC] uppercase shadow-xs">
                <CheckCircle2 className="w-3 h-3 text-[#34D399]" />
                <span>{isDeceased ? 'EM MEMÓRIA' : isReserve ? 'RESERVA' : 'VALIDADO'}</span>
              </span>
            </div>
          </div>

          {/* Warm Parchment Body */}
          <div className="relative px-4 py-4 space-y-4">
            {/* Civil Identification Section with Right Watermark Seal */}
            <div className="relative space-y-2.5">
              <img
                src={CARD_SEAL_URL}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute right-0 top-1/2 -translate-y-1/2 w-28 h-28 object-contain opacity-[0.12]"
              />

              <h4 className="relative z-10 font-display text-xs font-extrabold tracking-[0.05em] uppercase text-[#0F2A56]">
                IDENTIFICAÇÃO CIVIL
              </h4>

              <div className="relative z-10 space-y-2 text-[12.5px] sm:text-[13px] text-slate-800 pr-16">
                <div className="flex items-start gap-2.5">
                  <CreditCard className="w-4 h-4 text-[#8A681F] shrink-0 mt-0.5" />
                  <p className="leading-snug tabular-nums">
                    <span className="text-slate-700">Bilhete de Identidade (BI):</span>{' '}
                    <strong className="text-[#0B1D3B]">{biNumber}</strong>
                    <span className="block text-[12px] text-slate-600 mt-0.5">
                      Emitido em {biIssueDate} (Arquivo Civil da Guiné-Bissau)
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#0F2A56] shrink-0" />
                  <p className="tabular-nums">
                    <span className="text-slate-600">Emissão:</span>{' '}
                    <strong className="text-[#0B1D3B]">{issueFormatted}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#8A681F] shrink-0" />
                  <p className="tabular-nums">
                    <span className="text-slate-600">Válido Até:</span>{' '}
                    <strong className="text-[#0B1D3B]">{validUntilFormatted}</strong>
                  </p>
                </div>

                {isReserve && (
                  <div className="flex items-center gap-2.5 pt-1 text-amber-900">
                    <Archive className="w-4 h-4 text-[#B45309] shrink-0" />
                    <p className="tabular-nums">
                      <span className="font-semibold">Data da Reserva:</span>{' '}
                      <strong>
                        {reserveDate ? formatDisplayDate(reserveDate) : 'Sem data registada'}
                      </strong>
                    </p>
                  </div>
                )}

                {isDeceased && (
                  <div className="space-y-1.5 pt-1 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 border border-slate-700">
                    <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#FCD116] uppercase">
                      <Award className="w-4 h-4 shrink-0" />
                      <span>Pasta de Honra · Em Memória</span>
                    </div>
                    <p className="text-[12.5px] tabular-nums">
                      <span className="text-slate-300">Data de Falecimento:</span>{' '}
                      <strong>
                        {deceasedDate ? formatDisplayDate(deceasedDate) : 'Sem data registada'}
                      </strong>
                    </p>
                    {condolenceNote && (
                      <p className="text-[12.5px] text-slate-100 leading-relaxed whitespace-pre-line">
                        <span className="text-[#FCD116] font-semibold">Nota de Pêsames:</span>{' '}
                        {condolenceNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Digital Authentication Section */}
            <div className="pt-3.5 border-t border-dashed border-[#DFD2B7] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-xs font-extrabold tracking-[0.05em] uppercase text-[#0F2A56]">
                  AUTENTICAÇÃO DIGITAL BAF
                </h4>
                <span className="font-mono text-[11px] sm:text-xs font-bold text-[#8A681F]">
                  {agent.nfcTagId}
                </span>
              </div>

              <div className="rounded-xl bg-[#FFFEFA] border border-[#DFC99B] p-3.5 flex items-end justify-between gap-3.5">
                <div className="flex-1 min-w-0">
                  <svg
                    viewBox={`0 0 ${barcodeWidth} 32`}
                    preserveAspectRatio="none"
                    className="w-full h-10 text-[#0B1324]"
                    aria-label={`Código de barras ${agent.cardNumber}`}
                  >
                    {barcodeBars.map((bar, idx) => (
                      <rect
                        key={idx}
                        x={bar.x}
                        y={0}
                        width={bar.w}
                        height={32}
                        fill="currentColor"
                      />
                    ))}
                  </svg>
                  <p className="mt-1.5 text-center font-mono text-xs font-bold tracking-wider text-slate-700">
                    {agent.cardNumber}
                  </p>
                </div>

                <div className="relative w-15 h-15 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center bg-white rounded-lg p-1 border border-[#DFC99B]">
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt="Código QR de Verificação"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-100 rounded-xs" />
                  )}

                  <svg
                    viewBox="0 0 80 80"
                    className="pointer-events-none absolute -left-6 -bottom-3 w-12 h-12 -rotate-12 opacity-65"
                    aria-hidden="true"
                  >
                    <circle cx="40" cy="40" r="34" fill="none" stroke="#475569" strokeWidth="2" />
                    <circle
                      cx="40"
                      cy="40"
                      r="27"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                    <rect
                      x="6"
                      y="31"
                      width="68"
                      height="18"
                      rx="3"
                      fill="#FFFEFA"
                      fillOpacity="0.9"
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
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
          </div>
        </section>
      </div>

      {/* DESKTOP VIEW (>= lg): Two-Card Institutional Dossier Model (Exact Real Dossier Data) */}
      <div className="hidden lg:block w-full max-w-[1380px] mx-auto px-6 py-5 space-y-5">
        {/* CARD 1: Profile & Posto de Serviço */}
        <section className="relative bg-white rounded-[22px] border border-[#DFD8CA] shadow-[0_10px_30px_-16px_rgba(15,42,86,0.14)] px-8 py-6 overflow-hidden">
          {/* Subtle Decorative Golden Corner Filigrees */}
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 w-12 h-12 text-[#D4B475]/55"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 w-12 h-12 text-[#D4B475]/55 -scale-x-100"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 w-12 h-12 text-[#D4B475]/55 -scale-y-100"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 w-12 h-12 text-[#D4B475]/55 scale-[-1]"
          >
            <path
              d="M4 44 V14 H44 M10 38 V10 H38 M4 24 H24 V4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 grid grid-cols-12 gap-7 items-center">
            {/* Portrait Column */}
            <div className="col-span-2 flex justify-center">
              <div className="w-[132px] h-[144px] rounded-[22px] overflow-hidden border-[4px] border-[#69BAC9] bg-[#E8F2F6] shadow-sm">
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
                  <div className="w-full h-full flex items-center justify-center bg-[#E8EEF7] text-[#0F2A56] font-display text-3xl font-extrabold">
                    {agent.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            {/* Middle Column: INFORMAÇÕES DO AGENTE */}
            <div className="col-span-5 pr-6 border-r border-dashed border-[#DAD4C8] space-y-3">
              <div>
                <div className="flex items-center gap-1.5 text-[#0F2A56]">
                  <span className="font-display text-xs font-extrabold tracking-[0.06em] uppercase">
                    INFORMAÇÕES DO AGENTE
                  </span>
                  <Shield className="w-3.5 h-3.5 text-[#0F2A56]" />
                </div>
                <h2 className="font-display text-2xl font-extrabold text-[#0B1D3B] uppercase tracking-tight leading-tight mt-0.5">
                  {agent.fullName}
                </h2>
              </div>

              <div className="grid grid-cols-[1.45fr_0.9fr] gap-x-4 gap-y-2.5 text-[13px] text-slate-700">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#1E4B8E] shrink-0" />
                  <p className="whitespace-nowrap">
                    <span className="font-semibold text-slate-600">N.º de Cartão:</span>{' '}
                    <strong className="font-mono text-[#0B1D3B] tabular-nums">
                      {agent.cardNumber}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <KeyRound className="w-4 h-4 text-[#C69320] shrink-0" />
                  <p className="truncate">
                    <span className="font-semibold text-slate-600">Chave:</span>{' '}
                    <strong className="font-mono text-[#0B1D3B]">{agentCode}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-4 h-4 text-[#C81E2B] shrink-0" />
                  <p className="truncate">
                    <span className="font-semibold text-slate-600">Categoria:</span>{' '}
                    <strong className="text-[#0B1D3B]">{patente}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <Droplets className="w-4 h-4 text-[#C81E2B] shrink-0" />
                  <p className="truncate">
                    <span className="font-semibold text-slate-600">Grupo Sanguíneo:</span>{' '}
                    <strong className="text-[#B91C1C] font-extrabold">{agent.bloodType}</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: LOTAÇÃO & POSTO DE SERVIÇO */}
            <div className="col-span-5 relative pl-1 pr-24 space-y-2.5">
              {/* Isometric Map Motif in Top-Right Corner */}
              <svg
                viewBox="0 0 110 86"
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 right-0 w-24 h-20 opacity-90"
              >
                <polygon
                  points="10,24 40,12 70,22 100,10 100,56 70,68 40,58 10,70"
                  fill="#EEF3F9"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                <path
                  d="M40 12 V58 M70 22 V68"
                  stroke="#CBD5E1"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
                <path
                  d="M22 44 C38 30, 52 50, 82 32"
                  fill="none"
                  stroke="#69BAC9"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="32" cy="30" r="6" fill="#D8111F" />
                <circle cx="32" cy="30" r="2.2" fill="#FFFFFF" />
                <circle cx="62" cy="40" r="5.5" fill="#16A34A" />
                <circle cx="62" cy="40" r="2" fill="#FFFFFF" />
                <circle cx="80" cy="24" r="6" fill="#EAB308" />
                <circle cx="80" cy="24" r="2.2" fill="#FFFFFF" />
              </svg>

              <div className="flex items-center gap-2 text-[#0F2A56]">
                <Map className="w-4.5 h-4.5 text-[#1E4B8E] shrink-0" />
                <h3 className="font-display text-sm font-extrabold tracking-[0.04em] uppercase leading-tight">
                  LOTAÇÃO &amp; POSTO DE SERVIÇO
                </h3>
              </div>

              <div className="space-y-2 text-[13px] text-slate-700">
                <p className="leading-snug">
                  <span className="font-semibold text-slate-600">Posto de Serviço:</span>{' '}
                  <strong className="text-[#0B1D3B]">{agent.postLocation}</strong>
                </p>
                <p className="leading-snug">
                  <span className="font-semibold text-slate-600">Função:</span>{' '}
                  <strong className="text-[#0B1D3B]">
                    {agent.rankTitle}
                    {agent.operationalRole ? ` — ${agent.operationalRole}` : ''}
                  </strong>
                </p>
                <p className="leading-snug">
                  <span className="font-semibold text-slate-600">Unidade:</span>{' '}
                  <strong className="text-[#0B1D3B]">{DEPARTMENT_LABELS[agent.department]}</strong>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 2: Deep Navy-Teal Digital Banner + Parchment Credentials & Auth Panel */}
        <section className="rounded-[20px] border border-[#9EC3DB]/80 bg-[#FCF7EC] shadow-[0_12px_32px_-18px_rgba(6,24,48,0.28)] overflow-hidden relative">
          {/* Deep Navy-Teal Digital Header Bar (exact model without distortion) */}
          <div
            style={{
              background:
                'linear-gradient(90deg, #061830 0%, #092546 56%, #0D3C63 82%, #145379 100%)',
            }}
            className="relative px-6 py-3.5 border-b-[2px] border-[#38BDF8]/40 flex items-center justify-between gap-4 overflow-hidden"
          >
            {/* Right-Half Binary Code Backdrop (No Distortion) */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-y-0 right-16 w-[360px] flex flex-col justify-center font-mono text-[10px] leading-[1.35] tracking-[0.12em] text-[#7DD3FC]/15 overflow-hidden"
            >
              <span className="whitespace-nowrap">1000110101110101010010110101</span>
              <span className="whitespace-nowrap">1100101110100001011010011101</span>
              <span className="whitespace-nowrap">0110101001110101011001011010</span>
              <span className="whitespace-nowrap">1001001110101001101011001011</span>
            </div>

            {/* Right-Anchored Proportional Circuit Traces (preserveAspectRatio xMaxYMid meet -> zero distortion) */}
            <svg
              viewBox="0 0 360 64"
              preserveAspectRatio="xMaxYMid meet"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 h-full w-auto text-[#7DD3FC]/30"
            >
              <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M90 16 H142 L156 28 H206" />
                <path d="M108 46 H158 L174 34 H228" />
                <path d="M268 18 H312 L326 28 H354" />
                <path d="M282 48 H318 L334 38 H356" />
                <circle cx="90" cy="16" r="2.2" fill="currentColor" />
                <circle cx="108" cy="46" r="2.2" fill="currentColor" />
                <circle cx="206" cy="28" r="2.2" fill="currentColor" />
                <circle cx="228" cy="34" r="2.2" fill="currentColor" />
                <circle cx="268" cy="18" r="2.2" fill="currentColor" />
                <circle cx="282" cy="48" r="2.2" fill="currentColor" />
              </g>
            </svg>

            {/* Right-Edge Proportional Circular Seal Watermark (aspect-square object-contain -> zero distortion) */}
            <img
              src={CARD_SEAL_URL}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute right-2 top-1/2 -translate-y-1/2 w-[104px] h-[104px] object-contain opacity-[0.20] brightness-200 contrast-125 saturate-0"
            />

            <div className="relative z-10 flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-[#38BDF8] shrink-0" />
              <h3 className="font-display text-[15px] font-extrabold tracking-[0.05em] text-white uppercase">
                CREDENCIAIS &amp; AUTENTICAÇÃO BAF
              </h3>
            </div>

            <div className="relative z-10 flex items-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#09353F]/80 border border-[#34D399]/65 text-[11px] font-bold tracking-wide text-[#86EFAC] uppercase shadow-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                <span>
                  REGISTO INSTITUCIONAL ·{' '}
                  {isDeceased ? 'EM MEMÓRIA' : isReserve ? 'RESERVA' : 'ATIVO'}
                </span>
              </span>
            </div>
          </div>

          {/* Warm Parchment Body with Faint Watermark Seal */}
          <div className="relative px-7 py-6">
            <img
              src={CARD_SEAL_URL}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 object-contain opacity-[0.07]"
            />

            <div className="relative z-10 grid grid-cols-12 gap-8 items-start">
              {/* Left 7 Columns: CREDENCIAIS E IDENTIFICAÇÃO CIVIL */}
              <div className="col-span-7 space-y-3">
                <h4 className="font-display text-xs font-extrabold tracking-[0.06em] uppercase text-[#0F2A56]">
                  CREDENCIAIS E IDENTIFICAÇÃO CIVIL
                </h4>

                <div className="space-y-2.5 text-[13.5px] text-slate-800">
                  <div className="flex items-start gap-2.5">
                    <CreditCard className="w-4 h-4 text-[#8A681F] shrink-0 mt-0.5" />
                    <p className="leading-snug tabular-nums">
                      <span className="font-semibold text-slate-600">
                        Bilhete de Identidade (BI):
                      </span>{' '}
                      <strong className="text-[#0B1D3B]">
                        {biNumber} · Emitido em {biIssueDate} (Arquivo Civil da Guiné-Bissau)
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#0F2A56] shrink-0" />
                    <p className="tabular-nums">
                      <span className="font-semibold text-slate-600">Data de Emissão:</span>{' '}
                      <strong className="text-[#0B1D3B]">{issueFormatted}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#8A681F] shrink-0" />
                    <p className="tabular-nums">
                      <span className="font-semibold text-slate-600">Válido Até:</span>{' '}
                      <strong className="text-[#0B1D3B]">{validUntilFormatted}</strong>
                    </p>
                  </div>

                  {isReserve && (
                    <div className="flex items-center gap-2.5 pt-1 text-amber-900">
                      <Archive className="w-4 h-4 text-[#B45309] shrink-0" />
                      <p className="tabular-nums">
                        <span className="font-semibold">Data da Reserva:</span>{' '}
                        <strong>
                          {reserveDate ? formatDisplayDate(reserveDate) : 'Sem data registada'}
                        </strong>
                      </p>
                    </div>
                  )}

                  {isDeceased && (
                    <div className="space-y-1.5 pt-1 rounded-xl bg-slate-900 text-white px-4 py-3 border border-slate-700">
                      <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#FCD116] uppercase">
                        <Award className="w-4 h-4 shrink-0" />
                        <span>Pasta de Honra · Em Memória</span>
                      </div>
                      <p className="text-[13px] tabular-nums">
                        <span className="text-slate-300">Data de Falecimento:</span>{' '}
                        <strong>
                          {deceasedDate ? formatDisplayDate(deceasedDate) : 'Sem data registada'}
                        </strong>
                      </p>
                      {condolenceNote && (
                        <p className="text-[13px] text-slate-100 leading-relaxed whitespace-pre-line">
                          <span className="text-[#FCD116] font-semibold">Nota de Pêsames:</span>{' '}
                          {condolenceNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right 5 Columns: AUTENTICAÇÃO DIGITAL BAF */}
              <div className="col-span-5 pl-7 border-l border-dashed border-[#DFD2B7] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-xs font-extrabold tracking-[0.06em] uppercase text-[#0F2A56]">
                    AUTENTICAÇÃO DIGITAL BAF
                  </h4>
                  <span className="font-mono text-xs font-bold text-[#8A681F]">
                    {agent.nfcTagId}
                  </span>
                </div>

                <div className="rounded-xl bg-[#FFFEFA] border border-[#DFC99B] p-4 flex items-end justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <svg
                      viewBox={`0 0 ${barcodeWidth} 32`}
                      preserveAspectRatio="none"
                      className="w-full h-10 text-[#0B1324]"
                      aria-label={`Código de barras ${agent.cardNumber}`}
                    >
                      {barcodeBars.map((bar, idx) => (
                        <rect
                          key={idx}
                          x={bar.x}
                          y={0}
                          width={bar.w}
                          height={32}
                          fill="currentColor"
                        />
                      ))}
                    </svg>
                    <p className="mt-1.5 text-center font-mono text-xs font-bold tracking-wider text-slate-700">
                      {agent.cardNumber}
                    </p>
                  </div>

                  <div className="relative w-16 h-16 shrink-0 flex items-center justify-center bg-white rounded-lg p-1 border border-[#DFC99B]">
                    {qrUrl ? (
                      <img
                        src={qrUrl}
                        alt="Código QR de Verificação"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-100 rounded-xs" />
                    )}

                    <svg
                      viewBox="0 0 80 80"
                      className="pointer-events-none absolute -left-6 -bottom-3 w-12 h-12 -rotate-12 opacity-65"
                      aria-hidden="true"
                    >
                      <circle cx="40" cy="40" r="34" fill="none" stroke="#475569" strokeWidth="2" />
                      <circle
                        cx="40"
                        cy="40"
                        r="27"
                        fill="none"
                        stroke="#475569"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />
                      <rect
                        x="6"
                        y="31"
                        width="68"
                        height="18"
                        rx="3"
                        fill="#FFFEFA"
                        fillOpacity="0.9"
                        stroke="#475569"
                        strokeWidth="1.2"
                      />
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
            </div>
          </div>
        </section>
      </div>

      {/* Permanently Fixed Rectangular Bottom Action Bar (No Rounded Corners) */}
      <nav
        aria-label="Ações do Dossier"
        style={{
          transition: 'left 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`no-print fixed bottom-0 left-0 right-0 z-40 bg-[#FFFEFA] border-t border-[#DEC899] shadow-[0_-8px_24px_-10px_rgba(15,42,86,0.2)] ${
          sidebarExpanded ? 'lg:left-64' : 'lg:left-[76px]'
        }`}
      >
        <div className="w-full grid grid-cols-3 gap-2 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => onOpenCredential(agent)}
            className="w-full py-3 px-2 rounded-none border border-[#0D2246] bg-gradient-to-b from-[#173668] to-[#0D2246] hover:from-[#1D427E] hover:to-[#102954] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <BadgeCheck className="w-4 h-4 text-[#F4CA4B] shrink-0" />
            <span>Credenciais</span>
          </button>

          <button
            type="button"
            disabled={!permissions.canEditAgents}
            onClick={() => onEdit(agent)}
            className={`w-full py-3 px-2 rounded-none border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
              permissions.canEditAgents
                ? 'bg-[#FFFEFA] hover:bg-[#FAF5E8] border-[#D8C59A] text-[#0F2A56] cursor-pointer'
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
            className={`w-full py-3 px-2 rounded-none border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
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
