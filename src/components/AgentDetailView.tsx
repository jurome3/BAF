import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  ChevronLeft,
  CreditCard,
  Droplets,
  FileText,
  KeyRound,
  LogOut,
  MapPin,
  Pencil,
  Shield,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { Agent, UserAccount, UserPermissions } from '../types/dga';
import { PORTRAIT_ASSETS } from '../data/seedAgents';
import { getCurrentGoogleUser } from '../utils/googleDriveAuth';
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
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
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
    getCurrentGoogleUser()?.photoURL ||
    (currentUser.role === 'SUPER_ADMIN'
      ? PORTRAIT_ASSETS.director
      : currentUser.role === 'ADMIN'
      ? PORTRAIT_ASSETS.chief
      : PORTRAIT_ASSETS.officer);

  const loggedUserRoleShort =
    currentUser.role === 'SUPER_ADMIN'
      ? 'Super Admin'
      : currentUser.role === 'ADMIN'
      ? 'Administrador'
      : 'Utilizador';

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
    <div
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(214, 202, 178, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(214, 202, 178, 0.16) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
      className="w-full min-h-screen pb-24 bg-[#F8F4EA]"
    >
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

        {/* Top-Right Logged-in User Icon & Role */}
        <div className="relative shrink-0" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            title={`${currentUser.name} (${loggedUserRoleFull})`}
            aria-label={`Utilizador ligado: ${currentUser.name} (${loggedUserRoleFull})`}
            className="flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-full bg-[#FAF6EC] hover:bg-[#F3EBD8] border border-[#DFC99B] transition cursor-pointer"
          >
            <div className="text-right leading-tight">
              <span className="block text-[10.5px] sm:text-xs font-extrabold text-[#0B1D3B] whitespace-nowrap">
                {loggedUserRoleShort}
              </span>
            </div>
            <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#D4B475] bg-[#EEF4FC] text-[#0F2A56] flex items-center justify-center shrink-0">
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
            </div>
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

      {/* Edge-to-Edge Content Stack (Zero Outer Side Margin) */}
      <div className="w-full space-y-2.5">
        {/* Profile Header — Full-Width Edge-to-Edge */}
        <section className="relative w-full bg-[#FFFEFA] border-b border-[#DFC99B] px-2.5 sm:px-4 py-3.5 space-y-3">
          <div className="flex items-center gap-3.5 sm:gap-5">
            {/* Compact Rounded Portrait with Original Gold Border */}
            <div className="relative shrink-0">
              <div className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px] rounded-2xl overflow-hidden bg-slate-100 border-2 border-[#D4B475] shadow-xs">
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
                  <div className="w-full h-full flex items-center justify-center bg-[#E8EEF7] text-[#0F2A56] font-display text-2xl font-bold">
                    {agent.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            {/* Nome (in the top slot beside the portrait) */}
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-1.5">
                <p className="font-display text-[11px] sm:text-xs font-extrabold tracking-[0.06em] uppercase text-[#8A681F]">
                  INFORMAÇÕES DO AGENTE
                </p>
                <Shield className="w-3.5 h-3.5 text-[#0F2A56] shrink-0" />
              </div>

              <div className="relative pt-0.5">
                <span className="pointer-events-none absolute -top-2 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                  Nome
                </span>
                <div className="min-h-[46px] px-3 py-2 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                  <User className="w-4 h-4 text-[#0F2A56] shrink-0" />
                  <h2 className="font-display text-sm sm:text-lg font-extrabold text-[#0B1D3B] uppercase leading-snug tracking-tight">
                    {agent.fullName}
                  </h2>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Paired 2-Column Groups: (N.º Cartão | Chave), (Categoria | Grupo Sanguíneo), (Data de Emissão | Data de Validade) */}
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 pt-2">
            {/* Group 1A: N.º de Cartão */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                N.º de Cartão
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#8A681F] shrink-0" />
                <span className="font-mono text-xs sm:text-sm font-extrabold text-[#0B1D3B] tabular-nums truncate">
                  {agent.cardNumber}
                </span>
              </div>
            </div>

            {/* Group 1B: Chave */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Chave
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                <KeyRound className="w-4 h-4 text-[#0F2A56] shrink-0" />
                <span className="font-mono text-xs sm:text-sm font-extrabold text-[#0B1D3B] truncate">
                  {agentCode}
                </span>
              </div>
            </div>

            {/* Group 2A: Categoria */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Categoria
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                <Award className="w-4 h-4 text-[#B45309] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#0B1D3B] truncate">
                  {patente}
                </span>
              </div>
            </div>

            {/* Group 2B: Grupo Sanguíneo */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#B91C1C] bg-gradient-to-b from-[#FFFEFA] to-[#FCE9EA] rounded-xs leading-tight">
                Grupo Sanguíneo
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FCE9EA] border border-[#F3C2C5] flex items-center gap-2 min-w-0">
                <Droplets className="w-4 h-4 text-[#B91C1C] shrink-0" />
                <span className="text-sm font-extrabold text-[#B91C1C] truncate">
                  {agent.bloodType}
                </span>
              </div>
            </div>

            {/* Group 3A: Data de Emissão (Início) */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Data de Emissão
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-[#0F2A56] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#0B1D3B] tabular-nums truncate">
                  {issueFormatted}
                </span>
              </div>
            </div>

            {/* Group 3B: Válido Até (Fim) */}
            <div className="relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Válido Até
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-[#8A681F] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#0B1D3B] tabular-nums truncate">
                  {validUntilFormatted}
                </span>
              </div>
            </div>

            {/* Row 4: Função (Full Width, wraps cleanly to show all info) */}
            <div className="col-span-2 relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Função
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-start gap-2.5 min-w-0">
                <Briefcase className="w-4 h-4 text-[#8A681F] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm font-bold text-[#0B1D3B] leading-snug break-words">
                  {agent.rankTitle}
                  {agent.operationalRole ? ` — ${agent.operationalRole}` : ''}
                </p>
              </div>
            </div>

            {/* Row 5: Posto de Serviço / Localidade (Full Width, wraps cleanly to show all info) */}
            <div className="col-span-2 relative">
              <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                Posto de Serviço / Localidade
              </span>
              <div className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DFC99B] flex items-start gap-2.5 min-w-0">
                <MapPin className="w-4 h-4 text-[#0F2A56] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm font-bold text-[#0B1D3B] leading-snug break-words">
                  {agent.postLocation}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Main Content Grid — Edge-to-Edge Full Width */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
          {/* LEFT / TOP COLUMN: CREDENCIAIS E IDENTIFICAÇÃO CIVIL + LOTAÇÃO */}
          <div className="lg:col-span-7 space-y-2.5">
            {/* Card 1: CREDENCIAIS E IDENTIFICAÇÃO CIVIL (Directly above LOTAÇÃO) */}
            <section className="w-full bg-[#FFFEFA] border-y lg:border border-[#DFC99B] px-2.5 sm:px-4 py-4 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4.5 h-4.5 text-[#0F2A56] shrink-0" />
                <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#0B1D3B] uppercase">
                  CREDENCIAIS E IDENTIFICAÇÃO CIVIL
                </h3>
              </div>

              <div className="space-y-4 pt-1">
                <div className="relative">
                  <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                    Bilhete de Identidade (BI)
                  </span>
                  <div className="rounded-xl bg-[#FAF6EC] border border-[#DFC99B] px-3.5 py-2.5 flex items-start gap-2.5">
                    <CreditCard className="w-4 h-4 text-[#0F2A56] shrink-0 mt-0.5" />
                    <p className="text-[13px] sm:text-sm font-semibold text-[#0B1D3B] leading-relaxed tabular-nums">
                      {biNumber} · Emitido em {biIssueDate} (Arquivo Civil da Guiné-Bissau)
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <span className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFFEFA] to-[#FAF6EC] rounded-xs leading-tight">
                    Emissão e Validade
                  </span>
                  <div className="rounded-xl bg-[#FAF6EC] border border-[#DFC99B] px-3.5 py-2.5 flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#0F2A56] shrink-0 mt-0.5" />
                    <p className="text-[13px] sm:text-sm font-semibold text-[#0B1D3B] leading-relaxed tabular-nums">
                      Emitido em {issueFormatted} · Válido até {validUntilFormatted}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Situação Especial: Pasta de Reserva ou Pasta de Honra (Em Memória) */}
            {isReserve && (
              <section className="w-full bg-[#FFF9EC] border-y lg:border border-[#E5CFA0] px-2.5 sm:px-4 py-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Archive className="w-4.5 h-4.5 text-[#B45309] shrink-0" />
                  <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#0B1D3B] uppercase">
                    PASTA DE RESERVA
                  </h3>
                </div>
                <div className="relative pt-1">
                  <span className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A681F] bg-gradient-to-b from-[#FFF9EC] to-white rounded-xs leading-tight">
                    Data da Reserva
                  </span>
                  <div className="rounded-xl bg-white border border-[#DFC99B] px-3.5 py-2.5 flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#B45309] shrink-0" />
                    <p className="text-[13px] sm:text-sm font-bold text-[#0B1D3B] tabular-nums">
                      {reserveDate ? formatDisplayDate(reserveDate) : 'Sem data registada'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {isDeceased && (
              <section className="w-full bg-slate-900 text-white border-y lg:border border-slate-700 px-2.5 sm:px-4 py-4 space-y-3.5">
                <div className="flex items-center gap-2">
                  <Award className="w-4.5 h-4.5 text-[#FCD116] shrink-0" />
                  <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-white uppercase">
                    PASTA DE HONRA · EM MEMÓRIA
                  </h3>
                </div>

                <div className="relative pt-1">
                  <span className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#FCD116] bg-slate-900 rounded-xs leading-tight">
                    Data de Falecimento
                  </span>
                  <div className="rounded-xl bg-slate-800 border border-slate-600 px-3.5 py-2.5 flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#FCD116] shrink-0" />
                    <p className="text-[13px] sm:text-sm font-bold text-white tabular-nums">
                      {deceasedDate ? formatDisplayDate(deceasedDate) : 'Sem data registada'}
                    </p>
                  </div>
                </div>

                {condolenceNote && (
                  <div className="relative pt-1">
                    <span className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#FCD116] bg-slate-900 rounded-xs leading-tight">
                      Nota de Pêsames
                    </span>
                    <div className="rounded-xl bg-slate-800 border border-slate-600 px-3.5 py-3">
                      <p className="text-[13px] sm:text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                        {condolenceNote}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* RIGHT / BOTTOM COLUMN: AUTENTICAÇÃO DIGITAL BAF */}
          <section className="lg:col-span-5 w-full bg-[#FFFEFA] border-y lg:border border-[#DFC99B] px-2.5 sm:px-4 py-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#0F2A56]" />
                  <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#0B1D3B] uppercase">
                    AUTENTICAÇÃO DIGITAL BAF
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#8A681F]">
                  {agent.nfcTagId}
                </span>
              </div>

              <div className="pt-2 border-t border-[#EFE7D6] relative flex items-end justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <svg
                    viewBox={`0 0 ${barcodeWidth} 32`}
                    preserveAspectRatio="none"
                    className="w-full h-9 text-[#0B1324]"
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
                  <p className="mt-1 text-center font-mono text-[10.5px] font-bold tracking-wider text-slate-700">
                    {agent.cardNumber}
                  </p>
                  <p className="mt-1 text-[10.5px] text-slate-600 truncate">
                    Autenticação Digital: <strong className="text-[#0B1D3B]">BAF</strong>
                  </p>
                </div>

                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center bg-white rounded-md p-1 border border-[#DFC99B]">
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
            </section>
        </div>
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
