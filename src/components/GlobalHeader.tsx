import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, LogOut, Menu, Plus, Settings, User } from 'lucide-react';
import { Agent, AppView, UserAccount } from '../types/dga';
import { DGA_EMBLEM_URL, PORTRAIT_ASSETS } from '../data/seedAgents';
import { getCachedGooglePhotoUrl } from '../utils/googleDriveAuth';

interface GlobalHeaderProps {
  title: string;
  user: UserAccount;
  agents?: Agent[];
  sidebarExpanded: boolean;
  onToggleSidebar: () => void;
  onAddAgent: () => void;
  onNavigate: (view: AppView) => void;
  onSelectAgent?: (agent: Agent) => void;
  onLogout: () => void;
}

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

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  title,
  user,
  agents = [],
  sidebarExpanded,
  onToggleSidebar,
  onAddAgent,
  onNavigate,
  onSelectAgent,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !bellOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen, bellOpen]);

  const avatarSrc =
    user.avatarUrl ||
    getCachedGooglePhotoUrl() ||
    (user.role === 'SUPER_ADMIN'
      ? PORTRAIT_ASSETS.director
      : user.role === 'ADMIN'
      ? PORTRAIT_ASSETS.chief
      : PORTRAIT_ASSETS.officer);

  const initials = useMemo(() => {
    const cleaned = user.name.replace(/^(Dr\.|Dra\.|Insp\.|Ag\.|Maj\.|Cap\.)\s+/i, '').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'BF';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [user.name]);

  const notifications = useMemo(() => {
    let newest: Agent | undefined;
    let newestTs = -Infinity;
    let latestUpdated: Agent | undefined;
    let latestUpdatedTs = -Infinity;
    let secondUpdated: Agent | undefined;
    let secondUpdatedTs = -Infinity;
    let activeCount = 0;

    for (const a of agents) {
      if (a.status === 'ATIVO') activeCount++;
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
            id: `hdr-new-${newest.id}`,
            dotColor: 'bg-[#1A56DB]',
            title: `Novo Agente: ${newest.cardNumber} · ${newest.fullName}`,
            subtitle: `${formatRelativeTimePt(newest.createdAt)} · Emissão de ficha oficial`,
            agent: newest,
          }
        : null,
      resolvedUpdated
        ? {
            id: `hdr-upd-${resolvedUpdated.id}`,
            dotColor: 'bg-[#00995D]',
            title: `Ficha Atualizada: ${resolvedUpdated.cardNumber} · ${resolvedUpdated.rankTitle}`,
            subtitle: `${formatRelativeTimePt(resolvedUpdated.updatedAt)} · Atualização de cadastro`,
            agent: resolvedUpdated,
          }
        : null,
      {
        id: 'hdr-active-summary',
        dotColor: 'bg-[#D8111F]',
        title: 'Efetivo BAF em Serviço Ativo',
        subtitle: `${activeCount} agentes operacionais registados`,
        agent: undefined,
      },
    ].filter(Boolean) as {
      id: string;
      dotColor: string;
      title: string;
      subtitle: string;
      agent?: Agent;
    }[];
  }, [agents]);

  return (
    <header
      style={{
        transition: 'margin-left 300ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`no-print sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 ${
        sidebarExpanded ? 'lg:ml-64' : 'lg:ml-[76px]'
      }`}
    >
      {/* Left: Toggle sidebar + Current page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="w-10 h-10 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
          aria-label="Alternar barra lateral"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
          {title}
        </h1>
      </div>

      {/* Center: Clickable Emblem -> Dashboard */}
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        title="Ir para o Painel Central"
        aria-label="Ir para o Painel Central"
        className="hidden md:flex items-center justify-center shrink-0 p-1.5 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
      >
        <img
          src={DGA_EMBLEM_URL}
          alt="Brasão da República da Guiné-Bissau"
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-lg object-contain border border-slate-200/80 bg-white p-0.5"
        />
      </button>

      {/* Right: + (New Agent), User Avatar Menu, and Notifications Bell */}
      <div className="flex items-center gap-2.5 shrink-0">
        {user.permissions.canAddAgents && (
          <button
            type="button"
            onClick={onAddAgent}
            title="Novo Registo de Agente"
            aria-label="Novo Registo de Agente"
            className="w-10 h-10 rounded-xl bg-[#C81E2B] hover:bg-[#AE1723] text-white flex items-center justify-center shadow-xs transition cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}

        {/* User Profile Avatar Button & Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setBellOpen(false);
            }}
            title={user.name}
            aria-label="Menu do utilizador"
            className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#DFC99B] hover:border-[#0F2A56] bg-[#EEF4FC] text-[#0F2A56] flex items-center justify-center shadow-2xs transition cursor-pointer"
          >
            {avatarSrc && !avatarError ? (
              <img
                src={avatarSrc}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <span className="font-display text-xs font-extrabold">{initials}</span>
            )}
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-lg py-2 z-50">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-[#DFC99B] bg-[#EEF4FC] text-[#0F2A56] flex items-center justify-center shrink-0">
                  {avatarSrc && !avatarError ? (
                    <img
                      src={avatarSrc}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-display text-xs font-extrabold">{initials}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                  <p className="text-xs text-slate-500 truncate">{user.title}</p>
                  <p className="text-[11px] font-mono text-[#B8860B] font-semibold mt-0.5">
                    {user.role === 'SUPER_ADMIN'
                      ? 'Super Administrador'
                      : user.role === 'ADMIN'
                      ? 'Administrador'
                      : 'Operador'}
                  </p>
                </div>
              </div>
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  <span>Definições e Permissões</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('agents');
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  <span>Efetivo da BAF</span>
                </button>
              </div>
              <div className="pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Terminar Sessão</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notifications Bell Icon on the Far Right */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => {
              setBellOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            title="Notificações"
            aria-label="Notificações"
            className="relative w-10 h-10 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition cursor-pointer"
          >
            <Bell className="w-4.5 h-4.5" />
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#D8111F] ring-2 ring-white" />
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5 z-50 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-extrabold text-[#0B1D3B]">
                  Notificações e Atividade
                </span>
                <span className="text-[10.5px] font-bold text-[#1A56DB]">
                  {notifications.length} recentes
                </span>
              </div>
              <div className="space-y-2">
                {notifications.map((evt) => (
                  <div
                    key={evt.id}
                    onClick={() => {
                      if (evt.agent && onSelectAgent) {
                        setBellOpen(false);
                        onSelectAgent(evt.agent);
                      }
                    }}
                    className={`flex items-start gap-2 rounded-lg p-1.5 transition ${
                      evt.agent && onSelectAgent ? 'hover:bg-slate-50 cursor-pointer' : ''
                    }`}
                  >
                    <span className={`mt-1.5 w-2 h-2 rounded-full ${evt.dotColor} shrink-0`} />
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-bold text-[#0B1D3B] leading-snug">
                        {evt.title}
                      </p>
                      <p className="text-[10.5px] text-slate-500">{evt.subtitle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
