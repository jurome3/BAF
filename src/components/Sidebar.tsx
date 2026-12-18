import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  Printer,
  Archive,
  Award,
  Settings,
  ChevronDown,
  ChevronLeft,
  LogOut,
  Plus,
  User,
  X,
} from 'lucide-react';
import { AppView, UserAccount } from '../types/dga';
import { DGA_EMBLEM_URL, PORTRAIT_ASSETS } from '../data/seedAgents';
import { getCachedGooglePhotoUrl } from '../utils/googleDriveAuth';

interface SidebarProps {
  pinnedView: AppView;
  activeView: AppView;
  user: UserAccount;
  isExpanded: boolean;
  isMobileOpen: boolean;
  onExpandChange: (expanded: boolean) => void;
  onPreviewView: (view: AppView | null) => void;
  onSelectView: (view: AppView) => void;
  onAddAgent: () => void;
  onLogout: () => void;
  onCloseMobile: () => void;
}

interface NavEntry {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isSub?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  pinnedView,
  activeView,
  user,
  isExpanded,
  isMobileOpen,
  onExpandChange,
  onPreviewView,
  onSelectView,
  onAddAgent,
  onLogout,
  onCloseMobile,
}) => {
  const [deptsOpen, setDeptsOpen] = useState(
    activeView === 'dept_direcao_geral' ||
      activeView === 'dept_fiscalizacao' ||
      activeView === 'dept_fronteiras'
  );
  const [hoveredView, setHoveredView] = useState<AppView | null>(null);
  const [indicatorY, setIndicatorY] = useState<number>(0);
  const [indicatorHeight, setIndicatorHeight] = useState<number>(48);
  const [indicatorVisible, setIndicatorVisible] = useState<boolean>(false);
  const [drawerDragX, setDrawerDragX] = useState<number>(0);
  const [isDraggingDrawer, setIsDraggingDrawer] = useState<boolean>(false);

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const suppressClickRef = useRef<boolean>(false);
  const hoveredViewRef = useRef<AppView | null>(null);
  const hoverIntentTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    isMouse: boolean;
    startX: number;
    startY: number;
    startScrollTop: number;
    mode: 'undecided' | 'vertical' | 'horizontal';
    hasMoved: boolean;
    inNav: boolean;
  }>({
    active: false,
    isMouse: false,
    startX: 0,
    startY: 0,
    startScrollTop: 0,
    mode: 'undecided',
    hasMoved: false,
    inNav: false,
  });

  const showLabel = isExpanded || isMobileOpen;
  const effectiveView: AppView = hoveredView || activeView;

  // Map detail/form/terminal views back to nearest visible nav item
  const highlightedNavId: AppView =
    effectiveView === 'agent_detail' ||
    effectiveView === 'agent_form' ||
    effectiveView === 'terminal' ||
    effectiveView === 'bio_scan'
      ? 'agents'
      : effectiveView;

  const topItems: NavEntry[] = [
    { id: 'dashboard', label: 'Painel Central', icon: LayoutDashboard },
    { id: 'agents', label: 'Todos Agentes', icon: Users },
  ];

  const deptItems: NavEntry[] = [
    { id: 'dept_direcao_geral', label: 'Comando BAF', icon: Building2, isSub: true },
    { id: 'dept_fiscalizacao', label: 'Fiscalização', icon: Building2, isSub: true },
    { id: 'dept_fronteiras', label: 'Fronteiras', icon: Building2, isSub: true },
  ];

  const bottomItems: NavEntry[] = [
    { id: 'print_cards', label: 'Imprimir Cartão', icon: Printer },
    { id: 'reserve', label: 'Pasta Reserva', icon: Archive },
    { id: 'honor_archive', label: 'Arquivo Honra', icon: Award },
    { id: 'settings', label: 'Definições', icon: Settings },
  ];

  useEffect(() => {
    if (
      activeView === 'dept_direcao_geral' ||
      activeView === 'dept_fiscalizacao' ||
      activeView === 'dept_fronteiras'
    ) {
      setDeptsOpen(true);
    }
  }, [activeView]);

  useEffect(() => {
    hoveredViewRef.current = hoveredView;
  }, [hoveredView]);

  useEffect(() => {
    if (!isMobileOpen) {
      setDrawerDragX(0);
      setIsDraggingDrawer(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setHoveredView(null);
        onPreviewView(null);
      }
    }
  }, [isMobileOpen, onPreviewView]);

  const clearHoverIntent = () => {
    if (hoverIntentTimerRef.current) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverIntent();
  }, []);

  const setPreviewItem = (id: AppView | null) => {
    clearHoverIntent();
    if (hoveredViewRef.current === id) return;
    hoveredViewRef.current = id;
    setHoveredView(id);
    onPreviewView(id);
  };

  const closeMobileDrawer = () => {
    setPreviewItem(null);
    onCloseMobile();
  };

  const findNavIdAtClientY = (clientY: number): AppView | null => {
    const container = navContainerRef.current;
    if (!container) return null;
    const containerRect = container.getBoundingClientRect();
    if (clientY < containerRect.top - 12 || clientY > containerRect.bottom + 12) {
      return null;
    }

    let bestId: AppView | null = null;
    let bestDistance = Infinity;

    for (const [id, el] of Object.entries(itemRefs.current)) {
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height === 0) continue;
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return id as AppView;
      }
      const center = rect.top + rect.height / 2;
      const dist = Math.abs(clientY - center);
      if (dist <= rect.height / 2 + 8 && dist < bestDistance) {
        bestDistance = dist;
        bestId = id as AppView;
      }
    }

    return bestId;
  };

  const measureIndicator = () => {
    const container = navContainerRef.current;
    const target = itemRefs.current[highlightedNavId];
    if (!container || !target) {
      setIndicatorVisible(false);
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    setIndicatorY(targetRect.top - containerRect.top + container.scrollTop);
    setIndicatorHeight(targetRect.height);
    setIndicatorVisible(true);
  };

  useLayoutEffect(() => {
    measureIndicator();
  }, [highlightedNavId, deptsOpen, isExpanded, isMobileOpen]);

  useEffect(() => {
    const onResize = () => measureIndicator();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [highlightedNavId, deptsOpen]);

  // Unified Mouse + Touch/Pen handler for finger/mouse scrubbing, scroll, and horizontal swipe-to-close
  useEffect(() => {
    const handlePointerMove = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state.active) return;

      const dx = ev.clientX - state.startX;
      const dy = ev.clientY - state.startY;

      if (state.mode === 'undecided') {
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          state.hasMoved = true;
          if (isMobileOpen && dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            state.mode = 'horizontal';
            setIsDraggingDrawer(true);
          } else if (state.inNav) {
            state.mode = 'vertical';
          }
        }
      }

      if (state.mode === 'horizontal' && isMobileOpen) {
        setDrawerDragX(Math.min(0, dx));
      } else if (state.mode === 'vertical') {
        const navEl = navContainerRef.current;
        if (!state.isMouse) {
          const hitId = findNavIdAtClientY(ev.clientY);
          if (hitId) {
            setPreviewItem(hitId);
          }
          // Auto-scroll gently if nav overflows on very short screens
          if (navEl && navEl.scrollHeight > navEl.clientHeight + 4) {
            const rect = navEl.getBoundingClientRect();
            if (ev.clientY < rect.top + 32) {
              navEl.scrollTop -= 8;
            } else if (ev.clientY > rect.bottom - 32) {
              navEl.scrollTop += 8;
            }
          }
        } else if (navEl) {
          navEl.scrollTop = state.startScrollTop - dy;
        }
      }
    };

    const handlePointerEnd = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state.active) return;

      const dx = ev.clientX - state.startX;
      if (state.hasMoved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 70);
      }

      if (state.mode === 'horizontal' && isMobileOpen) {
        if (dx < -55) {
          setPreviewItem(null);
          onCloseMobile();
        }
        setDrawerDragX(0);
        setIsDraggingDrawer(false);
      }

      state.active = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [isMobileOpen, onCloseMobile]);

  const handleAsidePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // On touch/pen tablets or touch laptops >= 1024px, touching the collapsed rail expands it
    if (e.pointerType !== 'mouse' && window.innerWidth >= 1024 && !isExpanded) {
      onExpandChange(true);
    }

    const navEl = navContainerRef.current;
    const inNav = !!(navEl && navEl.contains(e.target as Node));
    if (!inNav && !isMobileOpen) return;

    dragRef.current = {
      active: true,
      isMouse: e.pointerType === 'mouse',
      startX: e.clientX,
      startY: e.clientY,
      startScrollTop: navEl?.scrollTop ?? 0,
      mode: 'undecided',
      hasMoved: false,
      inNav,
    };
  };

  // Hover-to-preview with subtle 85ms dwell so gliding across rail items avoids rapid view thrashing
  const handlePointerEnterItem = (id: AppView, pointerType: string) => {
    if (pointerType !== 'mouse') return;
    clearHoverIntent();
    hoverIntentTimerRef.current = window.setTimeout(() => {
      hoverIntentTimerRef.current = null;
      if (hoveredViewRef.current !== id) {
        hoveredViewRef.current = id;
        setHoveredView(id);
        onPreviewView(id);
      }
    }, 85);
  };

  const handleSidebarLeave = () => {
    setPreviewItem(null);
    if (window.innerWidth >= 1024) {
      onExpandChange(false);
    }
  };

  const avatarSrc =
    user.avatarUrl ||
    getCachedGooglePhotoUrl() ||
    (user.role === 'SUPER_ADMIN'
      ? PORTRAIT_ASSETS.director
      : user.role === 'ADMIN'
      ? PORTRAIT_ASSETS.chief
      : PORTRAIT_ASSETS.officer);

  const renderNavButton = (item: NavEntry) => {
    const Icon = item.icon;
    const isActive = highlightedNavId === item.id;

    return (
      <button
        key={item.id}
        ref={(el) => {
          itemRefs.current[item.id] = el;
        }}
        data-nav-id={item.id}
        type="button"
        onPointerEnter={(e) => handlePointerEnterItem(item.id, e.pointerType)}
        onClick={() => {
          if (suppressClickRef.current) return;
          setPreviewItem(null);
          onSelectView(item.id);
          if (isMobileOpen) onCloseMobile();
        }}
        className={`relative z-10 w-full flex items-center gap-3.5 text-left transition-colors duration-200 cursor-pointer select-none ${
          item.isSub ? 'h-[40px] pl-11 pr-4' : 'h-[46px] pl-5 pr-4'
        } ${
          isActive
            ? 'text-[#111A22] font-bold'
            : 'text-slate-200 hover:text-white font-medium'
        }`}
      >
        <Icon
          className={`shrink-0 transition-transform duration-200 ${
            item.isSub ? 'w-[16px] h-[16px]' : 'w-[19px] h-[19px]'
          } ${isActive ? 'text-[#111A22] scale-105' : 'text-slate-300'}`}
        />
        <span
          className={`text-[13.5px] whitespace-nowrap truncate transition-opacity duration-200 ${
            showLabel ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {item.label}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={closeMobileDrawer}
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      <aside
        onPointerDown={handleAsidePointerDown}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse' && window.innerWidth >= 1024) {
            onExpandChange(true);
          }
        }}
        onMouseLeave={handleSidebarLeave}
        style={{
          transform: isMobileOpen && drawerDragX < 0 ? `translateX(${drawerDragX}px)` : undefined,
          transition: isDraggingDrawer
            ? 'none'
            : 'width 300ms cubic-bezier(0.22, 1, 0.36, 1), transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`no-print fixed top-0 left-0 bottom-0 z-50 bg-[#111A22] text-white flex flex-col select-none overflow-x-hidden ${
          isMobileOpen
            ? 'translate-x-0 w-64 shadow-2xl'
            : '-translate-x-full lg:translate-x-0'
        } ${isExpanded ? 'lg:w-64' : 'lg:w-[76px]'}`}
      >
        {/* Top Centered Brand Area */}
        <div className="relative shrink-0 pt-4 pb-3 px-4 flex flex-col items-center justify-center">
          {showLabel && (
            <button
              type="button"
              onClick={() => {
                if (isMobileOpen) closeMobileDrawer();
                else onExpandChange(false);
              }}
              aria-label={isMobileOpen ? 'Fechar menu' : 'Recolher menu'}
              className="absolute top-3.5 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              {isMobileOpen ? <X className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (suppressClickRef.current) return;
              setPreviewItem(null);
              onSelectView('dashboard');
              if (isMobileOpen) onCloseMobile();
            }}
            className="flex flex-col items-center text-center cursor-pointer"
          >
            <div
              className={`rounded-2xl bg-white/95 p-1 shadow-sm flex items-center justify-center overflow-hidden transition-all duration-200 ${
                showLabel ? 'w-11 h-11' : 'w-10 h-10'
              }`}
            >
              <img
                src={DGA_EMBLEM_URL}
                alt="Brasão da República da Guiné-Bissau"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>

            {showLabel && (
              <div className="mt-2">
                <p className="font-display text-[17px] font-extrabold tracking-tight text-white leading-tight whitespace-nowrap">
                  Brigada Fiscal
                </p>
                <p className="text-[11px] font-medium text-[#D4AF37] whitespace-nowrap mt-0.5">
                  BAF · Guiné-Bissau
                </p>
              </div>
            )}
          </button>
        </div>

        {/* Scrollable & Touch/Mouse-Draggable Navigation */}
        <div
          ref={navContainerRef}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.stopPropagation();
              e.preventDefault();
            }
          }}
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden touch-none cursor-grab active:cursor-grabbing no-scrollbar py-2 pl-2.5 pr-0"
        >
          {/* Single Curved Sliding Active Cutout anchored right-0 */}
          {indicatorVisible && (
            <div
              aria-hidden="true"
              style={{
                transform: `translateY(${indicatorY}px)`,
                height: `${indicatorHeight}px`,
                transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms ease',
              }}
              className="pointer-events-none absolute top-0 left-2.5 right-0 rounded-l-[24px] bg-[#F8F4EA] z-0"
            >
              {/* Top-right inverted concave curve (18x18px) */}
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                className="absolute -top-[18px] right-0 block"
              >
                <path d="M18 0 L18 18 L0 18 A18 18 0 0 0 18 0 Z" fill="#F8F4EA" />
              </svg>

              {/* Bottom-right inverted concave curve (18x18px) */}
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                className="absolute -bottom-[18px] right-0 block"
              >
                <path d="M0 0 L18 0 L18 18 A18 18 0 0 0 0 0 Z" fill="#F8F4EA" />
              </svg>
            </div>
          )}

          <div className="space-y-1 pb-2">
            {topItems.map(renderNavButton)}

            {/* Expandable Departamentos Group */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => {
                  if (suppressClickRef.current) return;
                  setDeptsOpen((prev) => !prev);
                }}
                className="relative z-10 w-full flex items-center justify-between h-[46px] pl-5 pr-4 text-slate-200 hover:text-white font-medium transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <Building2 className="w-[19px] h-[19px] shrink-0 text-slate-300" />
                  <span
                    className={`text-[13.5px] whitespace-nowrap transition-opacity duration-200 ${
                      showLabel ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    Departamentos
                  </span>
                </span>
                {showLabel && (
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      deptsOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {deptsOpen && showLabel && (
                <div className="space-y-0.5 mt-0.5">{deptItems.map(renderNavButton)}</div>
              )}
            </div>

            {bottomItems.map(renderNavButton)}
          </div>
        </div>

        {/* Bottom Profile & Primary Action Footer */}
        <div className="shrink-0 border-t border-white/10 p-3 space-y-2.5 bg-[#0E161D]">
          {showLabel && hoveredView && hoveredView !== pinnedView && (
            <p className="text-[11px] text-slate-400 text-center whitespace-nowrap">
              {isMobileOpen ? 'Toque para fixar esta vista' : 'Clique para fixar esta vista'}
            </p>
          )}

          {showLabel ? (
            <div className="flex items-center justify-between gap-2.5 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full border border-white/25 bg-white/5 overflow-hidden flex items-center justify-center text-slate-200 shrink-0">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Terminar Sessão"
                aria-label="Terminar Sessão"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onLogout}
                title="Terminar Sessão"
                aria-label="Terminar Sessão"
                className="w-10 h-10 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-slate-200 flex items-center justify-center transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          {user.permissions.canAddAgents && (
            <button
              type="button"
              onClick={() => {
                onAddAgent();
                if (isMobileOpen) onCloseMobile();
              }}
              title="Novo Agente"
              className={`bg-[#00A870] hover:bg-[#009462] text-white font-bold shadow-sm transition cursor-pointer flex items-center justify-center gap-2 ${
                showLabel
                  ? 'w-full py-2.5 px-4 rounded-xl text-xs'
                  : 'w-10 h-10 mx-auto rounded-xl'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {showLabel && <span className="whitespace-nowrap">Novo Agente</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
