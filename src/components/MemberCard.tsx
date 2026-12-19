import React, { useEffect, useId, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CR80_BASE_HEIGHT_PX,
  CR80_BASE_WIDTH_PX,
  CR80_HEIGHT_MM,
  CR80_RADIUS_MM,
  CR80_WIDTH_MM,
  CardElementId,
  CardMember,
  CardPrintSide,
  CardStudioConfig,
} from '../types/cardStudio';
import {
  CARD_FONT_STACKS,
  createDefaultCardStudioConfig,
  normalizeInkColor,
} from '../utils/cardStudioStore';
import { removePortraitBackgroundToPng, trimSignatureToInkBox } from '../utils/transparentPortrait';
import {
  CARD_BG_ROSETTE_URL,
  CARD_LAYER_OPACITY,
  CARD_SEAL_URL,
  COMMANDER_STAMP_URL,
} from '../utils/cardAssets';

export interface MemberCardProps {
  member: CardMember;
  config?: CardStudioConfig;
  side?: CardPrintSide;
  fitContainer?: boolean;
  className?: string;
  showPrintGuides?: boolean;
  editable?: boolean;
  selectedElementId?: CardElementId | null;
  onSelectElement?: (id: CardElementId) => void;
  onUpdateElementPosition?: (id: CardElementId, left: number, top: number) => void;
}

const DEFAULT_CONFIG = createDefaultCardStudioConfig();

const MemberCardComponent: React.FC<MemberCardProps> = ({
  member,
  config = DEFAULT_CONFIG,
  side = 'both',
  fitContainer = false,
  className = '',
  showPrintGuides = false,
  editable = false,
  selectedElementId = null,
  onSelectElement,
  onUpdateElementPosition,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const greenSlashId = `cr80GreenSlash-${uid}`;
  const sealGradId = `cr80SealGrad-${uid}`;
  const sealTopArcId = `cr80SealTopArc-${uid}`;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const frontCardRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(CR80_BASE_WIDTH_PX);
  const [transparentPhoto, setTransparentPhoto] = useState<string>(member.photoUrl || '');
  const [trimmedHolderSig, setTrimmedHolderSig] = useState<string>(
    member.holderSignatureUrl || ''
  );

  // Measure outer container width via ResizeObserver for mobile CR-80 scaling
  useEffect(() => {
    if (!fitContainer) return;
    const node = wrapperRef.current;
    if (!node) return;

    const updateSize = () => {
      const w = node.getBoundingClientRect().width;
      if (w > 0) setAvailableWidth(w);
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          if (w > 0) setAvailableWidth(w);
        }
      });
      observer.observe(node);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [fitContainer]);

  // Transparent background cutout for portrait
  useEffect(() => {
    let active = true;
    if (!member.photoUrl) {
      setTransparentPhoto('');
      return;
    }
    setTransparentPhoto(member.photoUrl);
    if (member.photoUrl.startsWith('/assets/portraits/')) {
      return;
    }
    removePortraitBackgroundToPng(member.photoUrl)
      .then((cutout) => {
        if (active && cutout) setTransparentPhoto(cutout);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [member.photoUrl]);

  // Clean transparent ink trim for digital signature
  useEffect(() => {
    let active = true;
    if (!member.holderSignatureUrl) {
      setTrimmedHolderSig('');
      return;
    }
    setTrimmedHolderSig(member.holderSignatureUrl);
    trimSignatureToInkBox(member.holderSignatureUrl)
      .then((trimmed) => {
        if (active && trimmed) setTrimmedHolderSig(trimmed);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [member.holderSignatureUrl]);

  const shouldScale = fitContainer && availableWidth > 0 && availableWidth < CR80_BASE_WIDTH_PX;
  const scale = shouldScale ? availableWidth / CR80_BASE_WIDTH_PX : 1;
  const faceGapPx = 14;
  const baseHeight =
    side === 'both' ? CR80_BASE_HEIGHT_PX * 2 + faceGapPx : CR80_BASE_HEIGHT_PX;
  const reservedHeight = shouldScale ? Math.ceil(baseHeight * scale) : undefined;

  const isDeceased = member.status === 'FALECIDO';
  const verifyUrl =
    member.verifyUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}/?verify=${encodeURIComponent(member.id)}`
      : `https://baf.gw/?verify=${encodeURIComponent(member.id)}`);

  // Pointer drag support for Zebra CardStudio calibration editor
  const startElementDrag = (
    e: React.PointerEvent<HTMLElement>,
    elementId: CardElementId
  ) => {
    if (!editable) return;
    e.stopPropagation();
    onSelectElement?.(elementId);

    if (!onUpdateElementPosition || !frontCardRef.current) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const el = config.elements[elementId];
    const origLeft = el.left;
    const origTop = el.top;
    const rect = frontCardRef.current.getBoundingClientRect();
    const pxPerScreenPx = rect.width > 0 ? CR80_BASE_WIDTH_PX / rect.width : 1;

    const onMove = (moveEvent: PointerEvent) => {
      const dx = (moveEvent.clientX - startX) * pxPerScreenPx;
      const dy = (moveEvent.clientY - startY) * pxPerScreenPx;
      const nextLeft = Math.round(Math.max(0, Math.min(310, origLeft + dx)));
      const nextTop = Math.round(Math.max(0, Math.min(195, origTop + dy)));
      onUpdateElementPosition(elementId, nextLeft, nextTop);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const getEditableClass = (id: CardElementId) => {
    if (!editable) return '';
    const isSelected = selectedElementId === id;
    return `cursor-move transition-shadow ${
      isSelected
        ? 'ring-2 ring-cyan-400 ring-offset-1 ring-offset-transparent rounded-xs shadow-sm z-40'
        : 'hover:ring-1 hover:ring-cyan-300/80 rounded-xs'
    }`;
  };

  const cardFaceBaseStyle: React.CSSProperties = {
    width: `${CR80_WIDTH_MM}mm`,
    height: `${CR80_HEIGHT_MM}mm`,
    printColorAdjust: 'exact',
    WebkitPrintColorAdjust: 'exact',
    breakInside: 'avoid',
    pageBreakInside: 'avoid',
    WebkitTextSizeAdjust: '100%',
    textSizeAdjust: '100%',
    textRendering: 'geometricPrecision',
  };

  const offsetStyle: React.CSSProperties =
    config.offsetXmm !== 0 || config.offsetYmm !== 0
      ? { transform: `translate(${config.offsetXmm}mm, ${config.offsetYmm}mm)` }
      : {};

  const el = config.elements;

  const renderFrontFace = (withPageBreakAfter: boolean) => (
    <div
      ref={frontCardRef}
      style={{
        ...cardFaceBaseStyle,
        backgroundColor: '#FFFFFF',
        ...(withPageBreakAfter ? { breakAfter: 'page', pageBreakAfter: 'always' } : {}),
      }}
      className={`cr80-card-face print-card-break relative overflow-hidden rounded-[3.18mm] bg-white select-none shadow-lg border border-slate-300/80 print:rounded-none print:shadow-none print:border-0 ${
        withPageBreakAfter ? 'cr80-page-break' : ''
      }`}
    >
      {/* Layer 1: Foreground <img> with pre-calibrated contrast so browser print stays crisp without CSS filters */}
      {config.frontBg && (
        <img
          src={config.frontBg}
          alt=""
          aria-hidden="true"
          style={{
            objectFit: 'fill',
            objectPosition: 'center',
            opacity: CARD_LAYER_OPACITY.waves,
            filter: 'contrast(1.22) saturate(1.28)',
          }}
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
        />
      )}

      {/* Layer 2: Guilloché Rosette + Central BAF Watermark */}
      {config.showOfficialOverlay && (
        <>
          <img
            src={CARD_BG_ROSETTE_URL}
            alt=""
            aria-hidden="true"
            style={{
              opacity: CARD_LAYER_OPACITY.rosette,
              filter: 'contrast(1.22) saturate(1.28)',
            }}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center z-0"
          />
          <div
            aria-hidden="true"
            style={{
              color: '#C7B48B',
            }}
            className="pointer-events-none select-none absolute left-[49.8%] top-[54.2%] -translate-x-1/2 -translate-y-1/2 z-0 font-display font-black tracking-[0.02em] text-[13.7px] leading-none"
          >
            BAF
          </div>
        </>
      )}

      {/* Official BAF Top Geometry Vector Header */}
      {config.showOfficialOverlay && (
        <svg
          viewBox="0 0 1170 162"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-0 w-full h-[24.9%] z-10"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={greenSlashId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#009E49" />
              <stop offset="100%" stopColor="#007D38" />
            </linearGradient>
          </defs>
          <rect x="315" y="28" width="855" height="65" fill="#061B44" />
          <rect x="300" y="93" width="685" height="7" fill="#D8111F" />
          <rect x="985" y="93" width="185" height="7" fill="#FCD116" />
          <polygon points="288,100 983,100 952,148 265,148" fill="#132C4B" />
          <polygon points="983,100 1170,100 1170,121 970,121" fill="#008E3B" />
          <polygon points="392,0 416,28 374,28" fill="#005E28" />
          <polygon points="362,0 395,0 296,162 263,162" fill={`url(#${greenSlashId})`} />
          <polygon points="0,0 362,0 263,162 0,162" fill="#D8111F" />
        </svg>
      )}

      {/* Calibration Offset Inner Layer */}
      <div className="absolute inset-0 z-20" style={offsetStyle}>
        {/* Print Safe Margin Guides (Non-print) */}
        {showPrintGuides && (
          <div
            aria-hidden="true"
            className="no-print pointer-events-none absolute inset-[2mm] border border-dashed border-cyan-500/70 rounded-[1.5mm] z-50"
          />
        )}

        {/* Institutional Lines inside Left Red Trapezoid below Coat of Arms */}
        {config.showOfficialOverlay && (
          <div className="pointer-events-none absolute left-[1.5px] top-[28.5px] w-[78px] text-center leading-none">
            <p className="card-black-bold text-[4.8px] tracking-[0.005em] text-white leading-[1.12] uppercase whitespace-nowrap">
              REPÚBLICA DA GUINÉ-BISSAU
            </p>
            <p className="card-black-bold text-[4.45px] tracking-[0.01em] text-white leading-[1.12] mt-[0.5px] uppercase whitespace-nowrap">
              MINISTÉRIO DAS FINANÇAS
            </p>
          </div>
        )}

        {/* 1. Dynamic Coat of Arms Logo */}
        {config.showLogo && config.logoUrl && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'logo')}
            style={{
              left: `${el.logo.left}px`,
              top: `${el.logo.top}px`,
              width: `${el.logo.width || 25.5}px`,
              height: `${el.logo.height || 20.5}px`,
            }}
            className={`absolute flex items-center justify-center ${getEditableClass('logo')}`}
          >
            <img
              src={config.logoUrl}
              alt="Brasão da República da Guiné-Bissau"
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {/* 2. Organization Name Centered Inside Upper Navy Bar */}
        {config.showOrgName && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'orgName')}
            style={{
              left: `${el.orgName.left}px`,
              top: `${el.orgName.top}px`,
              width: `${el.orgName.width || 217}px`,
              height: `${el.orgName.height || 20.5}px`,
              fontFamily: CARD_FONT_STACKS[el.orgName.fontFamily],
              fontSize: `${el.orgName.fontSize || 10.7}px`,
              color: el.orgName.color,
            }}
            className={`absolute flex items-center justify-center text-center font-extrabold uppercase tracking-[0.025em] leading-none whitespace-nowrap ${getEditableClass(
              'orgName'
            )}`}
          >
            {config.orgName}
          </div>
        )}

        {/* 3. Organization Subtitle Centered Inside Angled Sub-Banner */}
        {config.showOrgSubtitle && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'orgSubtitle')}
            style={{
              left: `${el.orgSubtitle.left}px`,
              top: `${el.orgSubtitle.top}px`,
              width: `${el.orgSubtitle.width || 173}px`,
              height: `${el.orgSubtitle.height || 15.2}px`,
              fontFamily: CARD_FONT_STACKS[el.orgSubtitle.fontFamily],
              fontSize: `${el.orgSubtitle.fontSize || 6.9}px`,
              color: el.orgSubtitle.color,
            }}
            className={`absolute flex items-center justify-center text-center font-extrabold uppercase tracking-[0.035em] leading-none whitespace-nowrap ${getEditableClass(
              'orgSubtitle'
            )}`}
          >
            {config.orgSubtitle}
          </div>
        )}

        {/* 3B. Top-Right Borderless Semi-Transparent Circular Mini Portrait */}
        {config.showOfficialOverlay && transparentPhoto && (
          <div className="pointer-events-none absolute top-[19.1%] right-[2.4%] w-[16px] h-[16px] rounded-full overflow-hidden bg-transparent">
            <img
              src={transparentPhoto}
              alt=""
              referrerPolicy="no-referrer"
              style={{ transform: 'scale(1.24)', transformOrigin: '50% 10%' }}
              className={`w-full h-full object-cover object-top opacity-65 ${
                isDeceased ? 'grayscale' : ''
              }`}
            />
          </div>
        )}

        {/* 4. Bilingual Document Title */}
        {config.showOfficialOverlay && (
          <div className="cr80-k-black pointer-events-none absolute left-[14.3px] top-[54.5px] leading-none text-black">
            <p className="font-display text-[8px] font-extrabold tracking-[-0.01em] text-black uppercase whitespace-nowrap">
              BILHETE DE IDENTIDADE PROFISSIONAL
            </p>
            <p className="font-display text-[5.48px] font-extrabold tracking-[0.01em] text-black uppercase mt-[0.8px]">
              PROFESSIONAL IDENTITY CARD
            </p>
          </div>
        )}

        {/* 5. ID / Card Number (Nº / NO.) */}
        {config.showIdNumber && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'idNumber')}
            style={{
              left: `${el.idNumber.left}px`,
              top: `${el.idNumber.top}px`,
              width: el.idNumber.width ? `${el.idNumber.width}px` : undefined,
              color: normalizeInkColor(el.idNumber.color),
            }}
            className={`cr80-k-black absolute flex items-baseline justify-end gap-[2.3px] leading-none ${getEditableClass(
              'idNumber'
            )}`}
          >
            <span className="cr80-k-black font-display text-[8px] font-extrabold whitespace-nowrap">
              Nº / NO.
            </span>
            <span
              style={{
                fontFamily: CARD_FONT_STACKS[el.idNumber.fontFamily],
                fontSize: `${el.idNumber.fontSize || 7.0}px`,
              }}
              className="cr80-k-black font-extrabold border-b-[0.65px] border-black pb-[0.4px] px-[0.8px] leading-none tabular-nums whitespace-nowrap"
            >
              {member.idNumber}
            </span>
          </div>
        )}

        {/* 6. Holder Portrait + Holographic Seal with Curved Typography + Código/Code */}
        {config.showPhoto && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'photo')}
            style={{
              left: `${el.photo.left}px`,
              top: `${el.photo.top}px`,
              width: `${el.photo.width || 59.7}px`,
            }}
            className={`absolute ${getEditableClass('photo')}`}
          >
            <div className="relative w-full" style={{ height: `${el.photo.height || 71.6}px` }}>
              <div
                style={{ borderRadius: '3px 3px 50% 50% / 3px 3px 4.5% 4.5%' }}
                className="relative w-full h-full overflow-hidden bg-transparent"
              >
                {transparentPhoto ? (
                  <img
                    src={transparentPhoto}
                    alt={member.fullName}
                    referrerPolicy="no-referrer"
                    style={{ transform: 'scale(1.26)', transformOrigin: '50% 10%' }}
                    className={`w-full h-full object-cover object-top ${
                      isDeceased ? 'grayscale contrast-110' : ''
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-200/70 font-display text-xs font-bold text-[#0F2A56]">
                    {member.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}

                {isDeceased && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="px-[2.6px] py-[0.8px] border-[0.65px] border-[#C81E2B] bg-white/85 text-[#C81E2B] font-display font-extrabold text-[4.2px] tracking-widest -rotate-12">
                      FALECIDO
                    </span>
                  </div>
                )}
              </div>

              {config.showOfficialOverlay && (
                <div
                  style={{ opacity: CARD_LAYER_OPACITY.photoSeal, bottom: '-20%', left: 'calc(-24% - 5pt)' }}
                  className="pointer-events-none absolute w-[124%] aspect-[286/289] z-10"
                  aria-hidden="true"
                >
                  <img
                    src={CARD_SEAL_URL}
                    alt=""
                    className="w-full h-full object-contain"
                  />
                  <svg viewBox="0 0 286 289" className="absolute inset-0 w-full h-full">
                    <defs>
                      <linearGradient id={sealGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#A94F48" />
                        <stop offset="50%" stopColor="#B0843C" />
                        <stop offset="100%" stopColor="#467C65" />
                      </linearGradient>
                      <path
                        id={sealTopArcId}
                        d="M 69.3 155.5 A 74.8 74.8 0 1 1 215.7 155.5"
                      />
                    </defs>
                    <text
                      fill={`url(#${sealGradId})`}
                      stroke="#3C2D22"
                      strokeWidth="0.65"
                      paintOrder="stroke fill"
                      fontSize="12.2"
                      fontWeight="800"
                      letterSpacing="1.25"
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                    >
                      <textPath href={`#${sealTopArcId}`} startOffset="50%" textAnchor="middle">
                        BRIGADA DE ACÇÃO FISCAL
                      </textPath>
                    </text>
                    <text
                      x="142.5"
                      y="146"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={`url(#${sealGradId})`}
                      fillOpacity="0.82"
                      stroke="#3C2D22"
                      strokeWidth="0.85"
                      strokeOpacity="0.72"
                      paintOrder="stroke fill"
                      fontSize="36"
                      fontWeight="900"
                      letterSpacing="4"
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                    >
                      BAF
                    </text>
                  </svg>
                </div>
              )}
            </div>

            {member.agentCode && (
              <div className="pointer-events-none relative z-20 mt-[2.4px] text-center leading-none">
                <p className="cr80-k-black card-black-bold text-[4.9px] text-black tracking-[0.01em]">
                  Código/Code
                </p>
                <p className="card-code-black-bold text-[6.5px] tracking-[0.05em] text-[#C81E2B] mt-[0.7px]">
                  {member.agentCode}
                </p>
              </div>
            )}
          </div>
        )}

        {/* 7. Full Name (Inline Black Bold, Borderless) */}
        {config.showFullName && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'fullName')}
            style={{
              left: `${el.fullName.left}px`,
              top: `${el.fullName.top}px`,
              width: el.fullName.width ? `${el.fullName.width}px` : undefined,
            }}
            className={`cr80-k-black absolute flex items-baseline gap-[2.1px] truncate ${getEditableClass(
              'fullName'
            )}`}
          >
            <span
              style={{ fontSize: `${el.fullName.fontSize || 5.75}px`, color: '#000000' }}
              className="cr80-k-black card-black-bold uppercase leading-tight shrink-0"
            >
              NOME / NAME:
            </span>
            <span
              style={{
                fontSize: `${el.fullName.fontSize || 5.75}px`,
                color: normalizeInkColor(el.fullName.color),
              }}
              className="cr80-k-black card-black-bold uppercase leading-tight truncate"
            >
              {member.fullName}
            </span>
          </div>
        )}

        {/* 8. Category (Patente — Inline Black Bold, Borderless) */}
        {config.showCategory && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'category')}
            style={{
              left: `${el.category.left}px`,
              top: `${el.category.top}px`,
              width: el.category.width ? `${el.category.width}px` : undefined,
            }}
            className={`cr80-k-black absolute flex items-baseline gap-[2.1px] truncate ${getEditableClass(
              'category'
            )}`}
          >
            <span
              style={{ fontSize: `${el.category.fontSize || 5.75}px`, color: '#000000' }}
              className="cr80-k-black card-black-bold uppercase leading-tight shrink-0"
            >
              CATEGORIA / CATEGORY:
            </span>
            <span
              style={{
                fontSize: `${el.category.fontSize || 5.75}px`,
                color: normalizeInkColor(el.category.color),
              }}
              className="cr80-k-black card-black-bold uppercase leading-tight truncate"
            >
              {member.category}
            </span>
          </div>
        )}

        {/* 9. Rank Title / Function (Inline Black Bold, Borderless) */}
        {config.showRankTitle && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'rankTitle')}
            style={{
              left: `${el.rankTitle.left}px`,
              top: `${el.rankTitle.top}px`,
              width: el.rankTitle.width ? `${el.rankTitle.width}px` : undefined,
            }}
            className={`cr80-k-black absolute flex items-baseline gap-[2.1px] truncate ${getEditableClass(
              'rankTitle'
            )}`}
          >
            <span
              style={{ fontSize: `${el.rankTitle.fontSize || 5.75}px`, color: '#000000' }}
              className="cr80-k-black card-black-bold uppercase leading-tight shrink-0"
            >
              FUNÇÃO / FUNCTION:
            </span>
            <span
              style={{
                fontSize: `${el.rankTitle.fontSize || 5.75}px`,
                color: normalizeInkColor(el.rankTitle.color),
              }}
              className="cr80-k-black card-black-bold uppercase leading-tight truncate"
            >
              {member.rankTitle || member.departmentLabel || '—'}
            </span>
          </div>
        )}

        {/* 10. Issue Date, Validity & Borderless Inline Civil ID Section */}
        {config.showValidity && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'validity')}
            style={{
              left: `${el.validity.left}px`,
              top: `${el.validity.top}px`,
              width: el.validity.width ? `${el.validity.width}px` : undefined,
            }}
            className={`cr80-k-black absolute space-y-[3.2px] ${getEditableClass('validity')}`}
          >
            <div className="grid grid-cols-[1.18fr_0.82fr] gap-[4px]">
              <div>
                <p className="cr80-k-black card-black-bold text-[5.55px] uppercase text-black leading-tight whitespace-nowrap">
                  DATA DE EMISSÃO / DATE OF ISSUE:
                </p>
                <p
                  style={{
                    fontSize: `${el.validity.fontSize || 5.75}px`,
                    color: normalizeInkColor(el.validity.color),
                  }}
                  className="cr80-k-black card-black-bold tabular-nums leading-tight mt-[0.5px]"
                >
                  {member.issueDate}
                </p>
              </div>
              <div>
                <p className="cr80-k-black card-black-bold text-[5.55px] uppercase text-black leading-tight whitespace-nowrap">
                  VÁLIDO ATÉ / VALID UNTIL:
                </p>
                <p
                  style={{
                    fontSize: `${el.validity.fontSize || 5.75}px`,
                    color: normalizeInkColor(el.validity.color),
                  }}
                  className="cr80-k-black card-black-bold tabular-nums leading-tight mt-[0.5px]"
                >
                  {member.validUntil}
                </p>
              </div>
            </div>

            <div className="space-y-[3.0px]">
              <div className="flex items-baseline gap-[2.1px] truncate">
                <span className="cr80-k-black card-black-bold text-[5.75px] uppercase text-black leading-tight shrink-0">
                  BI Nº / ID NO.:
                </span>
                <span className="cr80-k-black card-black-bold text-[5.75px] text-black tabular-nums leading-tight truncate">
                  {member.biNumber || '—'}
                </span>
              </div>
              <div className="flex items-baseline gap-[2.1px] truncate">
                <span className="cr80-k-black card-black-bold text-[5.75px] uppercase text-black leading-tight shrink-0">
                  EMISSÃO DO BI / DATE OF ISSUE:
                </span>
                <span className="cr80-k-black card-black-bold text-[5.75px] text-black tabular-nums leading-tight truncate">
                  {member.biIssueDate || '—'}
                </span>
              </div>
              <div className="pt-[0.5px] leading-[1.16]">
                <p className="cr80-k-black card-black-bold text-[5.1px] text-black uppercase tracking-[-0.015em]">
                  ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU
                </p>
                <p className="cr80-k-black card-black-bold text-[4.65px] text-black uppercase tracking-[-0.01em]">
                  CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 11. Holder Digital Signature */}
        {config.showHolderSignature && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'holderSignature')}
            style={{
              left: `${el.holderSignature.left}px`,
              top: `${el.holderSignature.top}px`,
              width: `${el.holderSignature.width || 112}px`,
              height: `${el.holderSignature.height || 23}px`,
            }}
            className={`cr80-k-black absolute flex flex-col justify-end ${getEditableClass(
              'holderSignature'
            )}`}
          >
            <p className="cr80-k-black card-black-bold text-[4.3px] tracking-[-0.025em] uppercase text-black leading-tight whitespace-nowrap">
              ASSINATURA DO TITULAR / HOLDER&apos;S SIGNATURE:
            </p>
            <div className="cr80-k-black flex-1 border-b-[0.7px] border-black flex items-end justify-center pb-[0.3px] overflow-visible bg-transparent">
              {trimmedHolderSig ? (
                <img
                  src={trimmedHolderSig}
                  alt="Assinatura do Titular"
                  className="max-h-full w-auto max-w-[94%] object-contain object-bottom bg-transparent"
                />
              ) : (
                <span
                  style={{
                    fontFamily: CARD_FONT_STACKS[el.holderSignature.fontFamily],
                    fontSize: `${el.holderSignature.fontSize || 9.8}px`,
                    color: normalizeInkColor(el.holderSignature.color),
                  }}
                  className="cr80-k-black leading-[0.82] text-center truncate"
                >
                  {member.fullName}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 12. Commander-General Signature */}
        {config.showPresidentSignature && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'presidentSignature')}
            style={{
              left: `${el.presidentSignature.left}px`,
              top: `${el.presidentSignature.top}px`,
              width: `${el.presidentSignature.width || 141}px`,
              height: `${el.presidentSignature.height || 23}px`,
            }}
            className={`cr80-k-black absolute flex flex-col justify-end ${getEditableClass(
              'presidentSignature'
            )}`}
          >
            <p className="cr80-k-black card-black-bold text-[4.3px] tracking-[-0.025em] uppercase text-black leading-tight whitespace-nowrap">
              ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:
            </p>
            <div className="cr80-k-black relative flex-1 border-b-[0.7px] border-black flex items-end justify-center pb-[0.5px] overflow-visible bg-transparent">
              {config.presidentSignatureUrl ? (
                <img
                  src={config.presidentSignatureUrl}
                  alt="Assinatura do Comandante-Geral"
                  className="max-h-full w-auto max-w-full object-contain object-bottom bg-transparent"
                />
              ) : (
                <span
                  style={{
                    fontFamily: CARD_FONT_STACKS[el.presidentSignature.fontFamily],
                    fontSize: `${el.presidentSignature.fontSize || 8.3}px`,
                    color: normalizeInkColor(el.presidentSignature.color),
                  }}
                  className="cr80-k-black leading-none truncate"
                >
                  O Comandante-Geral
                </span>
              )}
            </div>
          </div>
        )}

        {/* Official Commander Stamp Over Right Side of Commander Signature */}
        {config.showCommanderStamp && (
          <img
            src={COMMANDER_STAMP_URL}
            alt="Carimbo Oficial do Comandante-Geral"
            className="pointer-events-none absolute right-[24.5%] bottom-[2.2%] w-[28px] h-[28px] object-contain z-20 -rotate-6 opacity-100"
          />
        )}

        {/* 13. Official High-Contrast Scannable QR Code with White Quiet Zone */}
        {config.showQrCode && (
          <div
            onPointerDown={(e) => startElementDrag(e, 'qrCode')}
            style={{
              left: `${el.qrCode.left}px`,
              top: `${el.qrCode.top}px`,
              width: `${el.qrCode.width || 37.5}px`,
              height: `${el.qrCode.height || 37.5}px`,
            }}
            className={`absolute flex items-center justify-center bg-white rounded-[1.2px] p-[1px] ${getEditableClass(
              'qrCode'
            )}`}
          >
            <QRCodeSVG
              value={verifyUrl}
              size={Math.max(28, el.qrCode.width || 37.5)}
              bgColor="#FFFFFF"
              fgColor={normalizeInkColor(el.qrCode.color)}
              level="M"
              includeMargin
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        )}
      </div>

      {/* Bottom Guinea-Bissau Tri-Color Stripe */}
      {config.showTriColorStripe && (
        <svg
          viewBox="0 0 1170 16"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-[2.45%] z-30"
          aria-hidden="true"
        >
          <polygon points="0,0 382,0 370,16 0,16" fill="#E10E1B" />
          <polygon points="382,0 784,0 772,16 370,16" fill="#FCD116" />
          <polygon points="784,0 1170,0 1170,16 772,16" fill="#009E49" />
        </svg>
      )}
    </div>
  );

  const renderBackFace = () => (
    <div
      style={{
        ...cardFaceBaseStyle,
        backgroundColor: '#FFFFFF',
      }}
      className="cr80-card-face print-card-break relative overflow-hidden rounded-[3.18mm] bg-white select-none shadow-lg border border-slate-300/80 print:rounded-none print:shadow-none print:border-0"
    >
      {config.backBg && (
        <img
          src={config.backBg}
          alt=""
          aria-hidden="true"
          style={{
            objectFit: 'fill',
            objectPosition: 'center',
            opacity: CARD_LAYER_OPACITY.waves,
            filter: 'contrast(1.22) saturate(1.28)',
          }}
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
        />
      )}

      {config.showOfficialOverlay && (
        <>
          <img
            src={CARD_BG_ROSETTE_URL}
            alt=""
            aria-hidden="true"
            style={{
              opacity: CARD_LAYER_OPACITY.rosette,
              filter: 'contrast(1.22) saturate(1.28)',
            }}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center z-0"
          />
          <div
            aria-hidden="true"
            style={{
              color: '#C7B48B',
            }}
            className="pointer-events-none select-none absolute left-[49.8%] top-[54.2%] -translate-x-1/2 -translate-y-1/2 z-0 font-display font-black tracking-[0.02em] text-[13.7px] leading-none"
          >
            BAF
          </div>
        </>
      )}

      {/* Back Header SVG Geometry */}
      <svg
        viewBox="0 0 1170 172"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-full h-[24.6%] z-10"
        aria-hidden="true"
      >
        <rect x="396" y="26" width="774" height="8" fill="#D8111F" />
        <polygon points="396,34 1170,34 1170,156 320,156" fill="#0B2246" />
        <polygon points="315,156 1170,156 1170,164 310,164" fill="#008E3B" />
        <polygon points="310,164 1170,164 1170,172 305,172" fill="#FCD116" />
        <polygon points="392,0 440,26 376,26" fill="#9E0B16" />
        <polygon points="412,0 431,0 323,172 304,172" fill="#FCD116" />
        <polygon points="392,0 412,0 304,172 285,172" fill="#008E3B" />
        <polygon points="0,0 392,0 285,172 0,172" fill="#D8111F" />
      </svg>

      <div className="absolute inset-0 z-20" style={offsetStyle}>
        {showPrintGuides && (
          <div
            aria-hidden="true"
            className="no-print pointer-events-none absolute inset-[2mm] border border-dashed border-cyan-500/70 rounded-[1.5mm] z-50"
          />
        )}

        {/* Left Trapezoid Coat of Arms */}
        <div className="absolute top-0 left-0 w-[27.6%] h-[24.6%] flex flex-col items-center justify-center px-1 text-center">
          {config.showLogo && config.logoUrl && (
            <img
              src={config.logoUrl}
              alt="Brasão da República da Guiné-Bissau"
              className="w-[24.4px] h-[19.5px] object-contain"
            />
          )}
          <p className="card-black-bold text-[4.8px] tracking-[0.005em] text-white leading-[1.12] mt-[0.8px] uppercase whitespace-nowrap">
            REPÚBLICA DA GUINÉ-BISSAU
          </p>
          <p className="card-black-bold text-[4.45px] tracking-[0.01em] text-white leading-[1.12] uppercase whitespace-nowrap">
            MINISTÉRIO DAS FINANÇAS
          </p>
        </div>

        {/* Right Navy Bar Header Title */}
        <div className="absolute top-[5.6%] left-[34.5%] right-[3.5%] h-[16%] flex flex-col justify-center">
          <h2 className="font-display text-[9.3px] font-extrabold tracking-[0.01em] text-white uppercase leading-none whitespace-nowrap">
            {config.backTitle}
          </h2>
          <p className="font-display text-[6.5px] font-bold tracking-[0.03em] text-[#F4CA4B] uppercase leading-none mt-[2.1px] whitespace-nowrap">
            {config.backSubtitle}
          </p>
        </div>

        {/* Prerogatives & Duties Content (Pure #000000 K-Resin Black + Clear Background Seals) */}
        <div
          style={{ color: '#000000' }}
          className="cr80-k-black absolute top-[24.8%] bottom-[2.7%] left-[7px] right-[7px] flex flex-col justify-center overflow-hidden text-black"
        >
          <div className="text-justify">
            <p className="cr80-k-black font-display text-[4.75px] italic font-extrabold text-black leading-[1.16] mb-[1.3px] text-justify">
              O Agente portador deste bilhete de identidade goza das seguintes prerrogativas:
            </p>
            <div className="cr80-k-black space-y-[1.1px] font-display text-[4.9px] font-bold leading-[1.16] text-black text-justify">
              <p>
                <strong className="font-black">1º</strong> - É dispensado de licença de uso e
                porte de arma e não é responsável pelas consequências que resultem de uso legítimo
                que fizer dela, em protecção dos interesses da fazenda nacional ou em defesa própria
                no exercício das suas funções.
              </p>
              <p>
                <strong className="font-black">2º</strong> - Pode prender em flagrante delito,
                tanto os indivíduos que o ultragem no exercício das suas funções como os
                delinquentes que devem legalmente ser capturados por tactos puníveis pelas leis
                fiscais, conduzindo-os imediatamente à presença da respectiva autoridade aduaneira
                ou fiscal.
              </p>
              <p>
                <strong className="font-black">3º</strong> - Pode proceder a varejos, buscas ou
                apreensões em qualquer meio de transporte ou em estabelecimento, armazém ou loja,
                casa de habitações ou recinto fechado, por bem fundada suspeita de infracção fiscal,
                ou para pressão dos infractores, para impedir que este ou seus cúmplices façam
                desaparecer os vestígios de infracção.
              </p>
              <p>
                <strong className="font-black">4º</strong> - Tem o direito de interrogar as
                pessoas que dentro se tornem suspeitas de qualquer infracção fiscal, e de sujeitar a
                exame as pessoas e as mercadorias ou meios de transporte que as acompanhem.
              </p>
              <p>
                <strong className="font-black">5º</strong> - Pode quando encontrar alguma pessoa
                em flagrante delito de qualquer infracção fiscal, proceder à sua imediata detenção e
                apreensão de todas as armas ou instrumentos que tenham servido à prática de
                infracção e todas as mercadorias e respectivos meios de transporte. Pode também deter
                as pessoas que se lhe tornem fundamentalmente suspeitas de qualquer infracção
                fiscal. Deve ainda deter e apreender as mercadorias que encontre em quaisquer
                buscas, varejos ou infracção ou dentro das zonas fiscais, de tudo lavrará o
                competente auto de notícia.
              </p>
              <p>
                <strong className="font-black">6º</strong> - Para efeito da obrigação geral da
                fiscalização e para cumprimentos de deveres e exercício de direito os agentes da
                Guarda-Fiscal, consideram-se como estando permanentemente no exercício das suas
                funções e terão franca entrada em qualquer recinto fechado de qualquer natureza ou
                com excesso efectivo por dinheiro.
              </p>
            </div>
            <p className="cr80-k-black mt-[1.3px] font-display text-[4.8px] italic font-extrabold leading-[1.16] text-black text-justify">
              As diversas autoridades civis ou militares prestarão todos os esclarecimentos e
              auxílio que por ele for requisitado a bem do serviço público e para perfeito
              desempenho das suas funções.
            </p>
          </div>
        </div>
      </div>

      {config.showTriColorStripe && (
        <svg
          viewBox="0 0 1170 16"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-[2.45%] z-30"
          aria-hidden="true"
        >
          <polygon points="0,0 382,0 370,16 0,16" fill="#E10E1B" />
          <polygon points="382,0 784,0 772,16 370,16" fill="#FCD116" />
          <polygon points="784,0 1170,0 1170,16 772,16" fill="#009E49" />
        </svg>
      )}
    </div>
  );

  return (
    <div
      ref={wrapperRef}
      style={reservedHeight ? { height: `${reservedHeight}px` } : undefined}
      className={`cr80-fit-wrapper w-full flex flex-col items-center overflow-hidden print:block print:h-auto print:overflow-visible ${className}`}
    >
      <div
        style={
          shouldScale
            ? {
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
              }
            : undefined
        }
        className="cr80-fit-stage flex flex-col items-center gap-[14px] print:block print:gap-0 print:transform-none"
      >
        {(side === 'front' || side === 'both') && renderFrontFace(side === 'both')}
        {(side === 'back' || side === 'both') && renderBackFace()}
      </div>
    </div>
  );
};

export const MemberCard = React.memo(MemberCardComponent);

export default MemberCard;
