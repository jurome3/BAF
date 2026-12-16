import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Search,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  clearCachedGoogleToken,
  downloadDriveFileAsDataUrl,
  DriveAuthExpiredError,
  DriveImageFile,
  getCurrentGoogleUser,
  getGoogleAccessToken,
  googleLogout,
  googleSignIn,
  listDriveImageFiles,
} from '../utils/googleDriveAuth';

interface GoogleDrivePickerPanelProps {
  mode: 'drive' | 'photos';
  onSelectDataUrl: (dataUrl: string, fileName: string) => void;
  accentColor?: 'blue' | 'purple';
}

export const GoogleDrivePickerPanel: React.FC<GoogleDrivePickerPanelProps> = ({
  mode,
  onSelectDataUrl,
  accentColor = 'blue',
}) => {
  const [googleUser, setGoogleUser] = useState<User | null>(() => getCurrentGoogleUser());
  const [token, setToken] = useState<string | null>(() => getGoogleAccessToken());
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<DriveImageFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadFiles = async (activeToken: string, queryText: string) => {
    setLoadingFiles(true);
    setFetchError(null);
    try {
      const results = await listDriveImageFiles(activeToken, {
        query: queryText,
        space: mode,
      });
      setFiles(results);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearCachedGoogleToken();
        setToken(null);
        setAuthError(err.message);
      } else {
        setFetchError(
          err instanceof Error ? err.message : 'Erro ao listar ficheiros do Google Drive.'
        );
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    const existingToken = getGoogleAccessToken();
    const existingUser = getCurrentGoogleUser();
    if (existingToken) {
      setToken(existingToken);
      setGoogleUser(existingUser);
      void loadFiles(existingToken, searchQuery);
    }
  }, [mode]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setGoogleUser(user);
      setToken(accessToken);
      await loadFiles(accessToken, searchQuery);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'O início de sessão com o Google foi cancelado ou bloqueado.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleDisconnect = async () => {
    await googleLogout();
    setToken(null);
    setGoogleUser(null);
    setFiles([]);
  };

  const handlePickFile = async (file: DriveImageFile) => {
    if (!token) return;
    setDownloadingId(file.id);
    setFetchError(null);
    try {
      const dataUrl = await downloadDriveFileAsDataUrl(token, file.id);
      onSelectDataUrl(dataUrl, file.name);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearCachedGoogleToken();
        setToken(null);
        setAuthError(err.message);
      } else {
        setFetchError(
          err instanceof Error ? err.message : 'Não foi possível importar esta imagem.'
        );
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const focusBorder =
    accentColor === 'purple' ? 'focus-within:border-[#6B3FC0]' : 'focus-within:border-[#1A56DB]';
  const badgeBg =
    accentColor === 'purple'
      ? 'bg-[#F6F3FC] border-[#E1D8F4] text-[#4C2A96]'
      : 'bg-[#EEF4FC] border-[#D4E2F3] text-[#0F2A56]';

  if (!token) {
    return (
      <div className={`rounded-2xl border p-4 space-y-3.5 ${badgeBg}`}>
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
            <Cloud className="w-4.5 h-4.5 text-[#1A56DB]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#0F2A56]">
              {mode === 'photos'
                ? 'Aceder às Fotos no Google'
                : 'Aceder aos Ficheiros do Google Drive'}
            </p>
            <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">
              Inicie sessão com a sua conta Google para navegar e importar imagens diretamente para a
              ficha do agente.
            </p>
          </div>
        </div>

        {authError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11.5px] text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {/* Official Google Sign-In Button Styling */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="w-full h-11 rounded-full bg-white hover:bg-[#F8FAFD] active:bg-[#EFF3F8] border border-[#747775]/45 text-[#1F1F1F] text-sm font-medium flex items-center justify-center gap-3 shadow-2xs transition cursor-pointer disabled:opacity-60"
        >
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            className="w-[18px] h-[18px] shrink-0"
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
          <span>{signingIn ? 'A ligar ao Google...' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#F8FAFD] p-3.5 space-y-3">
      {/* Connected Google Account Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#0F2A56] truncate">
            {googleUser?.displayName || 'Conta Google ligada'}
          </p>
          <p className="text-[10.5px] text-slate-500 truncate">{googleUser?.email}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => loadFiles(token, searchQuery)}
            disabled={loadingFiles}
            className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-[11px] font-semibold text-slate-600 flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Search Drive Images */}
      <div
        className={`flex items-center h-9 rounded-full bg-white border border-slate-200 px-3 ${focusBorder}`}
      >
        <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void loadFiles(token, searchQuery);
            }
          }}
          placeholder="Procurar imagem no Google Drive..."
          className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => loadFiles(token, searchQuery)}
          className="text-[11px] font-bold text-[#1A56DB] hover:underline ml-2 shrink-0 cursor-pointer"
        >
          Buscar
        </button>
      </div>

      {fetchError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-700 flex items-center justify-between gap-2">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => loadFiles(token, searchQuery)}
            className="font-bold underline shrink-0 cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Image Grid */}
      {loadingFiles ? (
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="aspect-square rounded-xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          Nenhuma imagem encontrada no seu Google Drive.
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
          {files.map((file) => (
            <button
              key={file.id}
              type="button"
              onClick={() => handlePickFile(file)}
              disabled={downloadingId === file.id}
              className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white hover:border-[#1A56DB] transition cursor-pointer text-left"
              title={file.name}
            >
              {file.thumbnailLink ? (
                <img
                  src={file.thumbnailLink}
                  alt={file.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/75 to-transparent px-1.5 py-1">
                <p className="text-[9.5px] font-medium text-white truncate">{file.name}</p>
              </div>
              {downloadingId === file.id && (
                <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4 text-[#1A56DB] animate-spin" />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
