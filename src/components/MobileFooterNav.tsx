import React from 'react';
import {
  LayoutDashboard,
  Users,
  Printer,
  Archive,
  Settings,
  BadgeCheck,
  Pencil,
  Trash2,
} from 'lucide-react';
import { AppView } from '../types/dga';

interface MobileFooterNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  archiveCount?: number;
  // Contextual Agent Detail actions
  isAgentDetail?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onGenerateCredential?: () => void;
  onEditAgent?: () => void;
  onDeleteAgent?: () => void;
}

export const MobileFooterNav: React.FC<MobileFooterNavProps> = ({
  activeView,
  onSelectView,
  archiveCount = 0,
  isAgentDetail = false,
  canEdit = true,
  canDelete = true,
  onGenerateCredential,
  onEditAgent,
  onDeleteAgent,
}) => {
  if (isAgentDetail) {
    // 3-column contextual mode: active notch centered over "Gerar Credencial" (index 0)
    const notchCenterPct = ((0 + 0.5) / 3) * 100;

    return (
      <nav
        aria-label="Ações do Agente"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40"
        style={{ filter: 'drop-shadow(0 -6px 18px rgba(15, 42, 86, 0.12))' }}
      >
        {/* 3-piece dynamic concave light glass background */}
        <div className="pointer-events-none absolute inset-0 flex items-stretch">
          <div
            style={{ width: `max(0px, calc(${notchCenterPct}% - 29.5px))` }}
            className="bg-white/[0.97] border-t border-emerald-500/35 transition-all duration-300"
          />
          <div className="w-[60px] shrink-0 flex flex-col">
            <svg width="60" height="28" viewBox="0 0 60 28" className="block w-[60px] h-[28px] shrink-0">
              <path
                d="M0 0 C12 0, 14 26, 30 26 C46 26, 48 0, 60 0 L60 28 L0 28 Z"
                fill="rgba(255,255,255,0.97)"
              />
              <path
                d="M0 0.5 C12 0.5, 14 26, 30 26 C46 26, 48 0.5, 60 0.5"
                fill="none"
                stroke="rgba(16,185,129,0.45)"
                strokeWidth="1.2"
              />
            </svg>
            <div className="flex-1 bg-white/[0.97]" />
          </div>
          <div className="flex-1 bg-white/[0.97] border-t border-emerald-500/35" />
        </div>

        <div className="relative z-10 grid grid-cols-3 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onGenerateCredential}
            className="flex flex-col items-center justify-end gap-0.5 text-emerald-700 cursor-pointer"
          >
            <span className="w-[44px] h-[44px] -translate-y-[16px] rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center">
              <BadgeCheck className="w-5 h-5" />
            </span>
            <span className="-mt-3 text-[11px] font-bold whitespace-nowrap">Gerar Credencial</span>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={onEditAgent}
            className={`flex flex-col items-center justify-end gap-1 pb-0.5 cursor-pointer ${
              canEdit ? 'text-[#0F2A56]' : 'text-slate-300 cursor-not-allowed'
            }`}
          >
            <Pencil className="w-5 h-5" />
            <span className="text-[11px] font-semibold whitespace-nowrap">Editar Dossier</span>
          </button>

          <button
            type="button"
            disabled={!canDelete}
            onClick={onDeleteAgent}
            className={`flex flex-col items-center justify-end gap-1 pb-0.5 cursor-pointer ${
              canDelete ? 'text-rose-600' : 'text-slate-300 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-5 h-5" />
            <span className="text-[11px] font-semibold whitespace-nowrap">Eliminar Dossier</span>
          </button>
        </div>
      </nav>
    );
  }

  const tabs: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'agents', label: 'Agentes', icon: Users },
    { id: 'print_cards', label: 'Cartões', icon: Printer },
    { id: 'reserve', label: 'Arquivo', icon: Archive, badge: archiveCount },
    { id: 'settings', label: 'Definições', icon: Settings },
  ];

  const mappedActive: AppView =
    activeView === 'dept_direcao_geral' ||
    activeView === 'dept_fiscalizacao' ||
    activeView === 'dept_fronteiras' ||
    activeView === 'agent_form' ||
    activeView === 'terminal' ||
    activeView === 'bio_scan'
      ? 'agents'
      : activeView === 'honor_archive'
      ? 'reserve'
      : activeView;

  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.id === mappedActive)
  );
  const notchCenterPct = ((activeIdx + 0.5) / tabs.length) * 100;

  return (
    <nav
      aria-label="Navegação Mobile"
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40"
      style={{ filter: 'drop-shadow(0 -6px 18px rgba(15, 42, 86, 0.10))' }}
    >
      {/* 3 dynamic light frosted pieces */}
      <div className="pointer-events-none absolute inset-0 flex items-stretch">
        <div
          style={{
            width: `max(0px, calc(${notchCenterPct}% - 29.5px))`,
            transition: 'width 300ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="bg-white/[0.96] border-t border-sky-500/35"
        />
        <div className="w-[60px] shrink-0 flex flex-col">
          <svg width="60" height="28" viewBox="0 0 60 28" className="block w-[60px] h-[28px] shrink-0">
            <path
              d="M0 0 C12 0, 14 26, 30 26 C46 26, 48 0, 60 0 L60 28 L0 28 Z"
              fill="rgba(255,255,255,0.96)"
            />
            <path
              d="M0 0.5 C12 0.5, 14 26, 30 26 C46 26, 48 0.5, 60 0.5"
              fill="none"
              stroke="rgba(14,165,233,0.45)"
              strokeWidth="1.2"
            />
          </svg>
          <div className="flex-1 bg-white/[0.96]" />
        </div>
        <div className="flex-1 bg-white/[0.96] border-t border-sky-500/35" />
      </div>

      <div className="relative z-10 grid grid-cols-5 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))]">
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = idx === activeIdx;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectView(tab.id)}
              className="relative flex flex-col items-center justify-end gap-0.5 cursor-pointer min-h-[46px]"
            >
              {isActive ? (
                <>
                  <span className="relative w-[44px] h-[44px] -translate-y-[16px] rounded-full bg-[#0F2A56] text-white shadow-lg shadow-[#0F2A56]/30 flex items-center justify-center transition-transform duration-300">
                    <Icon className="w-5 h-5" />
                    {tab.badge && tab.badge > 0 ? (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {tab.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="-mt-3 text-[10.5px] font-bold text-[#0F2A56] whitespace-nowrap">
                    {tab.label}
                  </span>
                </>
              ) : (
                <>
                  <span className="relative p-1 text-slate-500">
                    <Icon className="w-5 h-5" />
                    {tab.badge && tab.badge > 0 ? (
                      <span className="absolute -top-0.5 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                        {tab.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap">
                    {tab.label}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
