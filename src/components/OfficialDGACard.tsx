import React, { useEffect, useState } from 'react';
import { Agent } from '../types/dga';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentPatente,
} from '../utils/offlineStore';
import { removePortraitBackgroundToPng, trimSignatureToInkBox } from '../utils/transparentPortrait';

export const CARD_BG_WAVES_URL = '/assets/card-bg-waves.webp';
export const CARD_BG_ROSETTE_URL = '/assets/card-bg-rosette.webp';
export const CARD_SEAL_URL = '/assets/brigada-seal-base.webp';
export const GB_CREST_URL = '/assets/gb-coat-of-arms.webp';
export const COMMANDER_STAMP_URL = '/assets/commander-stamp.webp';

export const CARD_LAYER_OPACITY = {
  waves: 0.98,
  rosette: 0.4,
  photoSeal: 0.43,
};

const GoldCrestSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 120 112" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dgaGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF099" />
        <stop offset="45%" stopColor="#F5C742" />
        <stop offset="100%" stopColor="#C28812" />
      </linearGradient>
    </defs>
    <polygon
      points="60,8 65.5,24 82.5,24 68.8,33.8 74,50 60,40.2 46,50 51.2,33.8 37.5,24 54.5,24"
      fill="url(#dgaGoldGrad)"
    />
    <path
      d="M46,90 C24,78 16,52 24,25 C28,44 36,64 52,80"
      fill="none"
      stroke="url(#dgaGoldGrad)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <g fill="url(#dgaGoldGrad)">
      <ellipse cx="22" cy="36" rx="7.5" ry="3" transform="rotate(-50 22 36)" />
      <ellipse cx="19" cy="49" rx="8" ry="3.2" transform="rotate(-25 19 49)" />
      <ellipse cx="21" cy="63" rx="8" ry="3.2" transform="rotate(5 21 63)" />
      <ellipse cx="28" cy="76" rx="8" ry="3.2" transform="rotate(32 28 76)" />
      <ellipse cx="38" cy="86" rx="7.5" ry="3" transform="rotate(50 38 86)" />
      <ellipse cx="31" cy="40" rx="6.5" ry="2.6" transform="rotate(20 31 40)" />
      <ellipse cx="30" cy="54" rx="7" ry="2.8" transform="rotate(35 30 54)" />
      <ellipse cx="34" cy="67" rx="7" ry="2.8" transform="rotate(50 34 67)" />
    </g>
    <path
      d="M74,90 C96,78 104,52 96,25 C92,44 84,64 68,80"
      fill="none"
      stroke="url(#dgaGoldGrad)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <g fill="url(#dgaGoldGrad)">
      <ellipse cx="98" cy="36" rx="7.5" ry="3" transform="rotate(50 98 36)" />
      <ellipse cx="101" cy="49" rx="8" ry="3.2" transform="rotate(25 101 49)" />
      <ellipse cx="99" cy="63" rx="8" ry="3.2" transform="rotate(-5 99 63)" />
      <ellipse cx="92" cy="76" rx="8" ry="3.2" transform="rotate(-32 92 76)" />
      <ellipse cx="82" cy="86" rx="7.5" ry="3" transform="rotate(-50 82 86)" />
      <ellipse cx="89" cy="40" rx="6.5" ry="2.6" transform="rotate(-20 89 40)" />
      <ellipse cx="90" cy="54" rx="7" ry="2.8" transform="rotate(-35 90 54)" />
      <ellipse cx="86" cy="67" rx="7" ry="2.8" transform="rotate(-50 86 67)" />
    </g>
    <path
      d="M27,73 Q60,55 93,73 L88,83 Q60,67 32,83 Z"
      fill="url(#dgaGoldGrad)"
      stroke="#9E6A06"
      strokeWidth="1"
    />
    <path
      d="M60,82 C51,82 45,89 47,98 C51,103 69,103 73,98 C75,89 69,82 60,82 Z"
      fill="url(#dgaGoldGrad)"
      stroke="#9E6A06"
      strokeWidth="1"
    />
    <path
      d="M60,82 L60,101 M60,83 L53,100 M60,83 L67,100 M60,84 L48,96 M60,84 L72,96"
      stroke="#A87008"
      strokeWidth="1"
    />
  </svg>
);

const BottomTriColorStripe: React.FC = () => (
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
);

interface OfficialDGACardProps {
  agent: Agent;
  side?: 'front' | 'back';
  qrDataUrl?: string;
  className?: string;
  onReady?: () => void;
}

export const OfficialDGACard: React.FC<OfficialDGACardProps> = ({
  agent,
  side = 'front',
  qrDataUrl: externalQr,
  className = '',
  onReady,
}) => {
  const [internalQr, setInternalQr] = useState<string>(externalQr || '');
  const [transparentPhoto, setTransparentPhoto] = useState<string>(agent.photoUrl || '');
  const [trimmedSignature, setTrimmedSignature] = useState<string>(agent.signatureUrl || '');
  const [photoProcessed, setPhotoProcessed] = useState<boolean>(
    !agent.photoUrl || agent.photoUrl.startsWith('/assets/portraits/')
  );
  const [signatureProcessed, setSignatureProcessed] = useState<boolean>(!agent.signatureUrl);

  useEffect(() => {
    let active = true;
    if (!agent.photoUrl) {
      setTransparentPhoto('');
      setPhotoProcessed(true);
      return;
    }
    setTransparentPhoto(agent.photoUrl);
    if (agent.photoUrl.startsWith('/assets/portraits/')) {
      setPhotoProcessed(true);
      return;
    }
    setPhotoProcessed(false);
    removePortraitBackgroundToPng(agent.photoUrl)
      .then((cutout) => {
        if (active && cutout) setTransparentPhoto(cutout);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setPhotoProcessed(true);
      });
    return () => {
      active = false;
    };
  }, [agent.photoUrl]);

  useEffect(() => {
    let active = true;
    if (!agent.signatureUrl) {
      setTrimmedSignature('');
      setSignatureProcessed(true);
      return;
    }
    setTrimmedSignature(agent.signatureUrl);
    setSignatureProcessed(false);
    trimSignatureToInkBox(agent.signatureUrl)
      .then((trimmed) => {
        if (active && trimmed) setTrimmedSignature(trimmed);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setSignatureProcessed(true);
      });
    return () => {
      active = false;
    };
  }, [agent.signatureUrl]);

  useEffect(() => {
    if (externalQr) {
      setInternalQr(externalQr);
      return;
    }
    let mounted = true;
    const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(agent.id)}`;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(verifyUrl, {
          width: 220,
          margin: 0,
          color: { dark: '#0B1324', light: '#00000000' },
        })
      )
      .then((url) => {
        if (mounted) setInternalQr(url);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [agent.id, externalQr]);

  const qrSrc = externalQr || internalQr;

  useEffect(() => {
    if (onReady && photoProcessed && signatureProcessed && Boolean(qrSrc)) {
      onReady();
    }
  }, [onReady, photoProcessed, signatureProcessed, qrSrc]);
  const biNumber = getAgentBiNumber(agent);
  const biIssueDate = getAgentBiIssueDate(agent);
  const agentCode = getAgentCode(agent);
  const agentPatente = getAgentPatente(agent);
  const issueFormatted = formatDisplayDate(agent.issueDate);
  const validUntilFormatted = formatValidityDate(agent.issueDate, agent.validUntil);
  const isDeceased = agent.status === 'FALECIDO';

  if (side === 'back') {
    return (
      <div
        style={{
          containerType: 'inline-size',
          WebkitTextSizeAdjust: '100%',
          textSizeAdjust: '100%',
          isolation: 'isolate',
        }}
        className={`relative w-full aspect-[9/5] rounded-[1.8cqw] overflow-hidden bg-white select-none shadow-lg border border-slate-300/80 ${className}`}
      >
        {/* Layer 1: Wavy Guilloché Base (extended slightly past right margin) + Layer 2: Right Rosette Watermark */}
        <img
          src={CARD_BG_WAVES_URL}
          alt=""
          aria-hidden="true"
          style={{
            opacity: CARD_LAYER_OPACITY.waves,
            transform: 'scale(1.032)',
            transformOrigin: '10% 50%',
          }}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
        <img
          src={CARD_BG_ROSETTE_URL}
          alt=""
          aria-hidden="true"
          style={{ opacity: CARD_LAYER_OPACITY.rosette }}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          style={{
            color: '#B59E6B',
            opacity: 0.27 * CARD_LAYER_OPACITY.waves,
          }}
          className="pointer-events-none select-none absolute left-[49.8%] top-[54.2%] -translate-x-1/2 -translate-y-1/2 z-0 font-display font-black tracking-[0.02em] text-[4.2cqw] leading-none"
        >
          BAF
        </div>

        {/* Back Header SVG Geometry (Red trapezoid + Green/Yellow diagonal + Navy banner with Red/Green/Yellow borders) */}
        <svg
          viewBox="0 0 1170 172"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-0 w-full h-[24.6%] z-10"
          aria-hidden="true"
        >
          {/* Thin top red edge over navy bar (leaves guilloché visible y=0..26) */}
          <rect x="396" y="26" width="774" height="8" fill="#D8111F" />
          {/* Main deep navy bar */}
          <polygon points="396,34 1170,34 1170,156 320,156" fill="#0B2246" />
          {/* Bottom thin green + yellow borders of navy bar */}
          <polygon points="315,156 1170,156 1170,164 310,164" fill="#008E3B" />
          <polygon points="310,164 1170,164 1170,172 305,172" fill="#FCD116" />
          {/* Subtle top fold triangle behind diagonal */}
          <polygon points="392,0 440,26 376,26" fill="#9E0B16" />
          {/* Yellow + Green diagonal stripes */}
          <polygon points="412,0 431,0 323,172 304,172" fill="#FCD116" />
          <polygon points="392,0 412,0 304,172 285,172" fill="#008E3B" />
          {/* Left Crimson-Red Trapezoid */}
          <polygon points="0,0 392,0 285,172 0,172" fill="#D8111F" />
        </svg>

        {/* Left Red Trapezoid: Coat of Arms (Transparent Background) + Larger Institution Lines */}
        <div className="absolute top-0 left-0 w-[27.6%] h-[24.6%] z-20 flex flex-col items-center justify-center px-[0.5cqw] pb-[0.15cqw] text-center">
          <img
            src={GB_CREST_URL}
            alt="Brasão da República da Guiné-Bissau"
            className="w-[7.5cqw] h-[6.0cqw] object-contain"
          />
          <p className="text-[1.47cqw] font-extrabold tracking-[0.005em] text-white leading-[1.12] mt-[0.25cqw] uppercase whitespace-nowrap">
            REPÚBLICA DA GUINÉ-BISSAU
          </p>
          <p className="text-[1.37cqw] font-bold tracking-[0.01em] text-white/95 leading-[1.12] mt-[0.08cqw] uppercase whitespace-nowrap">
            MINISTÉRIO DAS FINANÇAS
          </p>
        </div>

        {/* Right Navy Bar Header Title */}
        <div className="absolute top-[5.6%] left-[34.5%] right-[3.5%] h-[16%] z-20 flex flex-col justify-center">
          <h2 className="font-display text-[2.85cqw] font-extrabold tracking-[0.01em] text-white uppercase leading-none whitespace-nowrap">
            PRERROGATIVAS E DEVERES DE SERVIÇO
          </h2>
          <p className="font-display text-[2.0cqw] font-bold tracking-[0.03em] text-[#F4CA4B] uppercase leading-none mt-[0.65cqw] whitespace-nowrap">
            BRIGADA DE ACÇÃO FISCAL · SERVIÇO ADUANEIRO
          </p>
        </div>

        {/* Back Main Content: Expanded 6 Prerogatives & Duties Justified (Pinned Strictly Below Header & Above Tri-Color Stripe) */}
        <div className="absolute top-[25.0%] bottom-[2.9%] left-[2.3cqw] right-[2.3cqw] z-20 flex flex-col justify-center overflow-hidden text-[#050C1A]">
          <div className="text-justify">
            <p className="text-[1.36cqw] italic font-extrabold text-[#020617] leading-[1.2] mb-[0.42cqw] text-justify">
              O Agente portador deste bilhete de identidade goza das seguintes prerrogativas:
            </p>

            <div className="space-y-[0.38cqw] text-[1.40cqw] font-medium leading-[1.21] text-[#050C1A] text-justify">
              <p>
                <strong className="font-extrabold">1º</strong> - É dispensado de licença de uso e
                porte de arma e não é responsável pelas consequências que resultem de uso legítimo
                que fizer dela, em protecção dos interesses da fazenda nacional ou em defesa própria
                no exercício das suas funções.
              </p>
              <p>
                <strong className="font-extrabold">2º</strong> - Pode prender em flagrante delito,
                tanto os indivíduos que o ultragem no exercício das suas funções como os
                delinquentes que devem legalmente ser capturados por tactos puníveis pelas leis
                fiscais, conduzindo-os imediatamente à presença da respectiva autoridade aduaneira
                ou fiscal.
              </p>
              <p>
                <strong className="font-extrabold">3º</strong> - Pode proceder a varejos, buscas ou
                apreensões em qualquer meio de transporte ou em estabelecimento, armazém ou loja,
                casa de habitações ou recinto fechado, por bem fundada suspeita de infracção fiscal,
                ou para pressão dos infractores, para impedir que este ou seus cúmplices façam
                desaparecer os vestígios de infracção.
              </p>
              <p>
                <strong className="font-extrabold">4º</strong> - Tem o direito de interrogar as
                pessoas que dentro se tornem suspeitas de qualquer infracção fiscal, e de sujeitar a
                exame as pessoas e as mercadorias ou meios de transporte que as acompanhem.
              </p>
              <p>
                <strong className="font-extrabold">5º</strong> - Pode quando encontrar alguma pessoa
                em flagrante delito de qualquer infracção fiscal, proceder à sua imediata detenção e
                apreensão de todas as armas ou instrumentos que tenham servido à prática de
                infracção e todas as mercadorias e respectivos meios de transporte. Pode também deter
                as pessoas que se lhe tornem fundamentalmente suspeitas de qualquer infracção
                fiscal. Deve ainda deter e apreender as mercadorias que encontre em quaisquer
                buscas, varejos ou infracção ou dentro das zonas fiscais, de tudo lavrará o
                competente auto de notícia.
              </p>
              <p>
                <strong className="font-extrabold">6º</strong> - Para efeito da obrigação geral da
                fiscalização e para cumprimentos de deveres e exercício de direito os agentes da
                Guarda-Fiscal, consideram-se como estando permanentemente no exercício das suas
                funções e terão franca entrada em qualquer recinto fechado de qualquer natureza ou
                com excesso efectivo por dinheiro.
              </p>
            </div>

            <p className="mt-[0.45cqw] text-[1.40cqw] italic font-extrabold leading-[1.21] text-[#020617] text-justify">
              As diversas autoridades civis ou militares prestarão todos os esclarecimentos e
              auxílio que por ele for requisitado a bem do serviço público e para perfeito
              desempenho das suas funções.
            </p>
          </div>
        </div>

        <BottomTriColorStripe />
      </div>
    );
  }

  // ================= EXACT 9:5 (90x50mm PVC) FRONT FACE WITH COMPACT PORTRAIT =================
  return (
    <div
      style={{
        containerType: 'inline-size',
        WebkitTextSizeAdjust: '100%',
        textSizeAdjust: '100%',
        isolation: 'isolate',
      }}
      className={`relative w-full aspect-[9/5] rounded-[1.8cqw] overflow-hidden bg-white select-none shadow-lg border border-slate-300/80 ${className}`}
    >
      {/* 1. SEPARATE GUILLOCHÉ SECURITY LAYERS (WAVES EXTENDED EDGE-TO-EDGE + ROSETTE) */}
      <img
        src={CARD_BG_WAVES_URL}
        alt=""
        aria-hidden="true"
        style={{
          opacity: CARD_LAYER_OPACITY.waves,
          transform: 'scale(1.032)',
          transformOrigin: '10% 50%',
        }}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />
      <img
        src={CARD_BG_ROSETTE_URL}
        alt=""
        aria-hidden="true"
        style={{ opacity: CARD_LAYER_OPACITY.rosette }}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        style={{
          color: '#B59E6B',
          opacity: 0.27 * CARD_LAYER_OPACITY.waves,
        }}
        className="pointer-events-none select-none absolute left-[49.8%] top-[54.2%] -translate-x-1/2 -translate-y-1/2 z-0 font-display font-black tracking-[0.02em] text-[4.2cqw] leading-none"
      >
        BAF
      </div>

      {/* 2. EXACT TOP HEADER GEOMETRY (COMPACT FOR 9:5 PVC PROPORTION) */}
      <svg
        viewBox="0 0 1170 162"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-full h-[24.9%] z-10"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="dgaGreenSlash9x5" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#009E49" />
            <stop offset="100%" stopColor="#007D38" />
          </linearGradient>
        </defs>

        {/* Main Deep Navy Header Bar (leaving guilloché strip visible at top right y=0..28) */}
        <rect x="315" y="28" width="855" height="65" fill="#061B44" />

        {/* Thin Horizontal Red + Yellow Divider Strip directly below Navy Bar */}
        <rect x="300" y="93" width="685" height="7" fill="#D8111F" />
        <rect x="985" y="93" width="185" height="7" fill="#FCD116" />

        {/* Second Dark Navy Angled Sub-Banner */}
        <polygon points="288,100 983,100 952,148 265,148" fill="#132C4B" />

        {/* Right Green Accent Strip beside Sub-Banner */}
        <polygon points="983,100 1170,100 1170,121 970,121" fill="#008E3B" />

        {/* Subtle Dark Fold Triangle behind Green Diagonal */}
        <polygon points="392,0 416,28 374,28" fill="#005E28" />

        {/* Vibrant Diagonal Emerald-Green Ribbon */}
        <polygon points="362,0 395,0 296,162 263,162" fill="url(#dgaGreenSlash9x5)" />

        {/* Left Crimson-Red Slanted Trapezoid */}
        <polygon points="0,0 362,0 263,162 0,162" fill="#D8111F" />
      </svg>

      {/* 3. TOP HEADER CONTENT OVERLAYS */}
      {/* Left Red Trapezoid: Guinea-Bissau Coat of Arms (Transparent Background) + Larger White Institutional Lines */}
      <div className="absolute top-0 left-0 w-[25.0%] h-[24.8%] z-20 flex flex-col items-center justify-center px-[0.4cqw] pb-[0.15cqw] text-center">
        <img
          src={GB_CREST_URL}
          alt="Brasão da República da Guiné-Bissau"
          className="w-[7.9cqw] h-[6.3cqw] object-contain"
        />
        <p className="text-[1.47cqw] font-extrabold tracking-[0.005em] text-white leading-[1.12] mt-[0.25cqw] uppercase whitespace-nowrap">
          REPÚBLICA DA GUINÉ-BISSAU
        </p>
        <p className="text-[1.37cqw] font-bold tracking-[0.01em] text-white/95 leading-[1.12] mt-[0.08cqw] uppercase whitespace-nowrap">
          MINISTÉRIO DAS FINANÇAS
        </p>
      </div>

      {/* Right Main Navy Bar Title */}
      <div className="absolute top-[4.3%] left-[32%] right-[1.5%] h-[10%] z-20 flex items-center justify-center">
        <h2 className="font-display text-[3.3cqw] font-extrabold tracking-[0.025em] text-white uppercase leading-none whitespace-nowrap">
          BRIGADA DE ACÇÃO FISCAL
        </h2>
      </div>

      {/* Right Gold Sub-Banner Title */}
      <div className="absolute top-[15.4%] left-[29%] w-[53%] h-[7.4%] z-20 flex items-center justify-center">
        <p className="font-display text-[2.12cqw] font-extrabold tracking-[0.035em] text-[#F4CA4B] uppercase leading-none whitespace-nowrap">
          SERVIÇO ADUANEIRO NACIONAL
        </p>
      </div>

      {/* 3B. TOP-RIGHT BORDERLESS SEMI-TRANSPARENT CIRCULAR MINI PORTRAIT */}
      {transparentPhoto && (
        <div className="pointer-events-none absolute top-[19.1%] right-[2.4%] w-[4.9cqw] h-[4.9cqw] rounded-full overflow-hidden bg-transparent z-20">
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

      {/* 4. CARD TITLE & Nº / NO. ROW */}
      <div className="absolute top-[26.6%] left-[4.4%] right-[4.4%] z-20 flex items-start justify-between gap-[1.5cqw]">
        <div className="leading-none">
          <p className="font-display text-[2.45cqw] font-extrabold tracking-[-0.01em] text-[#0B1324] uppercase whitespace-nowrap">
            BILHETE DE IDENTIDADE PROFISSIONAL
          </p>
          <p className="font-display text-[1.68cqw] font-extrabold tracking-[0.01em] text-[#0F172A] uppercase mt-[0.26cqw]">
            PROFESSIONAL IDENTITY CARD
          </p>
        </div>

        <div className="flex items-baseline gap-[0.7cqw] shrink-0 pt-[0.55cqw] pr-[2.4cqw]">
          <span className="font-display text-[2.45cqw] font-extrabold text-[#0B1324]">
            Nº / NO.
          </span>
          <span className="font-display text-[2.15cqw] font-extrabold text-[#0B1324] border-b-[0.16cqw] border-[#0B1324] pb-[0.12cqw] px-[0.25cqw] leading-none">
            {agent.cardNumber}
          </span>
        </div>
      </div>

      {/* 5. LEFT COLUMN: TRANSPARENT PORTRAIT + HOLOGRAPHIC SEAL + CÓDIGO/CODE */}
      <div className="absolute top-[35.5%] left-[4.4%] w-[18.3%] z-20">
        <div className="relative w-full aspect-[5/6]">
          <div
            style={{ borderRadius: '1cqw 1cqw 50% 50% / 1cqw 1cqw 4.5% 4.5%' }}
            className="relative w-full h-full bg-transparent overflow-hidden"
          >
            {transparentPhoto ? (
              <img
                src={transparentPhoto}
                alt={agent.fullName}
                referrerPolicy="no-referrer"
                style={{ transform: 'scale(1.26)', transformOrigin: '50% 10%' }}
                className={`w-full h-full object-cover object-top ${
                  isDeceased ? 'grayscale contrast-110' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-display text-[4.5cqw] font-bold text-[#0F2A56]">
                {agent.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}

            {isDeceased && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="px-[0.8cqw] py-[0.25cqw] border-[0.2cqw] border-[#C81E2B] bg-white/85 text-[#C81E2B] font-display font-extrabold text-[1.3cqw] tracking-widest -rotate-12">
                  FALECIDO
                </span>
              </div>
            )}
          </div>

          {/* Transparent Holographic Brigada de Acção Fiscal Seal */}
          <div
            style={{ opacity: CARD_LAYER_OPACITY.photoSeal }}
            className="pointer-events-none absolute -bottom-[11%] -left-[24%] w-[124%] aspect-[286/289] brightness-110 contrast-105 z-10"
            aria-hidden="true"
          >
            <img
              src={CARD_SEAL_URL}
              alt="Selo Holográfico Brigada de Acção Fiscal"
              className="w-full h-full object-contain"
            />
            <svg viewBox="0 0 286 289" className="absolute inset-0 w-full h-full">
              <defs>
                <linearGradient id="brigadaSealGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#A94F48" />
                  <stop offset="50%" stopColor="#B0843C" />
                  <stop offset="100%" stopColor="#467C65" />
                </linearGradient>
                <path
                  id="brigadaSealTopArc"
                  d="M 69.3 155.5 A 74.8 74.8 0 1 1 215.7 155.5"
                />
              </defs>
              <text
                fill="url(#brigadaSealGrad)"
                stroke="#3C2D22"
                strokeWidth="0.45"
                paintOrder="stroke fill"
                fontSize="12.2"
                fontWeight="800"
                letterSpacing="1.25"
                fontFamily="'Plus Jakarta Sans', sans-serif"
              >
                <textPath href="#brigadaSealTopArc" startOffset="50%" textAnchor="middle">
                  BRIGADA DE ACÇÃO FISCAL
                </textPath>
              </text>
              <text
                x="142.5"
                y="146"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="url(#brigadaSealGrad)"
                fillOpacity="0.62"
                stroke="#3C2D22"
                strokeWidth="0.7"
                strokeOpacity="0.48"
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
        </div>

        {/* Agent Code Text Below Portrait (Text only, no image) */}
        <div className="mt-[0.8cqw] text-center leading-none">
          <p className="text-[1.15cqw] font-semibold text-[#1E293B] tracking-[0.01em]">
            Código/Code
          </p>
          <p className="font-mono text-[1.72cqw] font-extrabold tracking-[0.06em] text-[#C81E2B] mt-[0.2cqw]">
            {agentCode}
          </p>
        </div>
      </div>

      {/* 6. RIGHT COLUMN: BILINGUAL FIELDS (UNIFIED TYPOGRAPHY) + CIVIL ID BOX */}
      <div className="absolute top-[35.5%] left-[24.8%] right-[4.4%] z-20 space-y-[0.35cqw]">
        {/* NOME / NAME */}
        <div className="border-b-[0.11cqw] border-slate-500/70 pb-[0.22cqw]">
          <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight">
            NOME / NAME:
          </p>
          <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] uppercase leading-tight mt-[0.1cqw] truncate">
            {agent.fullName}
          </p>
        </div>

        {/* CATEGORIA / CATEGORY (Patentes) */}
        <div className="border-b-[0.11cqw] border-slate-500/70 pb-[0.22cqw]">
          <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight">
            CATEGORIA / CATEGORY:
          </p>
          <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] uppercase leading-tight mt-[0.1cqw] truncate">
            {agentPatente}
          </p>
        </div>

        {/* FUNÇÃO / FUNCTION (Previously displayed in Categoria) */}
        <div className="border-b-[0.11cqw] border-slate-500/70 pb-[0.22cqw]">
          <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight">
            FUNÇÃO / FUNCTION:
          </p>
          <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] uppercase leading-tight mt-[0.1cqw] truncate">
            {agent.rankTitle}
          </p>
        </div>

        {/* DATA DE EMISSÃO / VALIDADE */}
        <div className="grid grid-cols-2 gap-[2cqw] pt-[0.02cqw]">
          <div>
            <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight whitespace-nowrap">
              DATA DE EMISSÃO / DATE OF ISSUE:
            </p>
            <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] tabular-nums leading-tight mt-[0.1cqw]">
              {issueFormatted}
            </p>
          </div>
          <div>
            <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight whitespace-nowrap">
              VÁLIDO ATÉ / VALID UNTIL:
            </p>
            <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] tabular-nums leading-tight mt-[0.1cqw]">
              {validUntilFormatted}
            </p>
          </div>
        </div>

        {/* ROUNDED CIVIL ID BOX */}
        <div className="rounded-[0.9cqw] border-[0.13cqw] border-slate-500/75 bg-white/15 px-[1.15cqw] py-[0.42cqw]">
          <div className="grid grid-cols-2 gap-[2cqw]">
            <div>
              <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight">
                BI Nº / ID NO.:
              </p>
              <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] tabular-nums leading-tight mt-[0.08cqw]">
                {biNumber}
              </p>
            </div>
            <div>
              <p className="text-[1.22cqw] font-medium text-[#1E293B] uppercase leading-tight whitespace-nowrap">
                EMISSÃO DO BI / DATE OF ISSUE:
              </p>
              <p className="font-display text-[1.58cqw] font-extrabold text-[#0B1324] tabular-nums leading-tight mt-[0.08cqw]">
                {biIssueDate}
              </p>
            </div>
          </div>
          <div className="mt-[0.28cqw] leading-[1.15]">
            <p className="text-[1.12cqw] font-semibold text-[#0B1324] uppercase tracking-[-0.01em]">
              ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU
            </p>
            <p className="text-[0.96cqw] font-medium text-[#1E293B] uppercase">
              CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU
            </p>
          </div>
        </div>
      </div>

      {/* 7. UNIFIED BOTTOM ROW: TITULAR SIGNATURE (LEFT) + COMANDANTE-GERAL SIGNATURE + ENLARGED QR CODE (BOTTOM RIGHT) */}
      <div className="absolute left-[4.4%] right-[4.0%] bottom-[4.4%] z-20 flex items-end justify-between gap-[2.0cqw]">
        {/* Assinatura do Titular (below photo area on bottom-left) */}
        <div className="flex-1 min-w-0">
          <p className="text-[1.12cqw] font-medium text-[#1E293B] uppercase leading-tight whitespace-nowrap truncate">
            ASSINATURA DO TITULAR / HOLDER&apos;S SIGNATURE:
          </p>
          <div className="h-[3.5cqw] border-b-[0.13cqw] border-slate-600/75 flex items-end justify-center pb-[0.02cqw] overflow-visible">
            {trimmedSignature ? (
              <img
                src={trimmedSignature}
                alt="Assinatura do Titular"
                className="max-h-[3.4cqw] h-[3.25cqw] w-auto max-w-[94%] object-contain object-bottom"
              />
            ) : (
              <span
                style={{ fontFamily: 'var(--font-signature)' }}
                className="text-[3.05cqw] leading-[0.82] text-[#14233C] text-center truncate"
              >
                {agent.fullName}
              </span>
            )}
          </div>
        </div>

        {/* Assinatura do Comandante-Geral (immediately following on the same line) */}
        <div className="flex-[1.2] min-w-0">
          <p className="text-[1.12cqw] font-medium text-[#1E293B] uppercase leading-tight whitespace-nowrap truncate">
            ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:
          </p>
          <div className="h-[3.5cqw] border-b-[0.13cqw] border-slate-600/75 flex items-end justify-center pb-[0.14cqw]">
            <span
              style={{ fontFamily: 'var(--font-signature)' }}
              className="text-[2.55cqw] leading-none text-[#0F2A56] truncate"
            >
              O Comandante-Geral
            </span>
          </div>
        </div>

        {/* Right End on Same Line: Enlarged QR Code */}
        <div className="w-[8.6cqw] h-[8.6cqw] flex items-center justify-center shrink-0">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="QR Code Oficial"
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full bg-slate-200/60 rounded-xs" />
          )}
        </div>
      </div>

      {/* Treated Official Commander Stamp (100% Visibility) Over Right Side of Commander Signature */}
      <img
        src={COMMANDER_STAMP_URL}
        alt="Carimbo Oficial do Comandante-Geral"
        className="pointer-events-none absolute right-[24.5%] bottom-[2.2%] w-[8.6cqw] h-[8.6cqw] object-contain z-20 -rotate-6 opacity-100"
      />

      {/* Exact Guinea-Bissau Tri-Color Stripe along very bottom edge */}
      <BottomTriColorStripe />
    </div>
  );
};
