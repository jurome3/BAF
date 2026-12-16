import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface DriveImageFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  modifiedTime?: string;
  size?: string;
}

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;
export const getCurrentGoogleUser = (): User | null => auth.currentUser;

export const clearCachedGoogleToken = () => {
  cachedAccessToken = null;
};

export const googleLogout = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};

export function extractDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const openMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/);
  if (openMatch?.[1]) return openMatch[1];
  return null;
}

export function normalizeImageOrDriveLink(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
  }
  return trimmed;
}

export class DriveAuthExpiredError extends Error {
  constructor() {
    super('Sessão Google expirada. Inicie sessão novamente.');
    this.name = 'DriveAuthExpiredError';
  }
}

export async function listDriveImageFiles(
  accessToken: string,
  options?: { query?: string; space?: 'drive' | 'photos' }
): Promise<DriveImageFile[]> {
  const escapedQuery = (options?.query || '').trim().replace(/'/g, "\\'");
  const qParts = ['trashed = false', "mimeType contains 'image/'"];
  if (escapedQuery) {
    qParts.push(`name contains '${escapedQuery}'`);
  }

  const runFetch = async (space: 'drive' | 'photos') => {
    const params = new URLSearchParams({
      q: qParts.join(' and '),
      spaces: space,
      fields: 'files(id,name,mimeType,thumbnailLink,modifiedTime,size)',
      orderBy: 'modifiedTime desc',
      pageSize: '24',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });

    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (res.status === 401) {
      cachedAccessToken = null;
      throw new DriveAuthExpiredError();
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Erro Google Drive (${res.status})`);
    }

    const data = await res.json();
    return (data.files || []) as DriveImageFile[];
  };

  if (options?.space === 'photos') {
    try {
      const photoFiles = await runFetch('photos');
      if (photoFiles.length > 0) return photoFiles;
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) throw err;
    }
    return runFetch('drive');
  }

  return runFetch('drive');
}

export async function downloadDriveFileAsDataUrl(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthExpiredError();
  }

  if (!res.ok) {
    throw new Error(`Não foi possível transferir o ficheiro do Google Drive (${res.status}).`);
  }

  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao ler a imagem transferida.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao processar a imagem transferida.'));
    reader.readAsDataURL(blob);
  });
}
