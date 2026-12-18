export const SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
];

const SESSION_USER_KEY = 'baf_google_user_summary_v1';

export interface GoogleUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface DriveImageFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  modifiedTime?: string;
  size?: string;
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedUser: GoogleUserSummary | null = loadStoredGoogleUser();

function loadStoredGoogleUser(): GoogleUserSummary | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GoogleUserSummary>;
    if (typeof parsed.uid !== 'string') return null;
    return {
      uid: parsed.uid,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : null,
    };
  } catch {
    return null;
  }
}

function setStoredGoogleUser(user: GoogleUserSummary | null): void {
  cachedUser = user;
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_USER_KEY);
    }
  } catch {
    // Ignore sessionStorage errors cleanly
  }
}

function toSummary(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): GoogleUserSummary {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

let firebaseContextPromise: Promise<{
  auth: import('firebase/auth').Auth;
  GoogleAuthProvider: typeof import('firebase/auth').GoogleAuthProvider;
  onAuthStateChanged: typeof import('firebase/auth').onAuthStateChanged;
  signInWithPopup: typeof import('firebase/auth').signInWithPopup;
  provider: import('firebase/auth').GoogleAuthProvider;
}> | null = null;

async function getFirebaseClient() {
  if (!firebaseContextPromise) {
    firebaseContextPromise = (async () => {
      const [{ getApp, getApps, initializeApp }, authMod, configMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('../../firebase-applet-config.json'),
      ]);
      const firebaseConfig = configMod.default;
      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      const auth = authMod.getAuth(app);
      const provider = new authMod.GoogleAuthProvider();
      SCOPES.forEach((scope) => provider.addScope(scope));
      provider.setCustomParameters({ prompt: 'select_account' });
      return {
        auth,
        GoogleAuthProvider: authMod.GoogleAuthProvider,
        onAuthStateChanged: authMod.onAuthStateChanged,
        signInWithPopup: authMod.signInWithPopup,
        provider,
      };
    })();
  }
  return firebaseContextPromise;
}

export const initGoogleAuth = (
  onAuthSuccess?: (user: GoogleUserSummary, token: string) => void,
  onAuthFailure?: () => void
) => {
  let cancelled = false;
  let unsubscribe: (() => void) | null = null;

  void getFirebaseClient()
    .then(({ auth, onAuthStateChanged }) => {
      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          const summary = toSummary(user);
          setStoredGoogleUser(summary);
          if (cachedAccessToken) {
            onAuthSuccess?.(summary, cachedAccessToken);
          } else if (!isSigningIn) {
            onAuthFailure?.();
          }
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          setStoredGoogleUser(null);
          onAuthFailure?.();
        }
      });
    })
    .catch(() => {
      onAuthFailure?.();
    });

  return () => {
    cancelled = true;
    unsubscribe?.();
  };
};

export const googleSignIn = async (): Promise<{
  user: GoogleUserSummary;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const { auth, provider, GoogleAuthProvider, signInWithPopup } = await getFirebaseClient();
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google.');
    }
    cachedAccessToken = credential.accessToken;
    const summary = toSummary(result.user);
    setStoredGoogleUser(summary);
    return { user: summary, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;
export const getCurrentGoogleUser = (): GoogleUserSummary | null => cachedUser;
export const getCachedGooglePhotoUrl = (): string | null => cachedUser?.photoURL || null;

export const clearCachedGoogleToken = () => {
  cachedAccessToken = null;
};

export const googleLogout = async () => {
  cachedAccessToken = null;
  setStoredGoogleUser(null);
  try {
    const { auth } = await getFirebaseClient();
    await auth.signOut();
  } catch {
    // Ignore if Firebase auth wasn't initialized yet
  }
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
