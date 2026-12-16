import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Agent, AppView, SyncQueueItem, UserAccount } from './types/dga';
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
import { lazyWithRetry } from './utils/lazyWithRetry';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { GlobalHeader } from './components/GlobalHeader';
import { MobileFooterNav } from './components/MobileFooterNav';
import { DashboardView } from './components/DashboardView';
import { AgentListView } from './components/AgentListView';
import { AgentDetailView } from './components/AgentDetailView';
import { AgentFormView } from './components/AgentFormView';
import { PWAInstallBanner } from './components/PWAInstallBanner';

const DigitalIDCardModal = lazyWithRetry(() => import('./components/DigitalIDCardModal'));
const PrintCardsView = lazyWithRetry(() => import('./components/PrintCardsView'));
const CustomsTerminalView = lazyWithRetry(() => import('./components/CustomsTerminalView'));
const BioScannerView = lazyWithRetry(() => import('./components/BioScannerView'));
const SettingsView = lazyWithRetry(() => import('./components/SettingsView'));
const PublicVerificationView = lazyWithRetry(() => import('./components/PublicVerificationView'));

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
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(() => loadSyncQueue());

  // Public verification query (?verify=ID)
  const [publicVerifyId, setPublicVerifyId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('verify');
  });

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

  const activeView: AppView =
    pinnedView === 'agent_form' || pinnedView === 'agent_detail'
      ? pinnedView
      : previewView || pinnedView;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Reconcile IndexedDB full data (e.g. high-res local base64 portraits) after instant boot
  useEffect(() => {
    void hydrateAgentsFromIDB().then((fromIdb) => {
      if (fromIdb && fromIdb.length > 0) {
        setAgents(fromIdb);
      }
    });

    // Warm lightweight WebP card layers in background so opening the 3D PVC card is instant
    const timer = window.setTimeout(() => {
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
    }, 500);

    return () => window.clearTimeout(timer);
  }, []);

  // Auto-flush offline sync queue when connection returns
  useEffect(() => {
    const handleOnline = () => {
      const pending = loadSyncQueue().some((i) => !i.synced);
      if (pending) {
        setSyncQueue(flushSyncQueue());
        showToast('Ligação restabelecida — alterações sincronizadas.');
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  // CRUD handlers (Optimistic UI + Offline Sync Queue)
  const handleSaveAgent = (saved: Agent) => {
    const exists = agents.some((a) => a.id === saved.id);
    const updated = exists
      ? agents.map((a) => (a.id === saved.id ? saved : a))
      : [saved, ...agents];

    setAgents(updated);
    saveAgents(updated);
    setSyncQueue(enqueueSyncAction(exists ? 'UPDATE_AGENT' : 'CREATE_AGENT', saved.id, saved));

    setEditingAgent(null);
    setSelectedAgentId(saved.id);
    setPinnedView('agent_detail');
    showToast(exists ? 'Dossier do agente atualizado.' : 'Novo agente registado com sucesso.');
  };

  const handleDeleteAgent = (agent: Agent) => {
    const updated = agents.filter((a) => a.id !== agent.id);
    setAgents(updated);
    saveAgents(updated);
    setSyncQueue(enqueueSyncAction('DELETE_AGENT', agent.id));

    setSelectedAgentId(null);
    setPinnedView('agents');
    showToast(`Registo ${agent.cardNumber} eliminado.`);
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

  const handleImportAgents = (imported: Agent[]) => {
    setAgents(imported);
    saveAgents(imported);
  };

  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    saveSessionUser(user);
    setPinnedView('dashboard');
  };

  const handleLogout = () => {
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

  // Public QR Verification Screen (?verify=ID)
  if (publicVerifyId) {
    const matched =
      agents.find(
        (a) =>
          a.id === publicVerifyId ||
          a.cardNumber.toLowerCase() === publicVerifyId.toLowerCase()
      ) || null;
    return (
      <Suspense fallback={<ViewLoader />}>
        <PublicVerificationView
          agent={matched}
          queriedId={publicVerifyId}
          onExit={() => {
            setPublicVerifyId(null);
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
    return <LoginScreen users={users} onLoginSuccess={handleLogin} />;
  }

  // Full-Page Agent Form hides global header & mobile footer nav
  if (activeView === 'agent_form') {
    return (
      <>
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
        <PWAInstallBanner />
      </>
    );
  }

  const activeAgentsList = agents.filter((a) => a.status === 'ATIVO');
  const reserveAgentsList = agents.filter((a) => a.status === 'RESERVA');
  const honorAgentsList = agents.filter((a) => a.status === 'FALECIDO');
  const archiveBadgeCount = reserveAgentsList.length + honorAgentsList.length;

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900">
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

      {/* Global Top Header */}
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

      {/* Main Content Area synced with Sidebar margin-left */}
      <main
        style={{
          transition: 'margin-left 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`${
          activeView === 'dashboard' ? 'p-0' : 'px-4 sm:px-6 lg:px-8 py-6'
        } ${
          activeView === 'agent_detail' && selectedAgent
            ? 'pb-24'
            : activeView === 'dashboard'
            ? 'pb-24 lg:pb-8'
            : 'pb-28 lg:pb-10'
        } ${sidebarExpanded ? 'lg:ml-64' : 'lg:ml-[76px]'}`}
      >
        {activeView === 'dashboard' && (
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
        )}

        {activeView === 'agents' && (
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
        )}

        {activeView === 'dept_direcao_geral' && (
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
        )}

        {activeView === 'dept_fiscalizacao' && (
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
        )}

        {activeView === 'dept_fronteiras' && (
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
        )}

        {activeView === 'reserve' && (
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
        )}

        {activeView === 'honor_archive' && (
          <AgentListView
            agents={honorAgentsList}
            title="Arquivo de Honra"
            subtitle="Homenagem In Memoriam"
            permissions={currentUser.permissions}
            onSelectAgent={handleOpenAgentDetail}
            onEditAgent={handleStartEditAgent}
            onOpenCredential={setCredentialAgent}
            onInspectTerminal={handleInspectTerminal}
            onAddAgent={handleStartNewAgent}
          />
        )}

        {activeView === 'agent_detail' && selectedAgent && (
          <AgentDetailView
            agent={selectedAgent}
            permissions={currentUser.permissions}
            sidebarExpanded={sidebarExpanded}
            onBack={() => setPinnedView('agents')}
            onOpenCredential={setCredentialAgent}
            onEdit={handleStartEditAgent}
            onDelete={handleDeleteAgent}
            onInspectTerminal={handleInspectTerminal}
          />
        )}

        {activeView === 'print_cards' && (
          <Suspense fallback={<ViewLoader />}>
            <PrintCardsView agents={agents} onOpenCredential={setCredentialAgent} />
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
              onImportAgents={handleImportAgents}
              onFlushSync={() => {
                setSyncQueue(flushSyncQueue());
                showToast('Fila local sincronizada.');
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
