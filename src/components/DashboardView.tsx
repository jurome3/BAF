import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Plane,
  Shield,
} from 'lucide-react';
import { Agent, AppView } from '../types/dga';
import { GB_CREST_URL } from '../utils/cardAssets';

interface DashboardViewProps {
  agents: Agent[];
  canAddAgents?: boolean;
  onNavigate: (view: AppView) => void;
  onSelectAgent?: (agent: Agent) => void;
  onAddAgent?: () => void;
  onToggleSidebar?: () => void;
}

const CornerGlyph: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M2 26 V2 H26 M6 26 V6 H26 M6 14 H14 V6 M10 26 V18 H2 V10"
      fill="none"
      stroke="#C9A860"
      strokeWidth="1.2"
      strokeLinecap="square"
    />
  </svg>
);

const CornerOrnaments: React.FC = () => (
  <>
    <CornerGlyph className="pointer-events-none absolute top-1 left-1 sm:top-1.5 sm:left-1.5 w-4 h-4 sm:w-6 sm:h-6 opacity-85" />
    <CornerGlyph className="pointer-events-none absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-4 h-4 sm:w-6 sm:h-6 opacity-85 -scale-x-100" />
    <CornerGlyph className="pointer-events-none absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 w-4 h-4 sm:w-6 sm:h-6 opacity-85 -scale-y-100" />
    <CornerGlyph className="pointer-events-none absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 w-4 h-4 sm:w-6 sm:h-6 opacity-85 -scale-x-100 -scale-y-100" />
  </>
);

function formatRelativeTimePt(isoDate?: string): string {
  if (!isoDate) return 'Recente';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Agora';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m atrás`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  return `${days}d atrás`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  agents,
  onNavigate,
  onSelectAgent,
}) => {
  const [activeKpiId, setActiveKpiId] = useState<AppView | null>(null);
  const touchReleaseTimerRef = useRef<number | null>(null);

  const updateKpiFromPoint = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY);
    const id = el?.closest('[data-kpi-card]')?.getAttribute('data-kpi-card') as AppView | null;
    setActiveKpiId(id || null);
  };

  const handleTouchRelease = () => {
    if (touchReleaseTimerRef.current) {
      window.clearTimeout(touchReleaseTimerRef.current);
    }
    touchReleaseTimerRef.current = window.setTimeout(() => {
      setActiveKpiId(null);
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (touchReleaseTimerRef.current) {
        window.clearTimeout(touchReleaseTimerRef.current);
      }
    };
  }, []);

  const { dgCount, fiscCount, frontCount, totalActive } = useMemo(() => {
    let dg = 0;
    let fisc = 0;
    let front = 0;
    let active = 0;
    for (const a of agents) {
      if (a.status !== 'ATIVO') continue;
      active++;
      if (a.department === 'DIRECAO_GERAL') dg++;
      else if (a.department === 'FISCALIZACAO') fisc++;
      else if (a.department === 'FRONTEIRAS') front++;
    }
    return { dgCount: dg, fiscCount: fisc, frontCount: front, totalActive: active };
  }, [agents]);

  const operationalPct = agents.length > 0 ? Math.round((totalActive / agents.length) * 100) : 100;

  const dgPct = totalActive > 0 ? Math.round((dgCount / totalActive) * 100) : 0;
  const fiscPct = totalActive > 0 ? Math.round((fiscCount / totalActive) * 100) : 0;
  const frontPct = totalActive > 0 ? Math.round((frontCount / totalActive) * 100) : 0;

  const recentEvents = useMemo(() => {
    let newest: Agent | undefined;
    let newestTs = -Infinity;
    let latestUpdated: Agent | undefined;
    let latestUpdatedTs = -Infinity;
    let secondUpdated: Agent | undefined;
    let secondUpdatedTs = -Infinity;

    for (const a of agents) {
      const cTs = new Date(a.createdAt).getTime() || 0;
      if (cTs > newestTs) {
        newestTs = cTs;
        newest = a;
      }
      const uTs = new Date(a.updatedAt).getTime() || 0;
      if (uTs > latestUpdatedTs) {
        secondUpdated = latestUpdated;
        secondUpdatedTs = latestUpdatedTs;
        latestUpdated = a;
        latestUpdatedTs = uTs;
      } else if (uTs > secondUpdatedTs) {
        secondUpdated = a;
        secondUpdatedTs = uTs;
      }
    }

    const resolvedUpdated =
      latestUpdated && newest && latestUpdated.id === newest.id && secondUpdated
        ? secondUpdated
        : latestUpdated;

    return [
      newest
        ? {
            id: `evt-new-${newest.id}`,
            dotColor: 'bg-[#1A56DB]',
            title: `Novo Agente Registado: ${newest.cardNumber} · ${newest.fullName}`,
            subtitle: `${formatRelativeTimePt(newest.createdAt)} · Emissão de ficha oficial`,
            agent: newest,
          }
        : null,
      resolvedUpdated
        ? {
            id: `evt-upd-${resolvedUpdated.id}`,
            dotColor: 'bg-[#00995D]',
            title: `Ficha Atualizada: ${resolvedUpdated.cardNumber} · ${resolvedUpdated.rankTitle}`,
            subtitle: `${formatRelativeTimePt(resolvedUpdated.updatedAt)} · Atualização de cadastro`,
            agent: resolvedUpdated,
          }
        : null,
      {
        id: 'evt-scale',
        dotColor: 'bg-[#D8111F]',
        title: 'Escala de Serviço: Comando BAF & Postos de Fronteira',
        subtitle: `${totalActive} agentes em serviço · Atribuição de postos`,
        agent: undefined,
      },
    ].filter(Boolean) as {
      id: string;
      dotColor: string;
      title: string;
      subtitle: string;
      agent?: Agent;
    }[];
  }, [agents, totalActive]);

  const kpiCards = [
    {
      id: 'agents' as AppView,
      count: totalActive,
      title: 'Ativos Totais',
      subtitle: 'Efetivo em serviço ativo',
      badgeBg: 'bg-[#DCFCE7] text-[#15803D]',
      badgeIcon: <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />,
      badgeLabel: `${operationalPct}% Operacional`,
      emblemBg: 'bg-[#DCE8FB]',
      emblem: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
          {/* Analytics Chart Window Behind Officers */}
          <rect x="19" y="8" width="29" height="19" rx="2.5" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.4" />
          <line x1="22" y1="14" x2="45" y2="14" stroke="#DBEAFE" strokeWidth="0.9" />
          <line x1="22" y1="19" x2="45" y2="19" stroke="#DBEAFE" strokeWidth="0.9" />
          <path d="M23 23 L29 18 L34 20.5 L42 12.5 L45 14 V24 H23 Z" fill="#BFDBFE" opacity="0.7" />
          <path d="M23 23 L29 18 L34 20.5 L42 12.5 L45 14" fill="none" stroke="#1D4ED8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="29" cy="18" r="1.3" fill="#1D4ED8" />
          <circle cx="34" cy="20.5" r="1.3" fill="#1D4ED8" />
          <circle cx="42" cy="12.5" r="1.3" fill="#1D4ED8" />

          {/* Left Officer (Male) */}
          <path d="M10 53 C10 41 14 38.5 22 38.5 C30 38.5 34 41 34 53 Z" fill="#1E40AF" stroke="#0F172A" strokeWidth="1.3" />
          <polygon points="19,39 22,49 25,39" fill="#F8FAFC" />
          <polygon points="21,40 23,40 22.6,47 21.4,47" fill="#0F172A" />
          <rect x="12.5" y="38.5" width="4" height="1.8" rx="0.6" fill="#FBBF24" />
          <rect x="27.5" y="38.5" width="4" height="1.8" rx="0.6" fill="#FBBF24" />
          <rect x="14" y="45" width="4" height="2.2" rx="0.5" fill="#FBBF24" />
          <rect x="26" y="45" width="4" height="1.5" rx="0.5" fill="#93C5FD" />
          <circle cx="22" cy="31" r="6" fill="#7C4A2D" stroke="#0F172A" strokeWidth="1.3" />
          <path d="M15 26 Q22 20 29 26 L28.5 29 H15.5 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="1.2" />
          <ellipse cx="22" cy="28.8" rx="6.8" ry="1.4" fill="#0F172A" />
          <circle cx="22" cy="24.5" r="1.3" fill="#FBBF24" />

          {/* Right Officer (Female) */}
          <path d="M31 53 C31 42 35 39.5 42.5 39.5 C50 39.5 54 42 54 53 Z" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1.3" />
          <polygon points="39.5,40 42.5,49 45.5,40" fill="#F8FAFC" />
          <polygon points="41.6,41 43.4,41 43.1,47.5 41.9,47.5" fill="#0F172A" />
          <rect x="34" y="39.5" width="3.5" height="1.6" rx="0.6" fill="#FBBF24" />
          <rect x="47.5" y="39.5" width="3.5" height="1.6" rx="0.6" fill="#FBBF24" />
          <rect x="46" y="45.5" width="4" height="2" rx="0.5" fill="#FBBF24" />
          <circle cx="42.5" cy="31.5" r="5.5" fill="#8D5524" stroke="#0F172A" strokeWidth="1.3" />
          <path d="M36 28 Q42.5 22 49 28 L48.5 31 H36.5 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="1.2" />
          <circle cx="42.5" cy="25.5" r="1.1" fill="#FBBF24" />
        </svg>
      ),
    },
    {
      id: 'dept_direcao_geral' as AppView,
      count: dgCount,
      title: 'Comando BAF',
      subtitle: 'Serviços centrais e comando',
      badgeBg: 'bg-[#FEF3C7] text-[#92400E]',
      badgeIcon: <Building2 className="w-3 h-3 shrink-0" />,
      badgeLabel: 'Sede Central — Bissau',
      emblemBg: 'bg-[#FDF0CC]',
      emblem: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
          {/* Flagpole + Guiné-Bissau Flag */}
          <line x1="32" y1="7" x2="32" y2="19.5" stroke="#92400E" strokeWidth="1.6" />
          <path d="M37.5 7.5 H48.5 V12 H37.5 Z" fill="#FCD116" />
          <path d="M37.5 12 H48.5 V16.5 H37.5 Z" fill="#008E3B" />
          <path d="M32 7.5 H37.8 V16.5 H32 Z" fill="#D8111F" />
          <polygon
            points="34.9,10 35.4,11.3 36.7,11.3 35.6,12.1 36,13.4 34.9,12.6 33.8,13.4 34.2,12.1 33.1,11.3 34.4,11.3"
            fill="#0F172A"
          />
          <rect x="32" y="7.5" width="16.5" height="9" fill="none" stroke="#92400E" strokeWidth="0.9" />

          {/* Pediment */}
          <polygon points="13,26.5 32,17.5 51,26.5" fill="#FDE68A" stroke="#B45309" strokeWidth="1.4" />
          <polygon points="20,25 32,19.5 44,25" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.9" />
          <rect x="14.5" y="26.5" width="35" height="2.6" fill="#FCD34D" stroke="#B45309" strokeWidth="1.1" />

          {/* Building Body & 4 Fluted Columns */}
          <rect x="16" y="29" width="32" height="17" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.3" />
          <rect x="29.5" y="34.5" width="5" height="11.5" rx="2.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
          <rect x="18" y="29" width="3.6" height="17" fill="#FDE68A" stroke="#B45309" strokeWidth="1.1" />
          <rect x="24.5" y="29" width="3.6" height="17" fill="#FDE68A" stroke="#B45309" strokeWidth="1.1" />
          <rect x="35.9" y="29" width="3.6" height="17" fill="#FDE68A" stroke="#B45309" strokeWidth="1.1" />
          <rect x="42.4" y="29" width="3.6" height="17" fill="#FDE68A" stroke="#B45309" strokeWidth="1.1" />

          {/* Stepped Plinth Base */}
          <rect x="13" y="46" width="38" height="2.8" rx="0.6" fill="#FDE68A" stroke="#B45309" strokeWidth="1.1" />
          <rect x="10.5" y="48.8" width="43" height="3" rx="0.6" fill="#F59E0B" stroke="#92400E" strokeWidth="1.1" />
        </svg>
      ),
    },
    {
      id: 'dept_fiscalizacao' as AppView,
      count: fiscCount,
      title: 'Fiscalização BAF',
      subtitle: 'Brigada fiscal e inspeção',
      badgeBg: 'bg-[#DCFCE7] text-[#15803D]',
      badgeIcon: <Shield className="w-3 h-3 shrink-0" />,
      badgeLabel: 'Vigilância Operacional',
      emblemBg: 'bg-[#DDF8E8]',
      emblem: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
          <path
            d="M32 10 L49.5 16.5 V31 C49.5 42.5 41.2 50 32 54 C22.8 50 14.5 42.5 14.5 31 V16.5 Z"
            fill="#BBF7D0"
            stroke="#15803D"
            strokeWidth="1.8"
          />
          <path
            d="M32 14 L45.8 19.2 V31 C45.8 40 39.2 46.2 32 49.5 C24.8 46.2 18.2 40 18.2 31 V19.2 Z"
            fill="#ECFDF5"
            stroke="#16A34A"
            strokeWidth="1.3"
          />
          {/* Small Emerald Star */}
          <polygon
            points="32,17.5 33.1,20.3 36,20.3 33.7,22 34.5,24.8 32,23.1 29.5,24.8 30.3,22 28,20.3 30.9,20.3"
            fill="#16A34A"
          />
          {/* Justice Scales */}
          <line x1="32" y1="26.5" x2="32" y2="42.5" stroke="#15803D" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="27" y="42.5" width="10" height="2.4" rx="1" fill="#15803D" />
          <line x1="21.5" y1="29.5" x2="42.5" y2="29.5" stroke="#15803D" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M22.5 29.5 L19.5 36.5 H25.5 Z" fill="none" stroke="#16A34A" strokeWidth="1.1" />
          <path d="M41.5 29.5 L38.5 36.5 H44.5 Z" fill="none" stroke="#16A34A" strokeWidth="1.1" />
          <path d="M19 36.5 Q22.5 40 26 36.5 Z" fill="#4ADE80" stroke="#15803D" strokeWidth="1.1" />
          <path d="M38 36.5 Q41.5 40 45 36.5 Z" fill="#4ADE80" stroke="#15803D" strokeWidth="1.1" />
        </svg>
      ),
    },
    {
      id: 'dept_fronteiras' as AppView,
      count: frontCount,
      title: 'Controlo de Fronteiras',
      subtitle: 'Portos, aeroporto e postos',
      badgeBg: 'bg-[#E0F2FE] text-[#0369A1]',
      badgeIcon: <Plane className="w-3 h-3 shrink-0" />,
      badgeLabel: 'Postos Fronteiriços',
      emblemBg: 'bg-[#E3F1FD]',
      emblem: (
        <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
          {/* Globe Behind Barrier */}
          <circle cx="40.5" cy="24" r="11" fill="#EFF6FF" stroke="#1D5B9E" strokeWidth="1.5" />
          <ellipse cx="40.5" cy="24" rx="5.2" ry="11" fill="none" stroke="#1D5B9E" strokeWidth="1.2" />
          <line x1="29.5" y1="24" x2="51.5" y2="24" stroke="#1D5B9E" strokeWidth="1.2" />
          <path d="M31.5 18.5 Q40.5 20.5 49.5 18.5" fill="none" stroke="#1D5B9E" strokeWidth="1" />
          <path d="M31.5 29.5 Q40.5 27.5 49.5 29.5" fill="none" stroke="#1D5B9E" strokeWidth="1" />

          {/* Watchtower */}
          <line x1="20.5" y1="9" x2="20.5" y2="15" stroke="#1D5B9E" strokeWidth="1.5" strokeLinecap="round" />
          <polygon points="12,17 29,17 27,15 14,15" fill="#93C5FD" stroke="#1D5B9E" strokeWidth="1.3" />
          <polygon points="12,17 29,17 26.5,25 14.5,25" fill="#DBEAFE" stroke="#1D5B9E" strokeWidth="1.5" />
          <line x1="17.5" y1="17" x2="18.2" y2="25" stroke="#1D5B9E" strokeWidth="1.1" />
          <line x1="23.5" y1="17" x2="22.8" y2="25" stroke="#1D5B9E" strokeWidth="1.1" />
          <rect x="16" y="25" width="9" height="24" fill="#BFDBFE" stroke="#1D5B9E" strokeWidth="1.5" />
          <line x1="18.5" y1="31" x2="22.5" y2="31" stroke="#1D5B9E" strokeWidth="1.1" />
          <line x1="18.5" y1="36" x2="22.5" y2="36" stroke="#1D5B9E" strokeWidth="1.1" />

          {/* Checkpoint Kiosk + Striped Boom Barrier */}
          <rect x="26" y="38.5" width="6.5" height="10.5" rx="1" fill="#93C5FD" stroke="#1D5B9E" strokeWidth="1.4" />
          <rect x="28" y="39" width="25" height="4" rx="1.5" fill="#FFFFFF" stroke="#1D5B9E" strokeWidth="1.4" />
          <line x1="33" y1="39" x2="36" y2="43" stroke="#1D5B9E" strokeWidth="2.2" />
          <line x1="39.5" y1="39" x2="42.5" y2="43" stroke="#1D5B9E" strokeWidth="2.2" />
          <line x1="46" y1="39" x2="49" y2="43" stroke="#1D5B9E" strokeWidth="2.2" />

          {/* Ground Baseline */}
          <line x1="11" y1="49" x2="54" y2="49" stroke="#1D5B9E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
    },
  ];

  const divisions = [
    {
      id: 'dept_direcao_geral' as AppView,
      label: 'Sede Central (Bissau)',
      count: dgCount,
      pct: dgPct,
      barColor: 'bg-[#1A56DB]',
    },
    {
      id: 'dept_fiscalizacao' as AppView,
      label: 'Brigada Fiscal',
      count: fiscCount,
      pct: fiscPct,
      barColor: 'bg-[#00995D]',
    },
    {
      id: 'dept_fronteiras' as AppView,
      label: 'Postos Fronteiriços',
      count: frontCount,
      pct: frontPct,
      barColor: 'bg-[#38BDF8]',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-5rem)] baf-canvas-bg relative overflow-x-clip">
      {/* Top Horizontal Tricolor Flag Ribbon with 3 Centered Stars */}
      <div aria-hidden="true" className="w-full flex flex-col">
        <div className="h-[4px] w-full bg-[#D8111F]" />
        <div className="h-[6px] w-full bg-[#FCD116] grid grid-cols-3 items-center">
          <span className="text-[7px] leading-none text-[#0F172A] text-center select-none">★</span>
          <span className="text-[7px] leading-none text-[#0F172A] text-center select-none">★</span>
          <span className="text-[7px] leading-none text-[#0F172A] text-center select-none">★</span>
        </div>
        <div className="h-[4px] w-full bg-[#008E3B]" />
      </div>

      {/* Subtle Architectural Side Geometric Pattern + GB Crest Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-16 right-0 w-28 opacity-[0.045]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #0F2A56 0 1px, transparent 1px 18px), repeating-linear-gradient(-45deg, #0F2A56 0 1px, transparent 1px 18px)',
        }}
      />
      <img
        src={GB_CREST_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none hidden lg:block absolute top-20 right-12 w-72 h-72 object-contain opacity-[0.04]"
      />

      {/* Main Content */}
      <section className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {/* 4 KPI Cards with Gold Corner Ornaments & Illustrated Emblems */}
        <div
          onPointerLeave={() => setActiveKpiId(null)}
          onTouchStart={(e) => {
            if (touchReleaseTimerRef.current) {
              window.clearTimeout(touchReleaseTimerRef.current);
            }
            const t = e.touches[0];
            if (t) updateKpiFromPoint(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t) updateKpiFromPoint(t.clientX, t.clientY);
          }}
          onTouchEnd={handleTouchRelease}
          onTouchCancel={() => setActiveKpiId(null)}
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5"
        >
          {kpiCards.map((card) => {
            const isActive = activeKpiId === card.id;
            return (
              <button
                key={card.id}
                type="button"
                data-kpi-card={card.id}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setActiveKpiId(card.id);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== 'touch' && activeKpiId === card.id) {
                    setActiveKpiId(null);
                  }
                }}
                onClick={() => onNavigate(card.id)}
                className={`group relative text-left rounded-xl sm:rounded-2xl border p-3.5 sm:p-6 transition-all duration-300 ease-out cursor-pointer flex flex-col justify-between min-h-[168px] sm:min-h-[214px] overflow-hidden will-change-transform ${
                  isActive
                    ? 'bg-gradient-to-br from-white via-white to-[#FFF8E6] border-[#C5AF78] -translate-y-1.5 scale-[1.025] shadow-[0_14px_28px_-10px_rgba(15,42,86,0.22),0_0_0_1px_rgba(197,175,120,0.35)]'
                    : 'bg-white border-slate-200/90 shadow-xs'
                }`}
              >
                {/* Sweeping Gold Gloss Overlay */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-[#F4CA4B]/20 to-transparent -skew-x-12 transition-transform duration-700 ease-out ${
                    isActive ? 'translate-x-[340%]' : '-translate-x-full'
                  }`}
                />

                <CornerOrnaments />

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div
                    className={`w-11 h-11 sm:w-16 sm:h-16 rounded-full ${card.emblemBg} flex items-center justify-center shrink-0 [&>svg]:w-8 [&>svg]:h-8 sm:[&>svg]:w-12 sm:[&>svg]:h-12 transition-transform duration-300 ease-out ${
                      isActive ? 'scale-110 -rotate-3' : ''
                    }`}
                  >
                    {card.emblem}
                  </div>
                  <ArrowUpRight
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-all duration-300 shrink-0 ${
                      isActive
                        ? 'text-[#0F2A56] translate-x-1 -translate-y-1 scale-110'
                        : 'text-slate-400'
                    }`}
                  />
                </div>

                <div className="relative z-10 mt-2.5 sm:mt-4">
                  <p className="font-display tabular-nums text-2xl sm:text-[34px] font-extrabold text-[#0B1D3B] tracking-tight leading-none">
                    {card.count}
                  </p>
                  <h2 className="font-display text-[13px] sm:text-base font-extrabold text-[#0B1D3B] mt-1.5 sm:mt-2 leading-snug">
                    {card.title}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                    {card.subtitle}
                  </p>
                </div>

                <div className="relative z-10 mt-2.5 sm:mt-4">
                  <span
                    className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold max-w-full transition-transform duration-300 ${
                      card.badgeBg
                    } ${isActive ? 'translate-x-0.5' : ''}`}
                  >
                    {card.badgeIcon}
                    <span className="truncate">{card.badgeLabel}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom 3 Analytical Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 1: Atividade Recente e Alertas */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
            <div className="mb-5">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3B]">
                Atividade Recente e Alertas
              </h3>
            </div>

            <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
              {recentEvents.map((evt) => (
                <div key={evt.id} className="relative">
                  <span
                    className={`absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full ${evt.dotColor} ring-4 ring-white`}
                  />
                  {evt.agent && onSelectAgent ? (
                    <button
                      type="button"
                      onClick={() => onSelectAgent(evt.agent!)}
                      className="text-left group cursor-pointer"
                    >
                      <p className="text-xs sm:text-[13px] font-bold text-[#0B1D3B] group-hover:text-[#1A56DB] transition leading-snug">
                        {evt.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{evt.subtitle}</p>
                    </button>
                  ) : (
                    <div>
                      <p className="text-xs sm:text-[13px] font-bold text-[#0B1D3B] leading-snug">
                        {evt.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{evt.subtitle}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Postos e Divisões */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
            <div className="mb-5">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3B]">
                Postos e Divisões
              </h3>
            </div>

            <div className="space-y-4">
              {divisions.map((div) => (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => onNavigate(div.id)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs sm:text-[13px] font-bold text-[#0B1D3B] group-hover:text-[#1A56DB] transition">
                      {div.label}
                    </span>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {div.count} Agentes ({div.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${div.barColor} transition-all duration-500`}
                      style={{ width: `${Math.max(div.pct, div.count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Card 3: Status dos Postos (Mapa) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
            <div className="mb-3">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B1D3B]">
                Status dos Postos (Mapa)
              </h3>
            </div>

            <div className="relative rounded-xl border border-slate-200/80 bg-[#EFF3F8] overflow-hidden h-[190px]">
              {/* Top-left Overlay Counter inside Map */}
              <div className="pointer-events-none absolute top-2.5 left-3 z-10 leading-tight">
                <p className="text-[11px] font-semibold text-slate-700">Pontos de Controlo</p>
                <p className="text-[11.5px] font-extrabold text-[#0B1D3B]">
                  Ativos: {operationalPct}%
                </p>
              </div>

              {/* Illustrated Stylized Map of Guiné-Bissau & 4 Checkpoints */}
              <svg
                viewBox="0 0 360 190"
                className="w-full h-full"
                aria-label="Mapa dos postos operacionais na Guiné-Bissau"
              >
                {/* Ocean / Grid */}
                <rect width="360" height="190" fill="#EDF2F7" />
                <path
                  d="M0 78 Q55 68 95 84 T170 90 T230 106"
                  fill="none"
                  stroke="#DCE5F0"
                  strokeWidth="3"
                />
                {/* Guiné-Bissau Mainland Silhouette */}
                <path
                  d="M74 32 L140 24 L205 22 L276 20 L322 34 L334 58 L302 92 L256 116 L218 148 L180 166 L142 158 L116 130 L98 100 L64 86 L56 58 Z"
                  fill="#DDE6F2"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                {/* Bijagós Islands */}
                <circle cx="62" cy="118" r="8" fill="#DDE6F2" stroke="#CBD5E1" strokeWidth="1" />
                <circle cx="80" cy="134" r="6" fill="#DDE6F2" stroke="#CBD5E1" strokeWidth="1" />
                <circle cx="48" cy="138" r="5" fill="#DDE6F2" stroke="#CBD5E1" strokeWidth="1" />
                <circle cx="96" cy="146" r="5" fill="#DDE6F2" stroke="#CBD5E1" strokeWidth="1" />

                {/* Pin 1: Bissau (Sede) */}
                <g onClick={() => onNavigate('dept_direcao_geral')} className="cursor-pointer">
                  <circle cx="138" cy="96" r="10" fill="#1A56DB" fillOpacity="0.18" />
                  <circle cx="138" cy="96" r="5" fill="#1A56DB" stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x="104"
                    y="82"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0F2A56"
                    fontFamily="sans-serif"
                  >
                    Bissau (Sede)
                  </text>
                </g>

                {/* Pin 2: Aeroporto */}
                <g onClick={() => onNavigate('dept_fronteiras')} className="cursor-pointer">
                  <circle cx="212" cy="96" r="10" fill="#00995D" fillOpacity="0.18" />
                  <circle cx="212" cy="96" r="5" fill="#00995D" stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x="196"
                    y="81"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0F2A56"
                    fontFamily="sans-serif"
                  >
                    Aeroporto
                  </text>
                </g>

                {/* Pin 3: Porto de Bissau */}
                <g onClick={() => onNavigate('dept_fiscalizacao')} className="cursor-pointer">
                  <circle cx="144" cy="122" r="10" fill="#0EA5E9" fillOpacity="0.2" />
                  <circle cx="144" cy="122" r="5" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x="60"
                    y="148"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0F2A56"
                    fontFamily="sans-serif"
                  >
                    Porto de Bissau
                  </text>
                </g>

                {/* Pin 4: Fronteira Norte/Sul */}
                <g onClick={() => onNavigate('dept_fronteiras')} className="cursor-pointer">
                  <circle cx="192" cy="162" r="10" fill="#06B6D4" fillOpacity="0.2" />
                  <circle cx="192" cy="162" r="5" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x="204"
                    y="166"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0F2A56"
                    fontFamily="sans-serif"
                  >
                    Fronteira Norte/Sul
                  </text>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
