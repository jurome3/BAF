import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Agent, AppView, SyncQueueItem, UserAccount, UserRole } from './types/dga';
import { SEED_AGENTS } from './data/seedAgents';
import {
  clearSyncQueue,
  enqueueSyncAction,
  flushSyncQueue,
  hydrateAgentsFromIDB,
  loadAgentsInstant,
  loadSessionUser,
  loadSyncQueue,
  loadUsersInstant,
  saveAgents,
  saveSessionUser,
  saveUsers,
} from './utils/offlineStore';
import {
  checkSupabaseConfigured,
  createCloudUser,
  deleteCloudAgent,
  fetchCloudAgents,
  fetchCloudUsers,
  fetchPublicVerificationAgent,
  importCloudAgents,
  saveCloudAgent,
  updateCloudUserPermissions,
} from './utils/supabaseApi';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { Sidebar } from './components/Sidebar';
import { GlobalHeader } from './components/GlobalHeader';
import { MobileFooterNav } from './components/MobileFooterNav';
import { PWAInstallBanner } from './components/PWAInstallBanner';

const LoginScreen = lazyWithRetry(() =>
  import('./components/LoginScreen').then((m) => ({ default: m.LoginScreen }))
);
const DashboardView = lazyWithRetry(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);

const AgentListView = lazyWithRetry(() =>
  import('./components/AgentListView').then((m) => ({ default: m.AgentListView }))
);
const AgentDetailView = lazyWithRetry(() =>
  import('./components/AgentDetailView').then((m) => ({ default: m.AgentDetailView }))
);
const AgentFormView = lazyWithRetry(() =>
  import('./components/AgentFormView').then((m) => ({ default: m.AgentFormView }))
);
const DigitalIDCardModal = lazyWithRetry(() => import('./components/DigitalIDCardModal'));
const PrintCardsView = lazyWithRetry(() => import('./components/PrintCardsView'));
const CustomsTerminalView = lazyWithRetry(() => import('./components/CustomsTerminalView'));
const BioScannerView = lazyWithRetry(() => import('./components/BioScannerView'));
const SettingsView = lazyWithRetry(() => import('./components/SettingsView'));
const PublicVerificationView = lazyWithRetry(() => import('./components/PublicVerificationView'));
const PrintView = lazyWithRetry(() => import('./components/PrintView'));

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Painel Central',
  agents: 'Todos Agentes',
  dept_direcao_geral: 'Comando BAF',
  dept_fiscalizacao: 'Fiscalização BAF',
  dept_fronteiras: 'Controlo de Fronteiras',
  print_cards: 'Imprimir Cartões',
  reserve: 'Pasta de Reserva',
  honor_archive: 'Arquivo de Honra',
  terminal: 'Pesquisa BAF',
  bio_scan: 'Bio-Scan · Leitor QR',
  settings: 'Definições',
  agent_detail: 'Dossier do Agente',
  agent_form: 'Registo de Agente',
};

const ViewLoader: React.FC = () => (
  <div className="max-w-5xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
    <div className="w-7 h-7 rounded-full border-2 border-[#0F2A56] border-t-transparent animate-spin" />
    <span className="text-xs font-medium">A carregar módulo...</span>
  </div>
);

export default function App() {
  // 0ms synchronous offline-first hydration
  const [agents, setAgents] = useState<Agent[]>(() => loadAgentsInstant());
  const [users, setUsers] = useState<UserAccount[]>(() => loadUsersInstant());
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => loadSessionUser());
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(() => loadSyncQueue());
  const initialCloudSeededRef = useRef(false);
  const explicitOfflineRef = useRef(false);

  // Public verification query (?verify=ID) — immediately hide query link from URL bar
  const [publicVerifyId, setPublicVerifyId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('verify');
    if (id) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    return id;
  });
  const [cloudVerifyAgent, setCloudVerifyAgent] = useState<Agent | null>(null);
  const [routeLocation, setRouteLocation] = useState<{ pathname: string; search: string }>(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }));

  useEffect(() => {
    const handlePopState = () => {
      setRouteLocation({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPrintRoute = (routePath: string) => {
    window.history.pushState({}, '', routePath);
    setRouteLocation({
      pathname: window.location.pathname,
      search: window.location.search,
    });
  };

  // Navigation state with Hover-to-Open & Click-to-Pin
  const [pinnedView, setPinnedView] = useState<AppView>('dashboard');
  const [previewView, setPreviewView] = useState<AppView | null>(null);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Selected entities & modals
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [credentialAgent, setCredentialAgent] = useState<Agent | null>(null);
  const [terminalQuery, setTerminalQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeView: AppView =
    pinnedView === 'agent_form' || pinnedView === 'agent_detail'
      ? pinnedView
      : previewView || pinnedView;

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Detect Supabase server availability + reconcile IndexedDB full data after instant boot
  useEffect(() => {
    void checkSupabaseConfigured().then((configured) => {
      setSupabaseConfigured(configured);
      if (configured && !explicitOfflineRef.current) {
        setAuthToken((currentToken) => {
          if (!currentToken) {
            setCurrentUser(null);
            saveSessionUser(null);
          }
          return currentToken;
        });
      }
    });

    void hydrateAgentsFromIDB().then((fromIdb) => {
      if (fromIdb && fromIdb.length > 0) {
        setAgents(fromIdb);
      }
    });
  }, []);

  // Warm lightweight WebP card layers only after login during browser idle time
  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      [
        '/assets/card-bg-waves.webp',
        '/assets/card-bg-rosette.webp',
        '/assets/brigada-seal-base.webp',
        '/assets/gb-coat-of-arms.webp',
        '/assets/commander-stamp.webp',
      ].forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(warm, { timeout: 2000 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(warm, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentUser]);

  // Load public QR verification from Supabase if not present locally
  useEffect(() => {
    if (!publicVerifyId) {
      setCloudVerifyAgent(null);
      return;
    }
    const localMatch = agents.find(
      (a) =>
        a.id === publicVerifyId ||
        a.cardNumber.toLowerCase() === publicVerifyId.toLowerCase()
    );
    if (!localMatch) {
      void fetchPublicVerificationAgent(publicVerifyId).then((found) => {
        if (found) setCloudVerifyAgent(found);
      });
    }
  }, [publicVerifyId, agents]);

  const syncWithCloud = async (token: string, user: UserAccount) => {
    try {
      let cloudAgents = await fetchCloudAgents(token);
      if (cloudAgents.length === 0 && user.permissions.canAddAgents && !initialCloudSeededRef.current) {
        initialCloudSeededRef.current = true;
        const seedSource = agents.length > 0 ? agents : SEED_AGENTS;
        cloudAgents = await importCloudAgents(token, seedSource);
      }
      if (cloudAgents.length > 0) {
        setAgents(cloudAgents);
        saveAgents(cloudAgents);
      }

      const cloudUsers = await fetchCloudUsers(token);
      if (cloudUsers.length > 0) {
        setUsers(cloudUsers);
        saveUsers(cloudUsers);
      }
    } catch {
      // Keep local offline cache if Supabase tables are not initialized yet
    }
  };

  // Auto-flush offline sync queue when connection returns
  useEffect(() => {
    const handleOnline = async () => {
      const pending = loadSyncQueue().filter((i) => !i.synced);
      if (pending.length === 0) return;

      if (authToken) {
        for (const item of pending) {
          try {
            if ((item.action === 'CREATE_AGENT' || item.action === 'UPDATE_AGENT') && item.payload) {
              await saveCloudAgent(authToken, item.payload as Agent);
            } else if (item.action === 'DELETE_AGENT') {
              await deleteCloudAgent(authToken, item.entityId);
            }
          } catch {
            // continue flushing remaining items
          }
        }
      }
      setSyncQueue(flushSyncQueue());
      showToast('Ligação restabelecida — alterações sincronizadas.');
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authToken]);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const { activeAgentsList, reserveAgentsList, honorAgentsList } = useMemo(() => {
    const active: Agent[] = [];
    const reserve: Agent[] = [];
    const honor: Agent[] = [];
    for (const a of agents) {
      if (a.status === 'ATIVO') active.push(a);
      else if (a.status === 'RESERVA') reserve.push(a);
      else if (a.status === 'FALECIDO') honor.push(a);
    }
    return { activeAgentsList: active, reserveAgentsList: reserve, honorAgentsList: honor };
  }, [agents]);

  // CRUD handlers (Optimistic UI + Supabase Cloud Sync + Offline Queue)
  const handleSaveAgent = (saved: Agent) => {
    const previousAgent = agents.find((a) => a.id === saved.id);
    const exists = Boolean(previousAgent);
    const updated = exists
      ? agents.map((a) => (a.id === saved.id ? saved : a))
      : [saved, ...agents];

    setAgents(updated);
    saveAgents(updated);

    setEditingAgent(null);
    if (previousAgent && previousAgent.status !== 'RESERVA' && saved.status === 'RESERVA') {
      setSelectedAgentId(null);
      setPinnedView('reserve');
      showToast('Agente enviado para a Pasta de Reserva.');
    } else if (
      previousAgent &&
      previousAgent.status !== 'FALECIDO' &&
      saved.status === 'FALECIDO'
    ) {
      setSelectedAgentId(null);
      setPinnedView('honor_archive');
      showToast('Agente enviado para a Pasta de Honra.');
    } else if (previousAgent && previousAgent.status !== 'ATIVO' && saved.status === 'ATIVO') {
      setSelectedAgentId(saved.id);
      setPinnedView('agent_detail');
      showToast('Agente reativado no serviço ativo.');
    } else {
      setSelectedAgentId(saved.id);
      setPinnedView('agent_detail');
      showToast(exists ? 'Dossier do agente atualizado.' : 'Novo agente registado com sucesso.');
    }

    if (authToken) {
      void saveCloudAgent(authToken, saved)
        .then((cloudSaved) => {
          setAgents((prev) => {
            const next = prev.map((a) => (a.id === cloudSaved.id ? cloudSaved : a));
            saveAgents(next);
            return next;
          });
        })
        .catch(() => {
          setSyncQueue(enqueueSyncAction(exists ? 'UPDATE_AGENT' : 'CREATE_AGENT', saved.id, saved));
        });
    } else {
      setSyncQueue(enqueueSyncAction(exists ? 'UPDATE_AGENT' : 'CREATE_AGENT', saved.id, saved));
    }
  };

  const handleDeleteAgent = (agent: Agent) => {
    const updated = agents.filter((a) => a.id !== agent.id);
    setAgents(updated);
    saveAgents(updated);

    setSelectedAgentId(null);
    setPinnedView('agents');
    showToast(`Registo ${agent.cardNumber} eliminado.`);

    if (authToken) {
      void deleteCloudAgent(authToken, agent.id).catch(() => {
        setSyncQueue(enqueueSyncAction('DELETE_AGENT', agent.id));
      });
    } else {
      setSyncQueue(enqueueSyncAction('DELETE_AGENT', agent.id));
    }
  };

  const handleUpdateUsers = (nextUsers: UserAccount[]) => {
    setUsers(nextUsers);
    saveUsers(nextUsers);
    if (currentUser) {
      const updatedMe = nextUsers.find((u) => u.id === currentUser.id);
      if (updatedMe) {
        setCurrentUser(updatedMe);
        saveSessionUser(updatedMe);
      }
    }
    setSyncQueue(enqueueSyncAction('UPDATE_USER', 'rbac_users'));
  };

  const handleAddCloudUser = async (payload: {
    name: string;
    email: string;
    role: UserRole;
    password?: string;
  }): Promise<boolean> => {
    if (!authToken) return false;
    try {
      const created = await createCloudUser(authToken, payload);
      const next = [...users.filter((u) => u.email !== created.email), created];
      setUsers(next);
      saveUsers(next);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar utilizador.');
      return false;
    }
  };

  const handleToggleCloudPermission = async (
    userId: string,
    permissions: UserAccount['permissions']
  ): Promise<void> => {
    if (!authToken) return;
    try {
      await updateCloudUserPermissions(authToken, userId, permissions);
    } catch {
      showToast('Erro ao sincronizar permissões no Supabase.');
    }
  };

  const handleImportAgents = (imported: Agent[]) => {
    setAgents(imported);
    saveAgents(imported);
    if (authToken) {
      void importCloudAgents(authToken, imported).catch(() => {
        showToast('Erro ao importar registos para o Supabase.');
      });
    }
  };

  const handleLogin = (user: UserAccount) => {
    explicitOfflineRef.current = true;
    setAuthToken(null);
    setCurrentUser(user);
    saveSessionUser(user);
    setPinnedView('dashboard');
  };

  const handleSupabaseLogin = (user: UserAccount, token: string) => {
    explicitOfflineRef.current = false;
    setAuthToken(token);
    setCurrentUser(user);
    saveSessionUser(user);
    setPinnedView('dashboard');
    void syncWithCloud(token, user);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    saveSessionUser(null);
    setPinnedView('dashboard');
  };

  const handleOpenAgentDetail = (agent: Agent) => {
    setSelectedAgentId(agent.id);
    setPreviewView(null);
    setPinnedView('agent_detail');
  };

  const handleStartNewAgent = () => {
    setEditingAgent(null);
    setPreviewView(null);
    setPinnedView('agent_form');
  };

  const handleStartEditAgent = (agent: Agent) => {
    setEditingAgent(agent);
    setPreviewView(null);
    setPinnedView('agent_form');
  };

  const handleInspectTerminal = (agent: Agent) => {
    setTerminalQuery(agent.cardNumber);
    setPreviewView(null);
    setPinnedView('terminal');
  };

  // Isolated High-Precision CR-80 Print Route (/print/:id or /print/bulk?ids=...&side=...)
  if (routeLocation.pathname.startsWith('/print/')) {
    return (
      <Suspense fallback={<ViewLoader />}>
        <PrintView
          agents={agents}
          pathname={routeLocation.pathname}
          search={routeLocation.search}
          onExit={() => {
            window.history.pushState({}, '', '/');
            setRouteLocation({ pathname: '/', search: '' });
          }}
        />
      </Suspense>
    );
  }

  // Public QR Verification Screen (?verify=ID)
  if (publicVerifyId) {
    const matched =
      agents.find(
        (a) =>
          a.id === publicVerifyId ||
          a.cardNumber.toLowerCase() === publicVerifyId.toLowerCase()
      ) ||
      cloudVerifyAgent ||
      null;
    return (
      <Suspense fallback={<ViewLoader />}>
        <PublicVerificationView
          agent={matched}
          queriedId={publicVerifyId}
          onExit={() => {
            setPublicVerifyId(null);
            setCloudVerifyAgent(null);
            if (window.location.search.includes('verify=')) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
      </Suspense>
    );
  }

  // Authentication Gate
  if (!currentUser) {
    return (
      <Suspense fallback={<ViewLoader />}>
        <LoginScreen
          users={users}
          supabaseConfigured={supabaseConfigured}
          onLoginSuccess={handleLogin}
          onSupabaseLoginSuccess={handleSupabaseLogin}
        />
      </Suspense>
    );
  }

  // Full-Page Agent Form hides global header & mobile footer nav
  if (activeView === 'agent_form') {
    return (
      <>
        <Suspense fallback={<ViewLoader />}>
          <AgentFormView
            existingAgent={editingAgent}
            allAgents={agents}
            onCancel={() => {
              if (editingAgent) {
                setSelectedAgentId(editingAgent.id);
                setPinnedView('agent_detail');
              } else {
                setPinnedView('agents');
              }
            }}
            onSave={handleSaveAgent}
          />
        </Suspense>
        <PWAInstallBanner />
      </>
    );
  }

  const archiveBadgeCount = reserveAgentsList.length + honorAgentsList.length;

  return (
    <div className="min-h-screen baf-canvas-bg text-slate-900 print:min-h-0 print:bg-white print:bg-none">
      {/* Curved Sliding Sidebar */}
      <Sidebar
        pinnedView={pinnedView}
        activeView={activeView}
        user={currentUser}
        isExpanded={sidebarExpanded}
        isMobileOpen={mobileMenuOpen}
        onExpandChange={setSidebarExpanded}
        onPreviewView={setPreviewView}
        onSelectView={(view) => {
          setPreviewView(null);
          setPinnedView(view);
        }}
        onAddAgent={handleStartNewAgent}
        onLogout={handleLogout}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Global Top Header (hidden on Agent Detail View) */}
      {activeView !== 'agent_detail' && (
        <GlobalHeader
          title={VIEW_TITLES[activeView]}
          user={currentUser}
          agents={agents}
          sidebarExpanded={sidebarExpanded}
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setMobileMenuOpen((prev) => !prev);
            } else {
              setSidebarExpanded((prev) => !prev);
            }
          }}
          onAddAgent={handleStartNewAgent}
          onNavigate={(view) => {
            setPreviewView(null);
            setPinnedView(view);
          }}
          onSelectAgent={handleOpenAgentDetail}
          onLogout={handleLogout}
        />
      )}

      {/* Main Content Area synced with Sidebar margin-left */}
      <main
        style={{
          transition: 'margin-left 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`${
          activeView === 'dashboard' ||
          activeView === 'agent_detail' ||
          activeView === 'agents' ||
          activeView === 'dept_direcao_geral' ||
          activeView === 'dept_fiscalizacao' ||
          activeView === 'dept_fronteiras' ||
          activeView === 'reserve' ||
          activeView === 'honor_archive'
            ? 'p-0'
            : 'px-4 sm:px-6 lg:px-8 py-6'
        } ${
          activeView === 'agent_detail' && selectedAgent
            ? 'pb-24'
            : activeView === 'dashboard'
            ? 'pb-24 lg:pb-8'
            : 'pb-28 lg:pb-10'
        } ${sidebarExpanded ? 'lg:ml-64' : 'lg:ml-[76px]'} print:ml-0 print:p-0 print:pb-0`}
      >
        {activeView === 'dashboard' && (
          <Suspense fallback={<ViewLoader />}>
            <DashboardView
              agents={agents}
              canAddAgents={currentUser.permissions.canAddAgents}
              onNavigate={(view) => {
                setPreviewView(null);
                setPinnedView(view);
              }}
              onSelectAgent={handleOpenAgentDetail}
              onAddAgent={handleStartNewAgent}
              onToggleSidebar={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen((prev) => !prev);
                } else {
                  setSidebarExpanded((prev) => !prev);
                }
              }}
            />
          </Suspense>
        )}

        {activeView === 'agents' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={activeAgentsList}
              title="Todos Agentes"
              subtitle="Efetivo em Serviço Ativo"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'dept_direcao_geral' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={activeAgentsList}
              title="Comando BAF"
              subtitle="Comando Geral e Serviços Centrais"
              fixedDepartment="DIRECAO_GERAL"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'dept_fiscalizacao' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={activeAgentsList}
              title="Fiscalização BAF"
              subtitle="Brigada Fiscal e Inspeção"
              fixedDepartment="FISCALIZACAO"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'dept_fronteiras' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={activeAgentsList}
              title="Controlo de Fronteiras"
              subtitle="Portos, Aeroporto e Postos Fronteiriços"
              fixedDepartment="FRONTEIRAS"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'reserve' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={reserveAgentsList}
              title="Pasta de Reserva"
              subtitle="Agentes em Quadro de Reserva"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'honor_archive' && (
          <Suspense fallback={<ViewLoader />}>
            <AgentListView
              agents={honorAgentsList}
              title="Arquivo de Honra"
              subtitle="Homenagem Em Memória"
              permissions={currentUser.permissions}
              onSelectAgent={handleOpenAgentDetail}
              onEditAgent={handleStartEditAgent}
              onOpenCredential={setCredentialAgent}
              onInspectTerminal={handleInspectTerminal}
              onAddAgent={handleStartNewAgent}
            />
          </Suspense>
        )}

        {activeView === 'agent_detail' && selectedAgent && (
          <Suspense fallback={<ViewLoader />}>
            <AgentDetailView
              agent={selectedAgent}
              currentUser={currentUser}
              permissions={currentUser.permissions}
              sidebarExpanded={sidebarExpanded}
              onBack={() => setPinnedView('agents')}
              onOpenCredential={setCredentialAgent}
              onEdit={handleStartEditAgent}
              onDelete={handleDeleteAgent}
              onInspectTerminal={handleInspectTerminal}
              onLogout={handleLogout}
            />
          </Suspense>
        )}

        {activeView === 'print_cards' && (
          <Suspense fallback={<ViewLoader />}>
            <PrintCardsView
              agents={agents}
              onOpenCredential={setCredentialAgent}
              onOpenPrintRoute={navigateToPrintRoute}
            />
          </Suspense>
        )}

        {activeView === 'terminal' && (
          <Suspense fallback={<ViewLoader />}>
            <CustomsTerminalView
              agents={agents}
              initialQuery={terminalQuery}
              onSelectAgent={handleOpenAgentDetail}
              onOpenCredential={setCredentialAgent}
            />
          </Suspense>
        )}

        {activeView === 'bio_scan' && (
          <Suspense fallback={<ViewLoader />}>
            <BioScannerView
              agents={agents}
              onSelectAgent={handleOpenAgentDetail}
              onOpenCredential={setCredentialAgent}
            />
          </Suspense>
        )}

        {activeView === 'settings' && (
          <Suspense fallback={<ViewLoader />}>
            <SettingsView
              currentUser={currentUser}
              users={users}
              agents={agents}
              syncQueue={syncQueue}
              onUpdateUsers={handleUpdateUsers}
              onAddCloudUser={authToken ? handleAddCloudUser : undefined}
              onToggleCloudPermission={authToken ? handleToggleCloudPermission : undefined}
              onImportAgents={handleImportAgents}
              onFlushSync={() => {
                if (authToken && currentUser) {
                  void syncWithCloud(authToken, currentUser);
                }
                setSyncQueue(flushSyncQueue());
                showToast(
                  authToken
                    ? 'Sincronizado com o Supabase e fila local.'
                    : 'Fila local sincronizada.'
                );
              }}
              onClearSync={() => {
                setSyncQueue(clearSyncQueue());
                showToast('Histórico da fila limpo.');
              }}
            />
          </Suspense>
        )}
      </main>

      {/* Mobile Dynamic Sliding Concave Notch Bottom Nav (hidden on Agent Detail which uses unified fixed action footer) */}
      {!(activeView === 'agent_detail' && selectedAgent) && (
        <MobileFooterNav
          activeView={activeView}
          onSelectView={(view) => {
            setPreviewView(null);
            setPinnedView(view);
          }}
          archiveCount={archiveBadgeCount}
        />
      )}

      {/* 3D Digital ID Card Modal */}
      {credentialAgent && (
        <Suspense fallback={null}>
          <DigitalIDCardModal
            agent={credentialAgent}
            onClose={() => setCredentialAgent(null)}
            onOpenPublicVerify={(id) => {
              setCredentialAgent(null);
              setPublicVerifyId(id);
            }}
          />
        </Suspense>
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div className="no-print fixed top-20 right-4 z-50 bg-[#0F2A56] text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold">
          {toast}
        </div>
      )}

      <PWAInstallBanner />
    </div>
  );
}
