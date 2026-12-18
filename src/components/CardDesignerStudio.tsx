import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Move,
  Printer,
  RotateCcw,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  CardElementId,
  CardFontFamily,
  CardMember,
  CardPrintSide,
  CardStudioConfig,
} from '../types/cardStudio';
import {
  CARD_ELEMENT_LABELS,
  createDefaultCardStudioConfig,
} from '../utils/cardStudioStore';
import { MemberCard } from './MemberCard';
import { CARD_BG_WAVES_URL, GB_CREST_URL } from '../utils/cardAssets';

interface CardDesignerStudioProps {
  sampleMember: CardMember;
  config: CardStudioConfig;
  onChangeConfig: (next: CardStudioConfig) => void;
  onOpenPrintStudio: () => void;
}

const ELEMENT_VISIBILITY_MAP: Record<CardElementId, keyof CardStudioConfig> = {
  logo: 'showLogo',
  orgName: 'showOrgName',
  orgSubtitle: 'showOrgSubtitle',
  photo: 'showPhoto',
  fullName: 'showFullName',
  idNumber: 'showIdNumber',
  category: 'showCategory',
  rankTitle: 'showRankTitle',
  validity: 'showValidity',
  qrCode: 'showQrCode',
  holderSignature: 'showHolderSignature',
  presidentSignature: 'showPresidentSignature',
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Erro ao ler ficheiro.'));
    reader.readAsDataURL(file);
  });
}

export const CardDesignerStudio: React.FC<CardDesignerStudioProps> = ({
  sampleMember,
  config,
  onChangeConfig,
  onOpenPrintStudio,
}) => {
  const [selectedElementId, setSelectedElementId] = useState<CardElementId>('fullName');
  const [previewSide, setPreviewSide] = useState<CardPrintSide>('front');
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'elements' | 'backgrounds' | 'calibration'>('elements');

  const selectedEl = config.elements[selectedElementId];
  const visibilityKey = ELEMENT_VISIBILITY_MAP[selectedElementId];
  const isElementVisible = Boolean(config[visibilityKey]);

  const updateElement = (
    id: CardElementId,
    patch: Partial<CardStudioConfig['elements'][CardElementId]>
  ) => {
    onChangeConfig({
      ...config,
      elements: {
        ...config.elements,
        [id]: {
          ...config.elements[id],
          ...patch,
        },
      },
    });
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'frontBg' | 'backBg' | 'logoUrl' | 'presidentSignatureUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      onChangeConfig({ ...config, [field]: dataUrl });
    } catch {
      // Ignore read errors
    }
    e.target.value = '';
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Studio Top Bar */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F2A56] text-[#F4CA4B] flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
              Designer &amp; Calibração CR-80 (Estilo Zebra CardStudio)
            </h3>
            <p className="text-xs text-slate-500">
              Arraste os elementos no cartão ou ajuste coordenadas exatas (85.6mm × 53.98mm)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onChangeConfig(createDefaultCardStudioConfig())}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Repor Padrão</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrintStudio}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#F4CA4B]" />
            <span>Abrir PrintStudio</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left/Top: Interactive CR-80 Canvas Preview */}
        <div className="lg:col-span-7 bg-[#EEF2F7] p-4 sm:p-6 flex flex-col items-center justify-center gap-4 border-b lg:border-b-0 lg:border-r border-slate-200/80">
          <div className="w-full flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              {(
                [
                  { id: 'front', label: 'Frente' },
                  { id: 'back', label: 'Verso' },
                  { id: 'both', label: 'Ambos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreviewSide(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    previewSide === opt.id
                      ? 'bg-[#0F2A56] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowGuides((g) => !g)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                showGuides
                  ? 'bg-cyan-50 border-cyan-300 text-cyan-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Guias 2mm</span>
            </button>
          </div>

          <div className="w-full max-w-[380px] py-2 flex justify-center">
            <MemberCard
              member={sampleMember}
              config={config}
              side={previewSide}
              fitContainer
              showPrintGuides={showGuides}
              editable={previewSide !== 'back'}
              selectedElementId={selectedElementId}
              onSelectElement={setSelectedElementId}
              onUpdateElementPosition={(id, left, top) => updateElement(id, { left, top })}
            />
          </div>

          <p className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5 text-cyan-700" />
            <span>
              CR-80 85.6mm × 53.98mm · Raio 3.18mm · Offset Hardware: X={config.offsetXmm}mm, Y=
              {config.offsetYmm}mm
            </span>
          </p>
        </div>

        {/* Right: Zebra CardStudio Inspector Tabs */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70">
            {(
              [
                { id: 'elements', label: 'Elementos' },
                { id: 'backgrounds', label: 'Fundos & Logos' },
                { id: 'calibration', label: 'Calibração PVC' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#0F2A56] text-[#0F2A56] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[540px]">
            {activeTab === 'elements' && (
              <>
                {/* Element Selector Chips */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Selecionar Campo / Camada
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(CARD_ELEMENT_LABELS) as CardElementId[]).map((id) => {
                      const vis = Boolean(config[ELEMENT_VISIBILITY_MAP[id]]);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedElementId(id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                            selectedElementId === id
                              ? 'bg-[#0F2A56] border-[#0F2A56] text-white'
                              : vis
                              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                          }`}
                        >
                          {CARD_ELEMENT_LABELS[id]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Element Inspector */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {CARD_ELEMENT_LABELS[selectedElementId]}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          [visibilityKey]: !isElementVisible,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                        isElementVisible
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-100 border-slate-300 text-slate-500'
                      }`}
                    >
                      {isElementVisible ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Visível</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Oculto</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* X / Y Coordinates */}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Posição X (left px)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={320}
                        value={selectedEl.left}
                        onChange={(e) =>
                          updateElement(selectedElementId, {
                            left: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-800"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Posição Y (top px)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={selectedEl.top}
                        onChange={(e) =>
                          updateElement(selectedElementId, {
                            top: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-800"
                      />
                    </label>
                  </div>

                  {/* Width / Height / FontSize */}
                  <div className="grid grid-cols-3 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-semibold text-slate-600">Largura px</span>
                      <input
                        type="number"
                        min={12}
                        max={320}
                        value={selectedEl.width || 100}
                        onChange={(e) =>
                          updateElement(selectedElementId, {
                            width: Math.max(12, Number(e.target.value) || 12),
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-800"
                      />
                    </label>

                    {selectedEl.height !== undefined && (
                      <label className="block space-y-1">
                        <span className="text-[10.5px] font-semibold text-slate-600">
                          Altura px
                        </span>
                        <input
                          type="number"
                          min={10}
                          max={200}
                          value={selectedEl.height}
                          onChange={(e) =>
                            updateElement(selectedElementId, {
                              height: Math.max(10, Number(e.target.value) || 10),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-800"
                        />
                      </label>
                    )}

                    {selectedEl.fontSize !== undefined && (
                      <label className="block space-y-1">
                        <span className="text-[10.5px] font-semibold text-slate-600">
                          Fonte px
                        </span>
                        <input
                          type="number"
                          step={0.5}
                          min={4}
                          max={24}
                          value={selectedEl.fontSize}
                          onChange={(e) =>
                            updateElement(selectedElementId, {
                              fontSize: Math.max(4, Number(e.target.value) || 6),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-800"
                        />
                      </label>
                    )}
                  </div>

                  {/* Font Family & Color */}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">Tipografia</span>
                      <select
                        value={selectedEl.fontFamily}
                        onChange={(e) =>
                          updateElement(selectedElementId, {
                            fontFamily: e.target.value as CardFontFamily,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                      >
                        <option value="display">Plus Jakarta Sans</option>
                        <option value="sans">DM Sans</option>
                        <option value="mono">JetBrains Mono</option>
                        <option value="signature">Dancing Script</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">Cor</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={selectedEl.color}
                          onChange={(e) =>
                            updateElement(selectedElementId, { color: e.target.value })
                          }
                          className="w-9 h-8 rounded-lg border border-slate-200 bg-white cursor-pointer"
                        />
                        <span className="font-mono text-[11px] text-slate-600 uppercase">
                          {selectedEl.color}
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'backgrounds' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer flex flex-col items-center gap-1.5 text-center">
                    <ImageIcon className="w-5 h-5 text-[#0F2A56]" />
                    <span className="text-xs font-bold text-slate-800">Fundo Frente</span>
                    <span className="text-[10.5px] text-slate-500">PNG/JPG/WEBP (100%×100%)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e, 'frontBg')}
                      className="hidden"
                    />
                  </label>

                  <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer flex flex-col items-center gap-1.5 text-center">
                    <ImageIcon className="w-5 h-5 text-[#0F2A56]" />
                    <span className="text-xs font-bold text-slate-800">Fundo Verso</span>
                    <span className="text-[10.5px] text-slate-500">PNG/JPG/WEBP (100%×100%)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e, 'backBg')}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        frontBg: CARD_BG_WAVES_URL,
                        backBg: CARD_BG_WAVES_URL,
                        showOfficialOverlay: true,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    Fundo Guilhoché BAF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        frontBg: '',
                        backBg: '',
                        showOfficialOverlay: false,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    Limpar Fundos (PVC Branco)
                  </button>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-slate-600">
                      Nome da Organização
                    </span>
                    <input
                      type="text"
                      value={config.orgName}
                      onChange={(e) => onChangeConfig({ ...config, orgName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-slate-600">Subtítulo</span>
                    <input
                      type="text"
                      value={config.orgSubtitle}
                      onChange={(e) => onChangeConfig({ ...config, orgSubtitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Alterar Logótipo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleImageUpload(e, 'logoUrl')}
                        className="hidden"
                      />
                    </label>
                    <label className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Assinatura Cmdte.</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleImageUpload(e, 'presidentSignatureUrl')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {config.logoUrl !== GB_CREST_URL && (
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ ...config, logoUrl: GB_CREST_URL })}
                      className="text-[11px] font-semibold text-[#0F2A56] underline cursor-pointer"
                    >
                      Restaurar Brasão da República da Guiné-Bissau
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'calibration' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ajuste fino de alinhamento físico para impressoras térmicas Zebra ZC100/ZC300
                  (deslocamento global em milímetros).
                </p>

                <div className="space-y-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Deslocamento Horizontal (X)</span>
                      <span className="font-mono text-[#0F2A56]">{config.offsetXmm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={5}
                      step={0.2}
                      value={config.offsetXmm}
                      onChange={(e) =>
                        onChangeConfig({ ...config, offsetXmm: Number(e.target.value) })
                      }
                      className="w-full accent-[#0F2A56]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Deslocamento Vertical (Y)</span>
                      <span className="font-mono text-[#0F2A56]">{config.offsetYmm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={5}
                      step={0.2}
                      value={config.offsetYmm}
                      onChange={(e) =>
                        onChangeConfig({ ...config, offsetYmm: Number(e.target.value) })
                      }
                      className="w-full accent-[#0F2A56]"
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                    <span>Cabeçalho Vetorial Oficial BAF</span>
                    <input
                      type="checkbox"
                      checked={config.showOfficialOverlay}
                      onChange={(e) =>
                        onChangeConfig({ ...config, showOfficialOverlay: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#0F2A56]"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                    <span>Carimbo Oficial do Comandante</span>
                    <input
                      type="checkbox"
                      checked={config.showCommanderStamp}
                      onChange={(e) =>
                        onChangeConfig({ ...config, showCommanderStamp: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#0F2A56]"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                    <span>Faixa Tricolor Inferior</span>
                    <input
                      type="checkbox"
                      checked={config.showTriColorStripe}
                      onChange={(e) =>
                        onChangeConfig({ ...config, showTriColorStripe: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#0F2A56]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CardDesignerStudio;
