import React, { useRef, useState } from 'react';
import {
  Shield,
  UserPlus,
  RefreshCw,
  Download,
  Upload,
  Smartphone,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { Agent, SyncQueueItem, UserAccount, UserRole } from '../types/dga';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsViewProps {
  currentUser: UserAccount;
  users: UserAccount[];
  agents: Agent[];
  syncQueue: SyncQueueItem[];
  onUpdateUsers: (users: UserAccount[]) => void;
  onImportAgents: (agents: Agent[]) => void;
  onFlushSync: () => void;
  onClearSync: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  users,
  agents,
  syncQueue,
  onUpdateUsers,
  onImportAgents,
  onFlushSync,
  onClearSync,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('ADMIN');
  const [feedback, setFeedback] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const canManageUsers = currentUser.role === 'SUPER_ADMIN';
  const pendingCount = syncQueue.filter((i) => !i.synced).length;

  const togglePermission = (
    userId: string,
    key: keyof UserAccount['permissions']
  ) => {
    if (!canManageUsers) return;
    const updated = users.map((u) =>
      u.id === userId
        ? { ...u, permissions: { ...u.permissions, [key]: !u.permissions[key] } }
        : u
    );
    onUpdateUsers(updated);
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageUsers || !newName.trim() || !newEmail.trim()) return;
    const created: UserAccount = {
      id: `usr-${Date.now()}`,
      name: newName.trim(),
      email: newEmail.trim().toLowerCase(),
      password: 'dga2026',
      role: newRole,
      title:
        newRole === 'SUPER_ADMIN'
          ? 'Administrador Geral'
          : newRole === 'ADMIN'
          ? 'Gestor de Credenciais'
          : 'Operador de Posto',
      department: 'DIRECAO_GERAL',
      permissions: {
        canAddAgents: newRole !== 'USER',
        canEditAgents: newRole !== 'USER',
        canDeleteAgents: newRole === 'SUPER_ADMIN',
      },
    };
    onUpdateUsers([...users, created]);
    setNewName('');
    setNewEmail('');
    setFeedback(`Utilizador ${created.name} adicionado com palavra-passe inicial "dga2026".`);
  };

  const handleExportBackup = () => {
    const payload = {
      institution: 'Brigada de Acção Fiscal (BAF) — República da Guiné-Bissau',
      exportedAt: new Date().toISOString(),
      agents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BAF_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed) ? parsed : parsed.agents;
        if (Array.isArray(list) && list.length > 0) {
          onImportAgents(list);
          setFeedback(`${list.length} registos restaurados com sucesso a partir da cópia local.`);
        }
      } catch {
        setFeedback('Ficheiro de cópia de segurança inválido.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="max-w-5xl mx-auto space-y-6">
      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {/* PWA Installation & Offline Data Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#0F2A56]" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Aplicação Instalável (PWA)
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Instale o sistema no ecrã inicial (Android, iOS ou Desktop) para arranque imediato e
            funcionamento completo sem ligação à internet.
          </p>

          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>Aplicação instalada em modo autónomo</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="px-4 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold transition cursor-pointer"
            >
              Instalar Aplicação BAF
            </button>
          ) : isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="px-4 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold transition cursor-pointer"
            >
              Como instalar no iPhone / iPad
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Use o menu do navegador (&ldquo;Instalar aplicação&rdquo; ou &ldquo;Adicionar ao ecrã
              principal&rdquo;) para instalar este PWA.
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-5 h-5 text-[#0F2A56]" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Sincronização & Cópia Local
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#0F2A56]">
              {pendingCount} pendentes
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Todos os dados são guardados instantaneamente em IndexedDB e cache local. Exporte cópias
            JSON ou sincronize a fila offline.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onFlushSync}
              className="px-3.5 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sincronizar Agora</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar JSON</span>
            </button>
            {syncQueue.length > 0 && (
              <button
                type="button"
                onClick={onClearSync}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-rose-50 text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar Fila</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RBAC User Management */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#B8860B]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Gestão de Utilizadores e Permissões (RBAC)
              </h2>
              <p className="text-xs text-slate-500">
                Controlo granular para adicionar, modificar e eliminar cartões de agentes.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4">Utilizador</th>
                <th className="py-2.5 px-3">Perfil</th>
                <th className="py-2.5 px-3 text-center">Adicionar</th>
                <th className="py-2.5 px-3 text-center">Editar</th>
                <th className="py-2.5 px-3 text-center">Eliminar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-[#0F2A56]">{u.role}</td>
                  {(['canAddAgents', 'canEditAgents', 'canDeleteAgents'] as const).map((perm) => (
                    <td key={perm} className="py-3 px-3 text-center">
                      <button
                        type="button"
                        disabled={!canManageUsers}
                        onClick={() => togglePermission(u.id, perm)}
                        className={`w-10 h-5 rounded-full transition-colors p-0.5 cursor-pointer disabled:opacity-50 ${
                          u.permissions[perm] ? 'bg-emerald-600' : 'bg-slate-200'
                        }`}
                        aria-label={`Alternar permissão ${perm}`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                            u.permissions[perm] ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canManageUsers && (
          <form
            onSubmit={handleAddUser}
            className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome completo"
              className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-[#0F2A56] focus:outline-none"
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="email@baf.gw"
              className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-[#0F2A56] focus:outline-none"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:bg-white focus:border-[#0F2A56] focus:outline-none"
            >
              <option value="ADMIN">ADMIN</option>
              <option value="USER">USER</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Criar Operador</span>
            </button>
          </form>
        )}
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-xl space-y-3">
            <h3 className="font-display text-base font-bold text-[#0F2A56]">
              Instalar no iPhone / iPad (Safari)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              1. Toque no botão <strong>Partilhar</strong> na barra inferior do Safari.
              <br />
              2. Deslize para baixo e toque em <strong>Ecrã principal</strong>.
              <br />
              3. Confirme tocando em <strong>Adicionar</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded-xl bg-[#0F2A56] text-white text-xs font-semibold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default SettingsView;
