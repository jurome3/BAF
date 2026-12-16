import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookmarkCheck,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronsUp,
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
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  Agent,
  AgentStatus,
  BLOOD_TYPES,
  BloodType,
  DEPARTMENT_LABELS,
  DepartmentId,
  PATENTE_OPTIONS,
  RANK_TITLES_BY_CATEGORY,
  RankCategory,
} from '../types/dga';
import { GB_CREST_URL, OfficialDGACard } from './OfficialDGACard';
import {
  generateNextAgentCode,
  generateNextCardNumber,
  getAgentCode,
  getAgentPatente,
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

const DRAFT_STORAGE_KEY = 'baf_gw_agent_form_draft_v1';

async function applyStudioBackgroundCleanup(dataUrl: string): Promise<string> {
  return removePortraitBackgroundToPng(dataUrl);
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
  const [operationalRole, setOperationalRole] = useState(
    existingAgent?.operationalRole || savedDraft?.operationalRole || ''
  );
  const [postLocation, setPostLocation] = useState(
    existingAgent?.postLocation || savedDraft?.postLocation || 'Sede Central — Bissau'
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
  const [biNumber, setBiNumber] = useState(
    existingAgent?.biNumber || savedDraft?.biNumber || '000332892'
  );
  const [biIssueDate, setBiIssueDate] = useState(
    existingAgent?.biIssueDate || savedDraft?.biIssueDate || '2022-04-20'
  );
  const [department, setDepartment] = useState<DepartmentId>(
    existingAgent?.department || (savedDraft?.department as DepartmentId) || 'DIRECAO_GERAL'
  );
  const [rankCategory, setRankCategory] = useState<RankCategory>(
    existingAgent?.rankCategory ||
      (savedDraft?.rankCategory as RankCategory) ||
      'Verificadores e Fiscais'
  );
  const [rankTitle, setRankTitle] = useState(
    existingAgent?.rankTitle ||
      savedDraft?.rankTitle ||
      RANK_TITLES_BY_CATEGORY['Verificadores e Fiscais'][0]
  );
  const [patente, setPatente] = useState(
    existingAgent ? getAgentPatente(existingAgent) : savedDraft?.patente || '1º Sargento'
  );
  const [status, setStatus] = useState<AgentStatus>(existingAgent?.status || 'ATIVO');
  const [notes, setNotes] = useState(existingAgent?.notes || '');
  const [photoUrl, setPhotoUrl] = useState(existingAgent?.photoUrl || '');
  const [signatureUrl, setSignatureUrl] = useState(existingAgent?.signatureUrl || '');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState(false);

  // File upload refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sigUploadRef = useRef<HTMLInputElement | null>(null);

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
    const validTitles = RANK_TITLES_BY_CATEGORY[rankCategory];
    if (!validTitles.includes(rankTitle)) {
      setRankTitle(validTitles[0]);
    }
  }, [rankCategory]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth();
    return () => {
      unsubscribe();
    };
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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

  const previewAgent: Agent = {
    id: existingAgent?.id || 'preview-agent',
    cardNumber: cardNumber.trim().toUpperCase() || 'BAF-2026-0000',
    agentCode: agentCode.trim().toUpperCase() || 'F04629',
    fullName: fullName.trim() || 'NOME COMPLETO DO AGENTE',
    operationalRole: operationalRole.trim() || rankTitle,
    department,
    rankCategory,
    rankTitle,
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
    accessLevel:
      existingAgent?.accessLevel ||
      (rankCategory === 'Quadros Superiores'
        ? 'Nível I — Acesso Institucional'
        : 'Nível II — Operacional BAF'),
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
          operationalRole,
          postLocation,
          bloodType,
          issueDate,
          validUntil,
          biNumber,
          biIssueDate,
          department,
          rankCategory,
          rankTitle,
          patente,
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
    const saved: Agent = {
      id: existingAgent?.id || `dga-ag-${Date.now()}`,
      cardNumber: cardNumber.trim().toUpperCase(),
      agentCode: agentCode.trim().toUpperCase() || generateNextAgentCode(allAgents),
      fullName: fullName.trim(),
      operationalRole: operationalRole.trim() || 'Agente da Brigada de Acção Fiscal',
      department,
      rankCategory,
      rankTitle,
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
      nfcTagId:
        existingAgent?.nfcTagId ||
        `NFC-BAF-${Math.floor(1000 + Math.random() * 9000)}-${department.slice(0, 2)}`,
      accessLevel:
        existingAgent?.accessLevel ||
        (rankCategory === 'Quadros Superiores'
          ? 'Nível I — Acesso Institucional'
          : 'Nível II — Operacional BAF'),
      notes: isEditing ? notes.trim() : undefined,
      createdAt: existingAgent?.createdAt || now,
      updatedAt: now,
      missionHistory: existingAgent?.missionHistory || [
        {
          id: `m-${Date.now()}`,
          post: postLocation.trim() || 'Sede Central — Bissau',
          role: operationalRole.trim() || rankTitle,
          startDate: issueDate,
          status: 'EM_CURSO',
        },
      ],
      documents: existingAgent?.documents || [],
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
        <div className="bg-white/95 backdrop-blur-xl border-b border-slate-200/90 px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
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
              <p className="text-[11px] font-medium text-slate-500 truncate">
                BAF Guiné-Bissau / Gestão de Efetivo /{' '}
                <span className="text-[#0F2A56] font-semibold">
                  {isEditing ? 'Editar Registo' : 'Novo Registo'}
                </span>
              </p>
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2A56] leading-tight truncate">
                {isEditing ? 'Modificar Agente' : 'Novo Registo de Agente'}
              </h1>
              <p className="text-[11.5px] text-slate-500 hidden sm:block truncate">
                Brigada de Acção Fiscal (BAF) · Emissão e atualização de ficha oficial · Ministério
                das Finanças
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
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
              className="px-4 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Confirmar Alterações' : 'Guardar e Emitir Registo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLUMNS */}
          <div className="lg:col-span-8 space-y-6">
            {/* SECTION 1: Identificação e Dados Oficiais (Soft Ice-Blue Card) */}
            <div className="bg-[#F2F7FD] rounded-2xl border border-[#D4E2F3] p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D9E8FA] text-[#1A5BA8] flex items-center justify-center shrink-0">
                  <FileBadge className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Identificação e Dados Oficiais
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Informação impressa diretamente no cartão de identificação oficial da BAF.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* N.º de Cartão */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] rounded-xs bg-gradient-to-b from-[#F2F7FD] to-[#E7EFF9] group-focus-within:to-white">
                    N.º de Cartão *
                  </label>
                  <div className="flex items-center h-[52px] bg-[#E7EFF9] rounded-[12px] border border-[#79747E]/55 px-3.5 focus-within:bg-white focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Lock className="w-[18px] h-[18px] text-[#49454F] mr-2.5 shrink-0" />
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-bold text-[#0F2A56] focus:outline-none"
                    />
                    <span className="ml-2 w-5 h-5 rounded-full bg-[#1A56DB] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  </div>
                </div>

                {/* Código do Agente */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Código do Agente (Código/Code) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <KeyRound className="w-[18px] h-[18px] text-[#C81E2B] mr-2.5 shrink-0" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: F04629"
                      value={agentCode}
                      onChange={(e) => setAgentCode(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-extrabold text-[#C81E2B] uppercase focus:outline-none"
                    />
                  </div>
                </div>

                {/* Nome Completo (above Função Operacional) */}
                <div className="sm:col-span-2 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Nome Completo *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <User className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Malam Pereira dos Santos"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Função Operacional */}
                <div className="sm:col-span-2 group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Função Operacional *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Briefcase className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Verificador de Carga e Pauta Fiscal"
                      value={operationalRole}
                      onChange={(e) => setOperationalRole(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Data de Emissão (directly below Função Operacional) */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Data de Emissão *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-[18px] h-[18px] text-[#1A56DB] mr-2.5 shrink-0" />
                    <input
                      type="date"
                      required
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Validade do Cartão */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Validade do Cartão *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-[18px] h-[18px] text-[#1A56DB] mr-2.5 shrink-0" />
                    <input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Posto / Colocação */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Posto / Colocação
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <MapPin className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      placeholder="Ex.: Porto de Bissau"
                      value={postLocation}
                      onChange={(e) => setPostLocation(e.target.value)}
                      className="w-full bg-transparent text-[15px] font-medium text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Grupo Sanguíneo */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Grupo Sanguíneo
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Droplets className="w-[18px] h-[18px] text-[#C81E2B] mr-2.5 shrink-0" />
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value as BloodType)}
                      className="w-full bg-transparent font-mono text-sm font-bold text-[#C81E2B] focus:outline-none cursor-pointer"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* BI N.º */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    BI N.º (Identificação Civil) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <CreditCard className="w-[18px] h-[18px] text-[#49454F] group-focus-within:text-[#1A56DB] mr-2.5 shrink-0 transition-colors" />
                    <input
                      type="text"
                      placeholder="Ex.: 000332892"
                      value={biNumber}
                      onChange={(e) => setBiNumber(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-semibold text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Data de Emissão do BI */}
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#1A56DB] bg-gradient-to-b from-[#F2F7FD] to-white">
                    Data de Emissão do BI (Arquivo Civil GB) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#1A56DB] transition-colors">
                    <Calendar className="w-[18px] h-[18px] text-[#1A56DB] mr-2.5 shrink-0" />
                    <input
                      type="date"
                      value={biIssueDate}
                      onChange={(e) => setBiIssueDate(e.target.value)}
                      className="w-full bg-transparent font-mono text-sm font-medium text-[#1C1B1F] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Enquadramento Institucional (Soft Emerald-Mint Card) */}
            <div className="bg-[#EEF9F3] rounded-2xl border border-[#CBE7D6] p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D0EFE0] text-[#117A4B] flex items-center justify-center shrink-0">
                  <ChevronsUp className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Enquadramento Institucional
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Departamento de afetação e categoria militar na BAF.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#117A4B] bg-gradient-to-b from-[#EEF9F3] to-white">
                    Departamento *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#117A4B] transition-colors">
                    <ShieldCheck className="w-[18px] h-[18px] text-[#117A4B] mr-2.5 shrink-0" />
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as DepartmentId)}
                      className="w-full bg-transparent text-sm font-semibold text-[#1C1B1F] focus:outline-none cursor-pointer"
                    >
                      {(['DIRECAO_GERAL', 'FISCALIZACAO', 'FRONTEIRAS'] as DepartmentId[]).map(
                        (d) => (
                          <option key={d} value={d}>
                            {DEPARTMENT_LABELS[d]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#117A4B] bg-gradient-to-b from-[#EEF9F3] to-white">
                    Quadro / Grupo *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#117A4B] transition-colors">
                    <Users className="w-[18px] h-[18px] text-[#117A4B] mr-2.5 shrink-0" />
                    <select
                      value={rankCategory}
                      onChange={(e) => setRankCategory(e.target.value as RankCategory)}
                      className="w-full bg-transparent text-sm font-semibold text-[#1C1B1F] focus:outline-none cursor-pointer"
                    >
                      {(Object.keys(RANK_TITLES_BY_CATEGORY) as RankCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#117A4B] bg-gradient-to-b from-[#EEF9F3] to-white">
                    Categoria / Patente (Cartão) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#117A4B] transition-colors">
                    <Award className="w-[18px] h-[18px] text-[#117A4B] mr-2.5 shrink-0" />
                    <select
                      value={patente}
                      onChange={(e) => setPatente(e.target.value)}
                      className="w-full bg-transparent text-sm font-bold text-[#0F2A56] focus:outline-none cursor-pointer"
                    >
                      {PATENTE_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="group relative">
                  <label className="pointer-events-none absolute -top-2.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#117A4B] bg-gradient-to-b from-[#EEF9F3] to-white">
                    Função (Cargo no Cartão) *
                  </label>
                  <div className="flex items-center h-[52px] bg-white rounded-[12px] border border-[#79747E]/55 hover:border-[#1C1B1F] px-3.5 focus-within:border-2 focus-within:border-[#117A4B] transition-colors">
                    <Briefcase className="w-[18px] h-[18px] text-[#117A4B] mr-2.5 shrink-0" />
                    <select
                      value={rankTitle}
                      onChange={(e) => setRankTitle(e.target.value)}
                      className="w-full bg-transparent text-sm font-bold text-[#0F2A56] focus:outline-none cursor-pointer"
                    >
                      {RANK_TITLES_BY_CATEGORY[rankCategory].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 3: Assinatura Digital (Soft Lavender Card — Format from reference, Light BAF M3 Design) */}
            <div className="bg-[#F6F3FC] rounded-2xl border border-[#E1D8F4] p-5 sm:p-6 shadow-xs space-y-4">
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

            {/* SECTION 4: Estado Operacional & Arquivo (Edit Mode) */}
            {isEditing && (
              <div className="bg-[#FFF9EC] rounded-2xl border border-[#EFE0BA] p-5 sm:p-6 shadow-xs space-y-4">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Estado Operacional & Arquivo
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Defina a situação administrativa atual do agente no sistema.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {(['ATIVO', 'RESERVA', 'FALECIDO'] as AgentStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        status === st
                          ? st === 'ATIVO'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'RESERVA'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-[#E6D6AE] hover:bg-amber-50'
                      }`}
                    >
                      {st === 'ATIVO' ? 'Ativo' : st === 'RESERVA' ? 'Reserva' : 'Falecido'}
                    </button>
                  ))}
                </div>

                <div className="group relative pt-1">
                  <label className="pointer-events-none absolute -top-1.5 left-3 z-10 px-1.5 text-xs font-medium text-[#49454F] group-focus-within:text-[#B8860B] bg-gradient-to-b from-[#FFF9EC] to-white">
                    Observações do Dossier
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Registe notas administrativas ou de transferência..."
                    className="w-full px-3.5 py-3 rounded-[12px] bg-white border border-[#79747E]/55 hover:border-[#1C1B1F] text-sm text-[#1C1B1F] placeholder:text-slate-400 focus:border-2 focus:border-[#B8860B] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}
          </div>

          {/* RIGHT 4 COLUMNS (Sticky Portrait + Live Card Summary) */}
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
            {/* CARD A: Fotografia Oficial (Warm Gold-Ivory Card) */}
            <div className="bg-[#FDF8EA] rounded-2xl border border-[#EDE0BA] p-5 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F8E9BE] text-[#A87508] flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F2A56]">
                    Fotografia Oficial
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">Captura biométrica com recorte</p>
                </div>
              </div>

              {/* 3:4 Portrait Frame with Click-to-File & Bottom Foto/Drive Controls */}
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label="Selecionar fotografia do ficheiro"
                className="relative aspect-[3/4] max-w-[260px] mx-auto rounded-2xl overflow-hidden bg-[#F7F1DF] border border-[#E3D3A4] cursor-pointer hover:border-[#B8860B] transition"
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Pré-visualização biométrica"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="relative w-full h-full flex flex-col items-center justify-center p-5 pb-12 text-center">
                    {/* Corner Framing Brackets */}
                    <span className="absolute top-3.5 left-3.5 w-5 h-5 border-t-2 border-l-2 border-[#C5AF78] rounded-tl-md" />
                    <span className="absolute top-3.5 right-3.5 w-5 h-5 border-t-2 border-r-2 border-[#C5AF78] rounded-tr-md" />
                    <span className="absolute bottom-12 left-3.5 w-5 h-5 border-b-2 border-l-2 border-[#C5AF78] rounded-bl-md" />
                    <span className="absolute bottom-12 right-3.5 w-5 h-5 border-b-2 border-r-2 border-[#C5AF78] rounded-br-md" />

                    {/* Dashed Silhouette Guide */}
                    <svg
                      viewBox="0 0 180 220"
                      aria-hidden="true"
                      className="w-34 h-40 text-[#C2AE7D] opacity-75"
                    >
                      <circle
                        cx="90"
                        cy="72"
                        r="36"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                      />
                      <path
                        d="M28 205 C32 148, 60 132, 90 132 C120 132, 148 148, 152 205"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                      />
                    </svg>

                    <div className="absolute inset-0 pb-10 flex flex-col items-center justify-center px-6">
                      <div className="w-8 h-8 rounded-lg bg-[#9F7A28] text-white flex items-center justify-center mb-2 shadow-2xs">
                        <Camera className="w-4 h-4" />
                      </div>
                      <p className="text-[11.5px] font-semibold text-[#7A6127] leading-snug">
                        Retrato oficial 3:4
                        <br />
                        do agente
                      </p>
                      <span className="mt-1 text-[10px] font-medium text-[#8B7133]">
                        Clique para abrir ficheiro
                      </span>
                    </div>
                  </div>
                )}

                {/* Marked Zone Bottom Strip: Foto & Drive */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute inset-x-2.5 bottom-2.5 z-20 grid grid-cols-2 gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => openPhotoSourceModal('FOTO')}
                    className="h-8 rounded-xl bg-white/95 hover:bg-white border border-[#DEC98C] text-[#694B06] text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#A87508]" />
                    <span>Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPhotoSourceModal('DRIVE')}
                    className="h-8 rounded-xl bg-white/95 hover:bg-white border border-[#DEC98C] text-[#0F2A56] text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5 text-[#1A56DB]" />
                    <span>Drive</span>
                  </button>
                </div>

                {processingPhoto && (
                  <div className="absolute inset-0 z-30 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center gap-2">
                    <RefreshCw className="w-6 h-6 text-[#0F2A56] animate-spin" />
                    <span className="text-xs font-semibold text-[#0F2A56]">
                      A ajustar recorte e fundo...
                    </span>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
            </div>

            {/* CARD B: Resumo do Cartão (Pré-visualização em Tempo Real — Official Card Model) */}
            <div className="bg-[#FDF2F3] rounded-2xl border border-[#F3D2D6] p-5 shadow-xs space-y-4">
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
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 px-4 sm:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 hidden sm:block">
            Campos obrigatórios marcados com <span className="text-[#C81E2B] font-bold">*</span>{' '}
            • Sistema Integrado <strong className="text-[#0F2A56]">BAF</strong>
          </p>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
            >
              Cancelar
            </button>
            {!isEditing && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded-xl border border-[#C6D5EA] bg-[#EEF4FC] hover:bg-[#E1ECFA] text-xs sm:text-sm font-bold text-[#0F2A56] transition cursor-pointer"
              >
                {draftFeedback ? 'Rascunho Guardado' : 'Guardar Rascunho'}
              </button>
            )}
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isEditing ? 'Confirmar' : 'Guardar e Emitir Registo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL: ASSINATURA DO TITULAR (Format matching reference, Light BAF M3 Design) */}
      {sigModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[28px] bg-white border border-slate-200 shadow-2xl overflow-hidden">
            {/* Modal Header */}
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
              {/* 3 Mode Pill Tabs */}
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

              {/* Modal Footer Buttons */}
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
    </form>
  );
};
