import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Award,
  BookmarkCheck,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  CreditCard,
  Droplets,
  FileBadge,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  MapPin,
  PenTool,
  RefreshCw,
  RotateCw,
  Save,
  Shield,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  Agent,
  AgentStatus,
  BLOOD_TYPES,
  BloodType,
  PATENTE_OPTIONS,
} from '../types/dga';
import { GB_CREST_URL, OfficialDGACard } from './OfficialDGACard';
import {
  generateNextAgentCode,
  generateNextCardNumber,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentCondolenceNote,
  getAgentDeceasedDate,
  getAgentPatente,
  getAgentReserveDate,
} from '../utils/offlineStore';
import { removePortraitBackgroundToPng } from '../utils/transparentPortrait';
import { GoogleDrivePickerPanel } from './GoogleDrivePickerPanel';
import {
  downloadDriveFileAsDataUrl,
  extractDriveFileId,
  getGoogleAccessToken,
  initGoogleAuth,
  normalizeImageOrDriveLink,
} from '../utils/googleDriveAuth';

interface AgentFormViewProps {
  existingAgent?: Agent | null;
  allAgents: Agent[];
  onCancel: () => void;
  onSave: (agent: Agent) => void;
}

const DRAFT_STORAGE_KEY = 'baf_gw_agent_form_draft_v2';

async function applyStudioBackgroundCleanup(dataUrl: string): Promise<string> {
  return removePortraitBackgroundToPng(dataUrl);
}

function getInitialFuncao(
  agent?: Agent | null,
  savedDraft?: Record<string, string> | null
): string {
  if (agent) {
    const title = (agent.rankTitle || '').trim();
    const role = (agent.operationalRole || '').trim();
    if (title && role && role.toLowerCase() !== title.toLowerCase()) {
      return `${title} — ${role}`;
    }
    return title || role;
  }
  return savedDraft?.funcao || '';
}

function normalizeIsoDateForInput(value?: string, fallback = '2022-04-20'): string {
  if (!value) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const brMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return fallback;
}

export const AgentFormView: React.FC<AgentFormViewProps> = ({
  existingAgent,
  allAgents,
  onCancel,
  onSave,
}) => {
  const isEditing = !!existingAgent;

  const savedDraft = !isEditing
    ? (() => {
        try {
          const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
          return raw ? (JSON.parse(raw) as Record<string, string>) : null;
        } catch {
          return null;
        }
      })()
    : null;

  const [cardNumber, setCardNumber] = useState(
    existingAgent?.cardNumber || savedDraft?.cardNumber || generateNextCardNumber(allAgents)
  );
  const [agentCode, setAgentCode] = useState(
    existingAgent
      ? getAgentCode(existingAgent)
      : savedDraft?.agentCode || generateNextAgentCode(allAgents)
  );
  const [fullName, setFullName] = useState(
    existingAgent?.fullName || savedDraft?.fullName || ''
  );
  const [patente, setPatente] = useState(
    existingAgent ? getAgentPatente(existingAgent) : savedDraft?.patente || '1º Sargento'
  );
  const [bloodType, setBloodType] = useState<BloodType>(
    existingAgent?.bloodType || (savedDraft?.bloodType as BloodType) || 'O+'
  );
  const [issueDate, setIssueDate] = useState(
    existingAgent?.issueDate || savedDraft?.issueDate || new Date().toISOString().slice(0, 10)
  );
  const [validUntil, setValidUntil] = useState(() => {
    if (existingAgent?.validUntil) return existingAgent.validUntil;
    if (savedDraft?.validUntil) return savedDraft.validUntil;
    const base = new Date(existingAgent?.issueDate || new Date().toISOString().slice(0, 10));
    if (!Number.isNaN(base.getTime())) {
      base.setFullYear(base.getFullYear() + 4);
      return base.toISOString().slice(0, 10);
    }
    return '2030-01-01';
  });
  const [funcao, setFuncao] = useState(() => getInitialFuncao(existingAgent, savedDraft));
  const [postLocation, setPostLocation] = useState(
    existingAgent?.postLocation || savedDraft?.postLocation || 'Sede Central — Bissau'
  );
  const [biNumber, setBiNumber] = useState(
    existingAgent ? getAgentBiNumber(existingAgent) : savedDraft?.biNumber || '000332892'
  );
  const [biIssueDate, setBiIssueDate] = useState(
    existingAgent
      ? normalizeIsoDateForInput(existingAgent.biIssueDate || getAgentBiIssueDate(existingAgent))
      : savedDraft?.biIssueDate || '2022-04-20'
  );
  const [photoUrl, setPhotoUrl] = useState(existingAgent?.photoUrl || '');
  const [signatureUrl, setSignatureUrl] = useState(existingAgent?.signatureUrl || '');
  const [status, setStatus] = useState<AgentStatus>(existingAgent?.status || 'ATIVO');
  const [reserveDate, setReserveDate] = useState(() => {
    const existing = existingAgent ? getAgentReserveDate(existingAgent) : '';
    return existing ? normalizeIsoDateForInput(existing) : new Date().toISOString().slice(0, 10);
  });
  const [deceasedDate, setDeceasedDate] = useState(() => {
    const existing = existingAgent ? getAgentDeceasedDate(existingAgent) : '';
    return existing ? normalizeIsoDateForInput(existing) : new Date().toISOString().slice(0, 10);
  });
  const [condolenceNote, setCondolenceNote] = useState(() =>
    existingAgent ? getAgentCondolenceNote(existingAgent) : ''
  );
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState(false);

  // File & camera upload refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const sigUploadRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Camera capture modal state
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'environment' : 'user'
  );
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Signature pad & modal state
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [sigModalOpen, setSigModalOpen] = useState(false);
  const [sigTab, setSigTab] = useState<'DESENHAR' | 'LOCAL' | 'DRIVE'>('DESENHAR');
  const [draftSignatureUrl, setDraftSignatureUrl] = useState('');
  const [sigDriveLink, setSigDriveLink] = useState('');

  // Photo Foto / Drive modal state
  const [photoSourceModalOpen, setPhotoSourceModalOpen] = useState(false);
  const [photoSourceTab, setPhotoSourceTab] = useState<'FOTO' | 'DRIVE'>('FOTO');
  const [photoLinkInput, setPhotoLinkInput] = useState('');
  const [photoLinkError, setPhotoLinkError] = useState('');
  const [previewCardSide, setPreviewCardSide] = useState<'front' | 'back'>('front');

  useEffect(() => {
    const unsubscribe = initGoogleAuth();
    return () => {
      unsubscribe();
    };
  }, []);

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!cameraModalOpen) {
      stopCameraStream();
      setCameraReady(false);
      return;
    }

    let cancelled = false;
    setCameraError('');
    setCameraReady(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setCameraError(
            'A câmara direta não está disponível neste navegador. Utilize o botão abaixo para abrir a câmara do dispositivo.'
          );
        }
        return;
      }

      try {
        stopCameraStream();
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: cameraFacing },
              width: { ideal: 900 },
              height: { ideal: 1200 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          await cameraVideoRef.current.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Não foi possível aceder à câmara. Autorize a permissão no navegador ou abra a câmara nativa abaixo.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraModalOpen, cameraFacing]);

  const openCameraModal = () => {
    setCameraError('');
    setCameraModalOpen(true);
  };

  const closeCameraModal = () => {
    stopCameraStream();
    setCameraModalOpen(false);
  };

  const handleCaptureCameraPhoto = async () => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const targetRatio = 3 / 4;
    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (vw / vh > targetRatio) {
      sw = Math.round(vh * targetRatio);
      sx = Math.round((vw - sw) / 2);
    } else {
      sh = Math.round(vw / targetRatio);
      sy = Math.round((vh - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (cameraFacing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    closeCameraModal();

    setProcessingPhoto(true);
    const cleaned = await applyStudioBackgroundCleanup(capturedDataUrl);
    setPhotoUrl(cleaned);
    setProcessingPhoto(false);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (cameraModalOpen) closeCameraModal();
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        setProcessingPhoto(true);
        const cleaned = await applyStudioBackgroundCleanup(reader.result);
        setPhotoUrl(cleaned);
        setProcessingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Signature canvas handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const openSignatureModal = (tab: 'DESENHAR' | 'LOCAL' | 'DRIVE') => {
    setSigTab(tab);
    setDraftSignatureUrl(signatureUrl);
    setSigModalOpen(true);
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.strokeStyle = '#0F2A56';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    if (!isDrawingRef.current || !sigCanvasRef.current) return;
    isDrawingRef.current = false;
    setDraftSignatureUrl(sigCanvasRef.current.toDataURL('image/png'));
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setDraftSignatureUrl('');
  };

  const handleSaveSignatureModal = async () => {
    if (sigTab === 'DRIVE' && sigDriveLink.trim()) {
      const fileId = extractDriveFileId(sigDriveLink);
      const token = getGoogleAccessToken();
      if (fileId && token) {
        try {
          const dataUrl = await downloadDriveFileAsDataUrl(token, fileId);
          setSignatureUrl(dataUrl);
          setSigModalOpen(false);
          return;
        } catch {
          // fallback to thumbnail/direct link
        }
      }
      setSignatureUrl(normalizeImageOrDriveLink(sigDriveLink));
    } else {
      setSignatureUrl(draftSignatureUrl);
    }
    setSigModalOpen(false);
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftSignatureUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const openPhotoSourceModal = (tab: 'FOTO' | 'DRIVE') => {
    setPhotoSourceTab(tab);
    setPhotoLinkError('');
    setPhotoSourceModalOpen(true);
  };

  const handleApplyPhotoLink = async () => {
    const raw = photoLinkInput.trim();
    if (!raw || !/^https?:\/\//i.test(raw)) {
      setPhotoLinkError('Introduza um link válido começado por http:// ou https://.');
      return;
    }
    setPhotoLinkError('');
    const fileId = extractDriveFileId(raw);
    const token = getGoogleAccessToken();
    if (fileId && token) {
      setPhotoSourceModalOpen(false);
      setProcessingPhoto(true);
      try {
        const dataUrl = await downloadDriveFileAsDataUrl(token, fileId);
        const cleaned = await applyStudioBackgroundCleanup(dataUrl);
        setPhotoUrl(cleaned);
        setProcessingPhoto(false);
        return;
      } catch {
        setProcessingPhoto(false);
      }
    }
    setPhotoUrl(normalizeImageOrDriveLink(raw));
    setPhotoSourceModalOpen(false);
  };

  const preservedDept = existingAgent?.department || 'DIRECAO_GERAL';
  const preservedRankCategory = existingAgent?.rankCategory || 'Verificadores e Fiscais';

  const previewAgent: Agent = {
    id: existingAgent?.id || 'preview-agent',
    cardNumber: cardNumber.trim().toUpperCase() || 'BAF-2026-0000',
    agentCode: agentCode.trim().toUpperCase() || 'F04629',
    fullName: fullName.trim() || 'NOME COMPLETO DO AGENTE',
    operationalRole: '',
    department: preservedDept,
    rankCategory: preservedRankCategory,
    rankTitle: funcao.trim() || 'Agente da Brigada de Acção Fiscal',
    patente,
    bloodType,
    issueDate,
    validUntil,
    biNumber: biNumber.trim() || '000332892',
    biIssueDate: biIssueDate || '2022-04-20',
    status: isEditing ? status : 'ATIVO',
    photoUrl,
    signatureUrl: signatureUrl || undefined,
    postLocation: postLocation.trim() || 'Sede Central — Bissau',
    nfcTagId: existingAgent?.nfcTagId || 'NFC-BAF-0000',
    accessLevel: existingAgent?.accessLevel || 'Nível II — Operacional BAF',
    createdAt: existingAgent?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    missionHistory: existingAgent?.missionHistory || [],
    documents: existingAgent?.documents || [],
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          cardNumber,
          agentCode,
          fullName,
          patente,
          bloodType,
          issueDate,
          validUntil,
          funcao,
          postLocation,
          biNumber,
          biIssueDate,
        })
      );
      setDraftFeedback(true);
      window.setTimeout(() => setDraftFeedback(false), 2600);
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !cardNumber.trim()) return;

    try {
      if (!isEditing) localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }

    const now = new Date().toISOString();
    const todayIso = now.slice(0, 10);
    const cleanedFuncao = funcao.trim() || 'Agente da Brigada de Acção Fiscal';
    const cleanedPost = postLocation.trim() || 'Sede Central — Bissau';
    const effectiveStatus: AgentStatus = isEditing ? status : 'ATIVO';
    const effectiveReserveDate =
      effectiveStatus === 'RESERVA' ? reserveDate || todayIso : existingAgent?.reserveDate;
    const effectiveDeceasedDate =
      effectiveStatus === 'FALECIDO' ? deceasedDate || todayIso : existingAgent?.deceasedDate;
    const cleanedCondolence =
      effectiveStatus === 'FALECIDO' ? condolenceNote.trim() : existingAgent?.condolenceNote;

    const baseDocs = (existingAgent?.documents || []).filter((doc) => {
      if (effectiveStatus === 'RESERVA' && doc.code === 'RESERVA-DATA') return false;
      if (effectiveStatus === 'FALECIDO' && doc.code === 'OBITO-DATA') return false;
      return true;
    });

    const nextDocuments =
      effectiveStatus === 'RESERVA' && effectiveReserveDate
        ? [
            {
              id: `doc-res-${Date.now()}`,
              title: 'Passagem à Reserva',
              type: 'Reserva',
              date: effectiveReserveDate,
              code: 'RESERVA-DATA',
            },
            ...baseDocs,
          ]
        : effectiveStatus === 'FALECIDO' && effectiveDeceasedDate
          ? [
              {
                id: `doc-obito-${Date.now()}`,
                title: 'Registo de Falecimento (Em Memória)',
                type: 'Honra',
                date: effectiveDeceasedDate,
                code: 'OBITO-DATA',
              },
              ...baseDocs,
            ]
          : baseDocs;

    const saved: Agent = {
      id: existingAgent?.id || `dga-ag-${Date.now()}`,
      cardNumber: cardNumber.trim().toUpperCase(),
      agentCode: agentCode.trim().toUpperCase() || generateNextAgentCode(allAgents),
      fullName: fullName.trim(),
      operationalRole: existingAgent?.operationalRole || '',
      department: preservedDept,
      rankCategory: preservedRankCategory,
      rankTitle: cleanedFuncao,
      patente,
      bloodType,
      issueDate,
      validUntil,
      biNumber: biNumber.trim() || '000332892',
      biIssueDate: biIssueDate || '2022-04-20',
      status: effectiveStatus,
      photoUrl,
      signatureUrl: signatureUrl || undefined,
      postLocation: cleanedPost,
      nfcTagId:
        existingAgent?.nfcTagId ||
        `NFC-BAF-${Math.floor(1000 + Math.random() * 9000)}-${preservedDept.slice(0, 2)}`,
      accessLevel: existingAgent?.accessLevel || 'Nível II — Operacional BAF',
      notes:
        effectiveStatus === 'FALECIDO'
          ? cleanedCondolence || existingAgent?.notes
          : existingAgent?.notes,
      reserveDate: effectiveReserveDate,
      deceasedDate: effectiveDeceasedDate,
      condolenceNote: cleanedCondolence || undefined,
      createdAt: existingAgent?.createdAt || now,
      updatedAt: now,
      missionHistory: existingAgent?.missionHistory || [
        {
          id: `m-${Date.now()}`,
          post: cleanedPost,
          role: cleanedFuncao,
          startDate: issueDate,
          status: 'EM_CURSO',
        },
      ],
      documents: nextDocuments,
    };
    onSave(saved);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="min-h-screen bg-[#F3F6FA] flex flex-col relative overflow-x-hidden"
    >
      {/* Top Guinea-Bissau Tricolor Flag Ribbon with Stars */}
      <div className="sticky top-0 z-40">
        <div
          aria-hidden="true"
          className="h-3 w-full relative flex items-center justify-around px-8"
          style={{
            background:
              'linear-gradient(90deg, #D8111F 0%, #D8111F 32%, #FCD116 42%, #FCD116 62%, #008E3B 72%, #008E3B 100%)',
          }}
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <span key={idx} className="text-[9px] leading-none text-[#0F172A] select-none">
              ★
            </span>
          ))}
        </div>

        {/* Sticky Institutional Header Bar */}
        <div className="bg-white/95 backdrop-blur-xl border-b border-slate-200/90 px-[10px] py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              className="w-10 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0 shadow-2xs"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <img
              src={GB_CREST_URL}
              alt="Brasão da República da Guiné-Bissau"
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0"
            />

            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2A56] leading-tight truncate">
                {isEditing ? 'Modificar Agente' : 'Novo Registo de Agente'}
              </h1>
              <p className="text-[11.5px] text-slate-500 hidden sm:block truncate">
                Brigada de Acção Fiscal (BAF) · Emissão e atualização de ficha oficial · Ministério
                das Finanças
              </p>
            </div>
          </div>

          <div className={`${isEditing ? 'flex' : 'hidden md:flex'} items-center gap-2 shrink-0`}>
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 sm:px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              Cancelar
            </button>
            {!isEditing && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded-xl border border-[#C6D5EA] bg-[#EEF4FC] hover:bg-[#E1ECFA] text-xs font-bold text-[#0F2A56] flex items-center gap-1.5 transition cursor-pointer"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>{draftFeedback ? 'Rascunho Guardado' : 'Guardar Rascunho'}</span>
              </button>
            )}
            <button
              type="submit"
              className={`${
                isEditing ? 'hidden md:flex' : 'flex'
              } px-4 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold items-center gap-1.5 shadow-xs transition cursor-pointer`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Confirmar Alterações' : 'Guardar e Emitir Registo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content (10px Outer Margin, Zero Internal Side Padding) */}
      <div className="flex-1 w-full px-[10px] py-[10px] pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT 8 COLUMNS: Compact Photo at Top -> Info Form -> Signature */}
          <div className="lg:col-span-8 space-y-4">
            {/* SECTION 0: Fotografia Oficial (Compact at the Top — Warm Gold-Ivory Card) */}
            <div className="bg-[#FDF8EA] rounded-none border-y border-[#EDE0BA] px-0 py-3.5 shadow-xs">
              <div className="flex items-center gap-3.5 sm:gap-4">
                {/* Compact 3:4 Portrait Thumbnail — Click Opens Camera */}
                <div
                  onClick={openCameraModal}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openCameraModal();
                    }
                  }}
                  aria-label="Abrir câmara para fotografar o agente"
                  title="Clique para abrir a câmara e fotografar"
                  className="relative w-[84px] h-[108px] sm:w-[96px] sm:h-[124px] rounded-xl overflow-hidden bg-[#F7F1DF] border border-[#E3D3A4] cursor-pointer hover:border-[#B8860B] transition shrink-0"
                >
                  {photoUrl ? (
                    <>
                      <img
                        src={photoUrl}
                        alt="Pré-visualização biométrica"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                      <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[#0F2A56]/85 text-white flex items-center justify-center shadow-xs">
                        <Camera className="w-3 h-3" />
                      </span>
                    </>
                  ) : (
                    <div className="relative w-full h-full flex flex-col items-center justify-center p-2 text-center">
                      <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#C5AF78] rounded-tl-xs" />
                      <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#C5AF78] rounded-tr-xs" />
                      <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#C5AF78] rounded-bl-xs" />
                      <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#C5AF78] rounded-br-xs" />

                      <div className="w-7 h-7 rounded-lg bg-[#9F7A28] text-white flex items-center justify-center mb-1 shadow-2xs">
                        <Camera className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] font-bold text-[#7A6127] leading-tight">
                        Câmara
                      </span>
                    </div>
                  )}

                  {processingPhoto && (
                    <div className="absolute inset-0 z-30 bg-white/85 backdrop-blur-xs flex items-center justify-center">
                      <RefreshCw className="w-5 h-5 text-[#0F2A56] animate-spin" />
                    </div>
                  )}
                </div>

                {/* Hidden Inputs: Local File Picker & Native Mobile Camera Fallback */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />

                {/* Compact Right Info + Action Buttons (Carregar & Drive) */}
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#F8E9BE] text-[#A87508] flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F2A56] leading-tight">
                        Fotografia Oficial
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 leading-snug">
                        Toque na moldura para fotografar com a câmara
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 px-3.5 rounded-xl bg-[#9F7A28] hover:bg-[#8A681F] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Carregar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openPhotoSourceModal('DRIVE')}
                      className="h-8 px-3.5 rounded-xl bg-white hover:bg-[#EEF4FC] border border-[#DEC98C] text-[#0F2A56] text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
                    >
                      <HardDrive className="w-3.5 h-3.5 text-[#1A56DB]" />
                      <span>Drive</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 1: Informações do Agente (Soft Ice-Blue Card — Original M3 Model) */}
            <div className="bg-[#F2F7FD] rounded-none border-y border-[#D4E2F3] px-0 py-4 sm:py-5 shadow-xs space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D9E8FA] text-[#1A5BA8] flex items-center justify-center shrink-0">
                  <FileBadge className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Informações do Agente
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Dados oficiais apresentados no dossier e no cartão da BAF.
                  </p>
                </div>
              </div>

              {/* 2-Column Grid (N.º Cartão -> Válido Até always in 2x3 grid) */}
              <div className="grid grid-cols-2 gap-x-2.5 sm:gap-x-4 gap-y-4 pt-1">
                {/* Nome (Full Width) */}
                <div className="col-span-2 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Nome *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <User className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Carlos Alberto Mendes"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Grid 1A: N.º de Cartão */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] rounded-xs bg-gradient-to-b from-[#F2F7FD] to-[#E7EFF9] group-focus-within:to-white">
                    N.º de Cartão *
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-[#E7EFF9] rounded-[12px] border border-[#79747E]/55 px-2.5 sm:px-3.5 focus-within:bg-white focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Lock className="w-4 h-4 text-[#49454F] mr-1.5 sm:mr-2.5 shrink-0" />
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full min-w-0 bg-transparent font-mono text-xs sm:text-sm font-bold text-[#0F2A56] focus:outline-none"
                    />
                    <span className="ml-1 hidden sm:flex w-5 h-5 rounded-full bg-[#1A56DB] text-white items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  </div>
                </div>

                {/* Grid 1B: Chave */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Chave *
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-2.5 sm:px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <KeyRound className="w-4 h-4 text-[#C81E2B] mr-1.5 sm:mr-2.5 shrink-0" />
                    <input
                      type="text"
                      required
                      placeholder="F04601"
                      value={agentCode}
                      onChange={(e) => setAgentCode(e.target.value)}
                      className="w-full min-w-0 bg-transparent font-mono text-xs sm:text-sm font-extrabold text-[#C81E2B] uppercase focus:outline-none"
                    />
                  </div>
                </div>

                {/* Grid 2A: Categoria */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Categoria *
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-2.5 sm:px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Award className="w-4 h-4 text-[#B45309] mr-1.5 sm:mr-2.5 shrink-0" />
                    <select
                      value={patente}
                      onChange={(e) => setPatente(e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-bold text-[#0F2A56] focus:outline-none cursor-pointer"
                    >
                      {PATENTE_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Grid 2B: Grupo Sanguíneo */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Grupo Sanguíneo
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-2.5 sm:px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Droplets className="w-4 h-4 text-[#C81E2B] mr-1.5 sm:mr-2.5 shrink-0" />
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value as BloodType)}
                      className="w-full min-w-0 bg-transparent font-mono text-xs sm:text-sm font-bold text-[#C81E2B] focus:outline-none cursor-pointer"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Grid 3A: Data de Emissão */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Data de Emissão *
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-2 sm:px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-4 h-4 text-[#1A56DB] mr-1.5 sm:mr-2.5 shrink-0" />
                    <input
                      type="date"
                      required
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full min-w-0 bg-transparent font-mono text-[11px] sm:text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Grid 3B: Válido Até */}
                <div className="group relative min-w-0">
                  <label className="pointer-events-none absolute -top-2.5 left-2.5 sm:left-3 z-10 px-1.5 text-[11px] sm:text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Válido Até *
                  </label>
                  <div className="flex items-center h-[50px] sm:h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-2 sm:px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-4 h-4 text-[#1A56DB] mr-1.5 sm:mr-2.5 shrink-0" />
                    <input
                      type="date"
                      required
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full min-w-0 bg-transparent font-mono text-[11px] sm:text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Função (Full Width) */}
                <div className="col-span-2 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Função *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Briefcase className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Inspetor-Geral Aduaneiro — Coordenador Nacional"
                      value={funcao}
                      onChange={(e) => setFuncao(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Posto de Serviço / Localidade (Full Width) */}
                <div className="col-span-2 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Posto de Serviço / Localidade *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <MapPin className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Sede Central — Avenida Amílcar Cabral, Bissau"
                      value={postLocation}
                      onChange={(e) => setPostLocation(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Bilhete de Identidade (BI) */}
                <div className="col-span-2 sm:col-span-1 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Bilhete de Identidade (BI) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <CreditCard className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: 000332892"
                      value={biNumber}
                      onChange={(e) => setBiNumber(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-semibold text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Data de Emissão do BI */}
                <div className="col-span-2 sm:col-span-1 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Data de Emissão do BI (Arquivo Civil GB) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-[18px] h-[18px] text-[#1A56DB] mr-2.5 shrink-0" />
                    <input
                      type="date"
                      required
                      value={biIssueDate}
                      onChange={(e) => setBiIssueDate(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Assinatura Digital (Original Soft Lavender Card) */}
            <div className="bg-[#F6F3FC] rounded-none border-y border-[#E1D8F4] px-0 py-4 sm:py-5 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E7DDF9] text-[#6B3FC0] flex items-center justify-center shrink-0">
                  <PenTool className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Assinatura Digital
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Assinatura oficial para a credencial
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openSignatureModal('DESENHAR')}
                className="w-full h-[132px] rounded-2xl border border-dashed border-[#C7B8EA] bg-white/85 hover:bg-white hover:border-[#6B3FC0]/60 transition flex flex-col items-center justify-center gap-2 p-4 cursor-pointer relative overflow-hidden"
              >
                {signatureUrl ? (
                  <>
                    <img
                      src={signatureUrl}
                      alt="Pré-visualização de assinatura"
                      className="max-h-24 max-w-full object-contain"
                    />
                    <span className="text-[11px] font-semibold text-[#6B3FC0]">
                      Toque para alterar a assinatura
                    </span>
                  </>
                ) : (
                  <>
                    <PenTool className="w-5 h-5 text-[#6B3FC0]/70" />
                    <span className="text-xs sm:text-sm font-medium text-slate-500">
                      Toque para desenhar ou carregar assinatura
                    </span>
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openSignatureModal('DESENHAR')}
                  className="px-4 py-2 rounded-full bg-white hover:bg-[#EFE8FC] border border-[#D7C8F5] text-[#4C2A96] text-xs font-bold transition cursor-pointer"
                >
                  Desenhar
                </button>
                <button
                  type="button"
                  onClick={() => openSignatureModal('DRIVE')}
                  className="px-4 py-2 rounded-full bg-[#E9E0FA] hover:bg-[#DDD0F7] text-[#4C2A96] text-xs font-bold transition cursor-pointer"
                >
                  Link Drive
                </button>
                {signatureUrl && (
                  <button
                    type="button"
                    onClick={() => setSignatureUrl('')}
                    className="ml-auto px-3 py-2 rounded-full border border-[#DCD2F0] bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-slate-600 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                )}
              </div>
            </div>

            {/* SITUAÇÃO DO AGENTE (Apenas em modo de edição: Reserva / Falecimento) */}
            {isEditing && (
              <div className="bg-[#FFF9EC] rounded-none border-y border-[#EFE0BA] px-0 py-4 sm:py-5 shadow-xs space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F3E2BA] text-[#7A5912] flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                      Situação e Destino do Agente
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Escolha a situação do agente para manter no serviço ativo, enviar para a Pasta
                      de Reserva ou para a Pasta de Honra.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStatus('ATIVO')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer ${
                      status === 'ATIVO'
                        ? 'bg-[#EAF5EE] border-[#2E7D32] ring-2 ring-[#2E7D32]/20'
                        : 'bg-white border-[#E7DEC8] hover:border-[#C8BA95]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        status === 'ATIVO'
                          ? 'bg-[#2E7D32] text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0F2A56] leading-tight">
                        Serviço Ativo
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        Manter na lista de agentes ativos
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus('RESERVA')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer ${
                      status === 'RESERVA'
                        ? 'bg-[#FEF3C7] border-[#B45309] ring-2 ring-[#B45309]/20'
                        : 'bg-white border-[#E7DEC8] hover:border-[#D6A656]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        status === 'RESERVA'
                          ? 'bg-[#B45309] text-white'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <Archive className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0F2A56] leading-tight">
                        Reserva
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        Enviar para a Pasta de Reserva
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus('FALECIDO')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer ${
                      status === 'FALECIDO'
                        ? 'bg-slate-900 border-slate-900 text-white ring-2 ring-slate-900/25'
                        : 'bg-white border-[#E7DEC8] hover:border-slate-400'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        status === 'FALECIDO'
                          ? 'bg-[#FCD116] text-slate-950'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Award className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-extrabold leading-tight ${
                          status === 'FALECIDO' ? 'text-white' : 'text-[#0F2A56]'
                        }`}
                      >
                        Falecimento
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 leading-snug ${
                          status === 'FALECIDO' ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        Enviar para a Pasta de Honra
                      </p>
                    </div>
                  </button>
                </div>

                {status === 'RESERVA' && (
                  <div className="space-y-3 rounded-2xl bg-amber-50/90 border border-amber-300 p-3.5">
                    <div className="text-xs font-semibold text-amber-950 flex items-center gap-2">
                      <Archive className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Ao confirmar, este agente será transferido para a{' '}
                        <strong>Pasta de Reserva</strong>.
                      </span>
                    </div>

                    <div className="relative pt-1">
                      <label
                        htmlFor="reserve-date-input"
                        className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#8A5A00] bg-gradient-to-b from-amber-50 to-white rounded-xs leading-tight"
                      >
                        Data da Reserva *
                      </label>
                      <div className="relative flex items-center">
                        <Calendar className="w-4 h-4 text-[#B45309] absolute left-3 pointer-events-none" />
                        <input
                          id="reserve-date-input"
                          type="date"
                          required
                          value={reserveDate}
                          onChange={(e) => setReserveDate(e.target.value)}
                          className="w-full h-[44px] pl-9 pr-3 rounded-xl bg-white border border-amber-300 focus:border-[#B45309] focus:outline-none text-xs sm:text-sm font-bold text-[#0F2A56] tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {status === 'FALECIDO' && (
                  <div className="space-y-3.5 rounded-2xl bg-slate-900 text-amber-100 border border-slate-700 p-3.5 sm:p-4">
                    <div className="text-xs font-semibold flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#FCD116] shrink-0" />
                      <span>
                        Ao confirmar, este agente será transferido para a{' '}
                        <strong className="text-white">Pasta de Honra (Em Memória)</strong>.
                      </span>
                    </div>

                    <div className="relative pt-1">
                      <label
                        htmlFor="deceased-date-input"
                        className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#FCD116] bg-slate-900 rounded-xs leading-tight"
                      >
                        Data de Falecimento *
                      </label>
                      <div className="relative flex items-center">
                        <Calendar className="w-4 h-4 text-[#FCD116] absolute left-3 pointer-events-none" />
                        <input
                          id="deceased-date-input"
                          type="date"
                          required
                          value={deceasedDate}
                          onChange={(e) => setDeceasedDate(e.target.value)}
                          className="w-full h-[44px] pl-9 pr-3 rounded-xl bg-slate-800 border border-slate-600 focus:border-[#FCD116] focus:outline-none text-xs sm:text-sm font-bold text-white tabular-nums [color-scheme:dark]"
                        />
                      </div>
                    </div>

                    <div className="relative pt-1">
                      <label
                        htmlFor="condolence-note-input"
                        className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-[11px] font-bold tracking-wide text-[#FCD116] bg-slate-900 rounded-xs leading-tight"
                      >
                        Nota de Pêsames
                      </label>
                      <textarea
                        id="condolence-note-input"
                        rows={3}
                        value={condolenceNote}
                        onChange={(e) => setCondolenceNote(e.target.value)}
                        placeholder="Escreva a nota de pêsames e homenagem em memória do agente..."
                        className="w-full px-3.5 py-3 rounded-xl bg-slate-800 border border-slate-600 focus:border-[#FCD116] focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-400 leading-relaxed resize-y"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT 4 COLUMNS (Sticky Live Card Summary — Original Rose Card) */}
          <div className="lg:col-span-4 lg:sticky lg:top-28">
            <div className="bg-[#FDF2F3] rounded-none border-y border-[#F3D2D6] px-0 py-4 sm:py-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FAD8DD] text-[#B91C1C] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                      Resumo do Cartão (Pré-visualização)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Visualização oficial 9×5 em tempo real
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setPreviewCardSide((prev) => (prev === 'front' ? 'back' : 'front'))
                  }
                  className="px-2.5 py-1.5 rounded-full bg-white hover:bg-rose-50 border border-[#F3D2D6] text-[11px] font-bold text-[#0F2A56] flex items-center gap-1 shrink-0 transition cursor-pointer shadow-2xs"
                  title="Virar frente e verso do cartão"
                >
                  <RotateCw className="w-3 h-3 text-[#B91C1C]" />
                  <span>{previewCardSide === 'front' ? 'Verso' : 'Frente'}</span>
                </button>
              </div>

              <div className="w-full">
                <OfficialDGACard agent={previewAgent} side={previewCardSide} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 px-[10px] py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 hidden sm:block">
            Campos obrigatórios marcados com <span className="text-[#C81E2B] font-bold">*</span>{' '}
            • Sistema Integrado <strong className="text-[#0F2A56]">BAF</strong>
          </p>

          <div className="flex items-center gap-2.5 ml-auto">
            {!isEditing && (
              <>
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-4 py-2 rounded-xl border border-[#C6D5EA] bg-[#EEF4FC] hover:bg-[#E1ECFA] text-xs sm:text-sm font-bold text-[#0F2A56] transition cursor-pointer"
                >
                  {draftFeedback ? 'Rascunho Guardado' : 'Guardar Rascunho'}
                </button>
              </>
            )}
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Confirmar Alterações' : 'Guardar e Emitir Registo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL: ASSINATURA DO TITULAR */}
      {sigModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[28px] bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-[#F9F7FD]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#6B3FC0] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <PenTool className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F2A56] tracking-wide">
                    ASSINATURA DO TITULAR
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500 tracking-wider">
                    DESENHAR · FICHEIRO LOCAL · GOOGLE DRIVE
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSigModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSigTab('DESENHAR')}
                  className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    sigTab === 'DESENHAR'
                      ? 'bg-[#6B3FC0] text-white shadow-xs'
                      : 'bg-[#F3EFFA] text-[#4C2A96] hover:bg-[#E8E0F7]'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>DESENHAR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSigTab('LOCAL')}
                  className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    sigTab === 'LOCAL'
                      ? 'bg-[#6B3FC0] text-white shadow-xs'
                      : 'bg-[#F3EFFA] text-[#4C2A96] hover:bg-[#E8E0F7]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>LOCAL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSigTab('DRIVE')}
                  className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    sigTab === 'DRIVE'
                      ? 'bg-[#6B3FC0] text-white shadow-xs'
                      : 'bg-[#F3EFFA] text-[#4C2A96] hover:bg-[#E8E0F7]'
                  }`}
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>GOOGLE DRIVE</span>
                </button>
              </div>

              {sigTab === 'DESENHAR' && (
                <div className="space-y-2.5">
                  <div className="relative rounded-2xl border border-slate-200 bg-white shadow-inner overflow-hidden">
                    <canvas
                      ref={sigCanvasRef}
                      width={600}
                      height={220}
                      onPointerDown={handleSigPointerDown}
                      onPointerMove={handleSigPointerMove}
                      onPointerUp={handleSigPointerUp}
                      onPointerLeave={handleSigPointerUp}
                      className="w-full h-[180px] touch-none cursor-crosshair block"
                    />
                  </div>
                  <p className="text-center text-[11px] font-semibold tracking-wider text-slate-500">
                    ASSINE ACIMA COM O CURSOR OU TOQUE
                  </p>
                </div>
              )}

              {sigTab === 'LOCAL' && (
                <div className="space-y-3">
                  <input
                    ref={sigUploadRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => sigUploadRef.current?.click()}
                    className="w-full h-[180px] rounded-2xl border-2 border-dashed border-[#C7B8EA] bg-[#FAF8FE] hover:bg-[#F3EFFA] flex flex-col items-center justify-center gap-2 text-[#4C2A96] transition cursor-pointer p-4"
                  >
                    {draftSignatureUrl ? (
                      <img
                        src={draftSignatureUrl}
                        alt="Assinatura carregada"
                        className="max-h-28 max-w-full object-contain"
                      />
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-[#6B3FC0]" />
                        <span className="text-xs font-bold">
                          Clique para escolher imagem de assinatura (PNG/JPG)
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {sigTab === 'DRIVE' && (
                <div className="space-y-3.5">
                  <div className="group relative pt-1">
                    <label className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#6B3FC0] bg-white">
                      Link do Google Drive ou URL da Assinatura
                    </label>
                    <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 px-3.5 focus-within:border-2 focus-within:border-[#6B3FC0]">
                      <Link2 className="w-[18px] h-[18px] text-[#6B3FC0] mr-2.5 shrink-0" />
                      <input
                        type="url"
                        value={sigDriveLink}
                        onChange={(e) => setSigDriveLink(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                        className="w-full bg-transparent text-sm text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <GoogleDrivePickerPanel
                    mode="drive"
                    accentColor="purple"
                    onSelectDataUrl={(dataUrl) => {
                      setDraftSignatureUrl(dataUrl);
                      setSignatureUrl(dataUrl);
                      setSigModalOpen(false);
                    }}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={clearSignature}
                  className="h-11 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>LIMPAR</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSignatureModal}
                  className="h-11 rounded-full bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>GUARDAR ASSINATURA</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: FOTO LINK / GOOGLE DRIVE SOURCE */}
      {photoSourceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[28px] bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-[#FDF8EA]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#9F7A28] text-white flex items-center justify-center shrink-0">
                  {photoSourceTab === 'FOTO' ? (
                    <ImageIcon className="w-5 h-5" />
                  ) : (
                    <HardDrive className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F2A56]">
                    {photoSourceTab === 'FOTO'
                      ? 'Foto / Link de Imagem'
                      : 'Google Drive — Retrato Oficial'}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Cole um link direto ou aceda ao Google Drive
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPhotoSourceModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoSourceTab('FOTO')}
                  className={`h-9 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    photoSourceTab === 'FOTO'
                      ? 'bg-[#9F7A28] text-white'
                      : 'bg-[#FDF8EA] text-[#694B06]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Foto / Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoSourceTab('DRIVE')}
                  className={`h-9 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    photoSourceTab === 'DRIVE'
                      ? 'bg-[#1A56DB] text-white'
                      : 'bg-[#EEF4FC] text-[#0F2A56]'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Google Drive</span>
                </button>
              </div>

              <div className="group relative pt-1">
                <label className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-white">
                  {photoSourceTab === 'FOTO'
                    ? 'Link da Fotografia (URL / Google Photos)'
                    : 'Link de Ficheiro no Google Drive'}
                </label>
                <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 px-3.5 focus-within:border-2 focus-within:border-[#1A56DB]">
                  <Link2 className="w-[18px] h-[18px] text-[#1A56DB] mr-2.5 shrink-0" />
                  <input
                    type="url"
                    value={photoLinkInput}
                    onChange={(e) => setPhotoLinkInput(e.target.value)}
                    placeholder={
                      photoSourceTab === 'FOTO'
                        ? 'https://.../foto-agente.jpg'
                        : 'https://drive.google.com/file/d/...'
                    }
                    className="w-full bg-transparent text-sm text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {photoLinkError && (
                <p className="text-xs text-rose-600 font-medium">{photoLinkError}</p>
              )}

              <GoogleDrivePickerPanel
                mode={photoSourceTab === 'FOTO' ? 'photos' : 'drive'}
                accentColor="blue"
                onSelectDataUrl={async (dataUrl) => {
                  setPhotoSourceModalOpen(false);
                  setProcessingPhoto(true);
                  const cleaned = await applyStudioBackgroundCleanup(dataUrl);
                  setPhotoUrl(cleaned);
                  setProcessingPhoto(false);
                }}
              />

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPhotoSourceModalOpen(false)}
                  className="px-4 h-10 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleApplyPhotoLink}
                  className="px-5 h-10 rounded-full bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold cursor-pointer"
                >
                  Aplicar Link na Foto
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CÂMARA EM DIRETO (TELEFONE E COMPUTADOR) */}
      {cameraModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-[#FDF8EA]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#9F7A28] text-white flex items-center justify-center shrink-0">
                  <Camera className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[#0F2A56]">
                    Fotografar Agente (3:4)
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Enquadre o rosto dentro da guia biométrica
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCameraModal}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition cursor-pointer"
                aria-label="Fechar câmara"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              <div className="relative aspect-[3/4] max-h-[60vh] mx-auto rounded-2xl overflow-hidden bg-slate-900 border border-[#DFC99B] flex items-center justify-center">
                {cameraError ? (
                  <div className="p-5 text-center space-y-3">
                    <Camera className="w-10 h-10 text-amber-400 mx-auto" />
                    <p className="text-xs text-slate-200 leading-relaxed">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-[#F4CA4B] hover:bg-[#E5B832] text-[#091D40] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Abrir Câmara do Dispositivo</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={cameraVideoRef}
                      playsInline
                      muted
                      autoPlay
                      className={`w-full h-full object-cover ${
                        cameraFacing === 'user' ? '-scale-x-100' : ''
                      }`}
                    />
                    {!cameraReady && (
                      <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center gap-2 text-white">
                        <RefreshCw className="w-6 h-6 animate-spin text-[#F4CA4B]" />
                        <span className="text-xs font-semibold">A iniciar câmara...</span>
                      </div>
                    )}
                    {/* 3:4 Portrait Face Alignment Guide */}
                    <svg
                      viewBox="0 0 180 240"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 w-full h-full text-white/55"
                    >
                      <ellipse
                        cx="90"
                        cy="88"
                        rx="42"
                        ry="54"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeDasharray="6 4"
                      />
                      <path
                        d="M22 232 C28 170, 56 156, 90 156 C124 156, 152 170, 158 232"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeDasharray="6 4"
                      />
                    </svg>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCameraFacing((prev) => (prev === 'user' ? 'environment' : 'user'))
                  }
                  className="h-10 px-3.5 rounded-xl border border-[#DFC99B] bg-[#FAF6EC] hover:bg-[#F3EBD8] text-[#0F2A56] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  title="Alternar entre câmara frontal e traseira"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Trocar</span>
                </button>

                <button
                  type="button"
                  disabled={!cameraReady || !!cameraError}
                  onClick={() => void handleCaptureCameraPhoto()}
                  className={`flex-1 h-10 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition ${
                    cameraReady && !cameraError
                      ? 'bg-[#0F2A56] hover:bg-[#16386F] text-white cursor-pointer shadow-xs'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Camera className="w-4 h-4 text-[#F4CA4B]" />
                  <span>Fotografar</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                  title="Usar câmara nativa do telefone"
                >
                  Nativa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
