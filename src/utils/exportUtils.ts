import { Agent, DEPARTMENT_DIVISIONS, DEPARTMENT_LABELS } from '../types/dga';
import {
  CR80_HEIGHT_MM,
  CR80_WIDTH_MM,
  CardMember,
  CardPrintSide,
  CardStudioConfig,
} from '../types/cardStudio';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentPatente,
} from './offlineStore';
import { createDefaultCardStudioConfig, normalizeInkColor } from './cardStudioStore';
import { removePortraitBackgroundToPng, trimSignatureToInkBox } from './transparentPortrait';

import {
  CARD_BG_ROSETTE_URL,
  CARD_BG_WAVES_URL,
  CARD_LAYER_OPACITY,
  CARD_SEAL_URL,
  COMMANDER_STAMP_URL,
  GB_CREST_URL,
} from './cardAssets';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAgentsCSV(agents: Agent[], filename = 'dga_agentes_alfandegas.csv') {
  const headers = [
    'Nº Cartão',
    'Código do Agente',
    'Nome Completo',
    'Departamento',
    'Categoria (Patente)',
    'Função',
    'Função Operacional',
    'Posto Aduaneiro',
    'BI Nº',
    'Emissão do BI',
    'Grupo Sanguíneo',
    'Data Emissão',
    'Validade',
    'Estado',
    'NFC Tag',
  ];

  const rows = agents.map((a) => [
    a.cardNumber,
    getAgentCode(a),
    a.fullName,
    DEPARTMENT_LABELS[a.department],
    getAgentPatente(a),
    a.rankTitle,
    a.operationalRole,
    a.postLocation,
    getAgentBiNumber(a),
    getAgentBiIssueDate(a),
    a.bloodType,
    formatDisplayDate(a.issueDate),
    formatValidityDate(a.issueDate, a.validUntil),
    a.status,
    a.nfcTagId,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');

  downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function exportAgentWord(agent: Agent) {
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><title>Ficha de Agente — ${agent.fullName}</title></head>
    <body style="font-family: Arial, sans-serif; color: #0f172a; padding: 28px;">
      <div style="border-bottom: 3px solid #061B44; padding-bottom: 12px; margin-bottom: 20px;">
        <p style="margin:0; font-size: 11px; color: #B8860B; font-weight: bold; letter-spacing: 1px;">REPÚBLICA DA GUINÉ-BISSAU · MINISTÉRIO DAS FINANÇAS</p>
        <h1 style="margin:4px 0 0; font-size: 20px; color: #061B44;">BRIGADA DE ACÇÃO FISCAL (BAF)</h1>
        <p style="margin:4px 0 0; font-size: 13px; color: #475569;">Dossier Oficial de Identificação — BAF</p>
      </div>
      <table style="width:100%; border-collapse: collapse; font-size: 13px;">
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold; width:35%;">N.º de Cartão</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.cardNumber}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Código do Agente</td><td style="padding:8px; border:1px solid #e2e8f0;">${getAgentCode(agent)}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Nome Completo</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.fullName}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Departamento</td><td style="padding:8px; border:1px solid #e2e8f0;">${DEPARTMENT_DIVISIONS[agent.department]}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Categoria (Patente)</td><td style="padding:8px; border:1px solid #e2e8f0;">${getAgentPatente(agent)}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Função</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.rankTitle}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">BI N.º / Emissão</td><td style="padding:8px; border:1px solid #e2e8f0;">${getAgentBiNumber(agent)} (${getAgentBiIssueDate(agent)})</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Função Operacional</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.operationalRole}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Posto / Unidade</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.postLocation}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Grupo Sanguíneo</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.bloodType}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Emissão / Validade</td><td style="padding:8px; border:1px solid #e2e8f0;">${formatDisplayDate(agent.issueDate)} — Válido até ${formatValidityDate(agent.issueDate, agent.validUntil)}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Estado Operacional</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.status}</td></tr>
        <tr><td style="padding:8px; border:1px solid #e2e8f0; font-weight:bold;">Identificador NFC</td><td style="padding:8px; border:1px solid #e2e8f0;">${agent.nfcTagId}</td></tr>
      </table>
      ${agent.notes ? `<p style="margin-top:18px; font-size:12px; color:#334155;"><strong>Observações:</strong> ${agent.notes}</p>` : ''}
      <p style="margin-top:30px; font-size:11px; color:#64748b;">Documento gerado pelo Sistema de Gestão de Cartões da Brigada de Acção Fiscal (BAF) da República da Guiné-Bissau.</p>
    </body>
    </html>
  `;
  downloadBlob(
    new Blob(['\uFEFF' + html], { type: 'application/msword;charset=utf-8' }),
    `Dossier_${agent.cardNumber}.doc`
  );
}

const loadedImgCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImg(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = loadedImgCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      loadedImgCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  if (loadedImgCache.size >= 48) {
    const firstKey = loadedImgCache.keys().next().value;
    if (firstKey) loadedImgCache.delete(firstKey);
  }
  loadedImgCache.set(src, promise);
  return promise;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCurvedBottomFramePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topRadius: number,
  bottomCurveRatio = 0.045
) {
  const ry = h * bottomCurveRatio;
  ctx.beginPath();
  ctx.moveTo(x + topRadius, y);
  ctx.lineTo(x + w - topRadius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + topRadius);
  ctx.lineTo(x + w, y + h - ry);
  ctx.ellipse(x + w / 2, y + h - ry, w / 2, ry, 0, 0, Math.PI, false);
  ctx.lineTo(x, y + topRadius);
  ctx.quadraticCurveTo(x, y, x + topRadius, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  verticalMode: 'top' | 'center' = 'top',
  zoom = 1,
  originY = 0.1,
  originX = 0.5
) {
  const ir = img.width / img.height;
  const dr = dw / dh;
  let sx = 0,
    sy = 0,
    sw = img.width,
    sh = img.height;
  if (ir > dr) {
    sw = img.height * dr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dr;
    sy = verticalMode === 'top' ? 0 : (img.height - sh) / 2;
  }
  if (zoom > 1) {
    const zSw = sw / zoom;
    const zSh = sh / zoom;
    sx += (sw - zSw) * originX;
    sy += (sh - zSh) * (verticalMode === 'top' ? originY : 0.5);
    sw = zSw;
    sh = zSh;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawBottomTriColorStripe(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const stripeH = 16;
  const y = H - stripeH;

  ctx.fillStyle = '#E10E1B';
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(382, y);
  ctx.lineTo(370, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FCD116';
  ctx.beginPath();
  ctx.moveTo(382, y);
  ctx.lineTo(784, y);
  ctx.lineTo(772, H);
  ctx.lineTo(370, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#009E49';
  ctx.beginPath();
  ctx.moveTo(784, y);
  ctx.lineTo(W, y);
  ctx.lineTo(W, H);
  ctx.lineTo(772, H);
  ctx.closePath();
  ctx.fill();
}

function drawGoldCrestCanvas(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  const s = size / 120;
  ctx.scale(s, s);

  const grad = ctx.createLinearGradient(0, 0, 120, 112);
  grad.addColorStop(0, '#FFF099');
  grad.addColorStop(0.5, '#F5C742');
  grad.addColorStop(1, '#C28812');

  ctx.fillStyle = grad;
  ctx.beginPath();
  const starPts = [
    [60, 8], [65.5, 24], [82.5, 24], [68.8, 33.8], [74, 50],
    [60, 40.2], [46, 50], [51.2, 33.8], [37.5, 24], [54.5, 24],
  ];
  starPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = grad;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(46, 90);
  ctx.bezierCurveTo(24, 78, 16, 52, 24, 25);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(74, 90);
  ctx.bezierCurveTo(96, 78, 104, 52, 96, 25);
  ctx.stroke();

  const leaves: [number, number, number][] = [
    [22, 36, -0.85], [19, 49, -0.45], [21, 63, 0.1], [28, 76, 0.55], [38, 86, 0.85],
    [98, 36, 0.85], [101, 49, 0.45], [99, 63, -0.1], [92, 76, -0.55], [82, 86, -0.85],
  ];
  for (const [lx, ly, ang] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(27, 73);
  ctx.quadraticCurveTo(60, 55, 93, 73);
  ctx.lineTo(88, 83);
  ctx.quadraticCurveTo(60, 67, 32, 83);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(60, 92, 11, Math.PI, 0);
  ctx.lineTo(69, 100);
  ctx.lineTo(51, 100);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function lerpHexColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawSealCurvedTopText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  fontPx: number,
  letterSpacing: number
) {
  ctx.save();
  ctx.font = `800 ${fontPx}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * letterSpacing;
  const totalAngle = totalWidth / radius;
  let cursorAngle = -Math.PI / 2 - totalAngle / 2;

  const cStart: [number, number, number] = [169, 79, 72]; // #A94F48
  const cMid: [number, number, number] = [176, 132, 60]; // #B0843C
  const cEnd: [number, number, number] = [70, 124, 101]; // #467C65

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = widths[i];
    const halfStep = w / 2 / radius;
    const midAngle = cursorAngle + halfStep;
    const t = chars.length > 1 ? i / (chars.length - 1) : 0.5;
    const fillCol =
      t <= 0.5 ? lerpHexColor(cStart, cMid, t * 2) : lerpHexColor(cMid, cEnd, (t - 0.5) * 2);

    ctx.save();
    ctx.translate(cx + Math.cos(midAngle) * radius, cy + Math.sin(midAngle) * radius);
    ctx.rotate(midAngle + Math.PI / 2);
    ctx.strokeStyle = '#3C2D22';
    ctx.lineWidth = Math.max(0.4, fontPx * 0.038);
    ctx.lineJoin = 'round';
    ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = fillCol;
    ctx.fillText(ch, 0, 0);
    ctx.restore();

    cursorAngle += (w + letterSpacing) / radius;
  }

  ctx.restore();
}

/**
 * Renders the EXACT 9:5 (1170x650px -> 90x50mm PVC plate standard) official DGA card
 * with a smaller, refined portrait photo and guilloché security background.
 */
export async function renderOfficialCardToCanvas(
  agent: Agent,
  side: 'front' | 'back' = 'front'
): Promise<HTMLCanvasElement> {
  const W = 1170;
  const H = 650;
  const DPI_SCALE = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * DPI_SCALE;
  canvas.height = H * DPI_SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DPI_SCALE, DPI_SCALE);

  const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(agent.id)}`;
  const QRCode = await import('qrcode');
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 360,
    margin: 0,
    color: { dark: '#000000', light: '#00000000' },
  });

  const transparentPhotoSrc = agent.photoUrl
    ? await removePortraitBackgroundToPng(agent.photoUrl)
    : '';

  const [wavesImg, rosetteImg, sealImg, crestImg, stampImg, photoImg, sigImg, qrImg] = await Promise.all([
    loadImg(CARD_BG_WAVES_URL),
    loadImg(CARD_BG_ROSETTE_URL),
    loadImg(CARD_SEAL_URL),
    loadImg(GB_CREST_URL),
    loadImg(COMMANDER_STAMP_URL),
    loadImg(transparentPhotoSrc),
    agent.signatureUrl ? loadImg(agent.signatureUrl) : Promise.resolve(null),
    loadImg(qrDataUrl),
  ]);

  // Base white + Separate Guilloché Waves + Right Rosette Watermark
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  if (wavesImg) {
    ctx.save();
    ctx.globalAlpha = CARD_LAYER_OPACITY.waves;
    drawCoverImage(ctx, wavesImg, 0, 0, W, H, 'center', 1.032, 0.5, 0.1);
    ctx.restore();
  }
  if (rosetteImg) {
    ctx.save();
    ctx.globalAlpha = CARD_LAYER_OPACITY.rosette;
    drawCoverImage(ctx, rosetteImg, 0, 0, W, H, 'center');
    ctx.restore();
  }

  const biNumber = getAgentBiNumber(agent);
  const biIssueDate = getAgentBiIssueDate(agent);
  const agentCode = getAgentCode(agent);
  const agentPatente = getAgentPatente(agent);
  const issueFormatted = formatDisplayDate(agent.issueDate);
  const validUntilFormatted = formatValidityDate(agent.issueDate, agent.validUntil);

  if (side === 'back') {
    // 0. Central Guilloché Background Watermark ("BAF")
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#9A7D43';
    ctx.font = '900 49px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BAF', 583, 352);
    ctx.restore();

    // 1. Back Header Polygons (height 160px = 24.6%)
    ctx.save();
    ctx.scale(1, 160 / 172);
    ctx.fillStyle = '#D8111F';
    ctx.fillRect(396, 26, 774, 8);

    ctx.fillStyle = '#0B2246';
    ctx.beginPath();
    ctx.moveTo(396, 34);
    ctx.lineTo(1170, 34);
    ctx.lineTo(1170, 156);
    ctx.lineTo(320, 156);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#008E3B';
    ctx.beginPath();
    ctx.moveTo(315, 156);
    ctx.lineTo(1170, 156);
    ctx.lineTo(1170, 164);
    ctx.lineTo(310, 164);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FCD116';
    ctx.beginPath();
    ctx.moveTo(310, 164);
    ctx.lineTo(1170, 164);
    ctx.lineTo(1170, 172);
    ctx.lineTo(305, 172);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9E0B16';
    ctx.beginPath();
    ctx.moveTo(392, 0);
    ctx.lineTo(440, 26);
    ctx.lineTo(376, 26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FCD116';
    ctx.beginPath();
    ctx.moveTo(412, 0);
    ctx.lineTo(431, 0);
    ctx.lineTo(323, 172);
    ctx.lineTo(304, 172);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#008E3B';
    ctx.beginPath();
    ctx.moveTo(392, 0);
    ctx.lineTo(412, 0);
    ctx.lineTo(304, 172);
    ctx.lineTo(285, 172);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#D8111F';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(392, 0);
    ctx.lineTo(285, 172);
    ctx.lineTo(0, 172);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Left Coat of Arms (Transparent Background) & Larger White Texts
    if (crestImg) {
      const cx = 162;
      const cy = 48;
      ctx.drawImage(crestImg, cx - 44, cy - 35, 88, 70);
    } else {
      drawGoldCrestCanvas(ctx, 162, 48, 74);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 17.2px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('REPÚBLICA DA GUINÉ-BISSAU', 162, 113, 280);
    ctx.font = '700 16.0px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MINISTÉRIO DAS FINANÇAS', 162, 136, 280);
    ctx.textAlign = 'left';

    // 3. Right Navy Header Titles
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PRERROGATIVAS E DEVERES DE SERVIÇO', 404, 82, 728);

    ctx.fillStyle = '#F4CA4B';
    ctx.font = '700 23.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BRIGADA DE ACÇÃO FISCAL · SERVIÇO ADUANEIRO', 404, 117, 728);

    // 4. Expanded 6 Prerogatives & Duties + Closing Note (Filling Full Space, PVC Print Legible)
    const padX = 27;
    const maxTextW = W - padX * 2;

    const clauses: [string, string][] = [
      [
        '1º',
        ' - É dispensado de licença de uso e porte de arma e não é responsável pelas consequências que resultem de uso legítimo que fizer dela, em protecção dos interesses da fazenda nacional ou em defesa própria no exercício das suas funções.',
      ],
      [
        '2º',
        ' - Pode prender em flagrante delito, tanto os indivíduos que o ultragem no exercício das suas funções como os delinquentes que devem legalmente ser capturados por tactos puníveis pelas leis fiscais, conduzindo-os imediatamente à presença da respectiva autoridade aduaneira ou fiscal.',
      ],
      [
        '3º',
        ' - Pode proceder a varejos, buscas ou apreensões em qualquer meio de transporte ou em estabelecimento, armazém ou loja, casa de habitações ou recinto fechado, por bem fundada suspeita de infracção fiscal, ou para pressão dos infractores, para impedir que este ou seus cúmplices façam desaparecer os vestígios de infracção.',
      ],
      [
        '4º',
        ' - Tem o direito de interrogar as pessoas que dentro se tornem suspeitas de qualquer infracção fiscal, e de sujeitar a exame as pessoas e as mercadorias ou meios de transporte que as acompanhem.',
      ],
      [
        '5º',
        ' - Pode quando encontrar alguma pessoa em flagrante delito de qualquer infracção fiscal, proceder à sua imediata detenção e apreensão de todas as armas ou instrumentos que tenham servido à prática de infracção e todas as mercadorias e respectivos meios de transporte. Pode também deter as pessoas que se lhe tornem fundamentalmente suspeitas de qualquer infracção fiscal. Deve ainda deter e apreender as mercadorias que encontre em quaisquer buscas, varejos ou infracção ou dentro das zonas fiscais, de tudo lavrará o competente auto de notícia.',
      ],
      [
        '6º',
        ' - Para efeito da obrigação geral da fiscalização e para cumprimentos de deveres e exercício de direito os agentes da Guarda-Fiscal, consideram-se como estando permanentemente no exercício das suas funções e terão franca entrada em qualquer recinto fechado de qualquer natureza ou com excesso efectivo por dinheiro.',
      ],
    ];

    const drawRichClause = (
      num: string,
      rest: string,
      startX: number,
      startY: number,
      maxW: number,
      lh: number,
      numFontPx: number,
      bodyFontPx: number,
      dryRun = false
    ) => {
      ctx.fillStyle = '#000000';
      const numFont = `800 ${numFontPx}px "Plus Jakarta Sans", sans-serif`;
      const bodyFont = `700 ${bodyFontPx}px "Plus Jakarta Sans", sans-serif`;

      ctx.font = numFont;
      const numW = ctx.measureText(num).width;

      ctx.font = bodyFont;
      const normalSpaceW = ctx.measureText(' ').width;
      const bodyWords = rest.trim().split(/\s+/).filter(Boolean);

      type Token = { text: string; width: number; isNum: boolean };
      const lines: Token[][] = [];
      let currentLine: Token[] = [{ text: num, width: numW, isNum: true }];
      let lineTokensWidth = numW;

      for (const word of bodyWords) {
        const w = ctx.measureText(word).width;
        const needed = currentLine.length > 0 ? normalSpaceW + w : w;
        if (currentLine.length > 0 && lineTokensWidth + needed > maxW) {
          lines.push(currentLine);
          currentLine = [{ text: word, width: w, isNum: false }];
          lineTokensWidth = w;
        } else {
          currentLine.push({ text: word, width: w, isNum: false });
          lineTokensWidth += needed;
        }
      }
      if (currentLine.length > 0) lines.push(currentLine);

      let cy = startY;
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const isLastLine = li === lines.length - 1;
        if (!dryRun) {
          const sumWordsW = line.reduce((acc, t) => acc + t.width, 0);
          const gapCount = line.length - 1;
          const spaceW =
            !isLastLine && gapCount > 0
              ? Math.max(normalSpaceW, (maxW - sumWordsW) / gapCount)
              : normalSpaceW;
          let cx = startX;
          for (let ti = 0; ti < line.length; ti++) {
            const tok = line[ti];
            ctx.font = tok.isNum ? numFont : bodyFont;
            ctx.fillText(tok.text, cx, cy);
            cx += tok.width + spaceW;
          }
        }
        cy += lh;
      }
      return cy;
    };

    const drawWrappedParagraph = (
      text: string,
      startX: number,
      startY: number,
      maxW: number,
      lh: number,
      dryRun = false
    ) => {
      const words = text.trim().split(/\s+/).filter(Boolean);
      const normalSpaceW = ctx.measureText(' ').width;
      const lines: { text: string; width: number }[][] = [];
      let currentLine: { text: string; width: number }[] = [];
      let lineTokensWidth = 0;

      for (const word of words) {
        const w = ctx.measureText(word).width;
        const needed = currentLine.length > 0 ? normalSpaceW + w : w;
        if (currentLine.length > 0 && lineTokensWidth + needed > maxW) {
          lines.push(currentLine);
          currentLine = [{ text: word, width: w }];
          lineTokensWidth = w;
        } else {
          currentLine.push({ text: word, width: w });
          lineTokensWidth += needed;
        }
      }
      if (currentLine.length > 0) lines.push(currentLine);

      let cy = startY;
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const isLastLine = li === lines.length - 1;
        if (!dryRun) {
          const sumWordsW = line.reduce((acc, t) => acc + t.width, 0);
          const gapCount = line.length - 1;
          const spaceW =
            !isLastLine && gapCount > 0
              ? Math.max(normalSpaceW, (maxW - sumWordsW) / gapCount)
              : normalSpaceW;
          let cx = startX;
          for (const tok of line) {
            ctx.fillText(tok.text, cx, cy);
            cx += tok.width + spaceW;
          }
        }
        cy += lh;
      }
      return cy;
    };

    const closingText =
      'As diversas autoridades civis ou militares prestarão todos os esclarecimentos e auxílio que por ele for requisitado a bem do serviço público e para perfeito desempenho das suas funções.';

    const layoutBackBody = (originY: number, scale: number, dryRun: boolean) => {
      let y = originY;
      const introPx = +(16.4 * scale).toFixed(1);
      const numPx = +(16.8 * scale).toFixed(1);
      const bodyPx = +(16.7 * scale).toFixed(1);
      const closePx = +(16.8 * scale).toFixed(1);
      const lh = +(20.2 * scale).toFixed(1);
      const gap = +(4.6 * scale).toFixed(1);

      if (!dryRun) {
        ctx.fillStyle = '#000000';
        ctx.font = `italic 800 ${introPx}px "DM Sans", sans-serif`;
        ctx.fillText(
          'O Agente portador deste bilhete de identidade goza das seguintes prerrogativas:',
          padX,
          y
        );
      }
      y += Math.round(21.5 * scale);

      for (const [num, body] of clauses) {
        y = drawRichClause(num, body, padX, y, maxTextW, lh, numPx, bodyPx, dryRun) + gap;
      }

      ctx.fillStyle = '#000000';
      ctx.font = `italic 800 ${closePx}px "DM Sans", sans-serif`;
      y = drawWrappedParagraph(closingText, padX, y + Math.round(3 * scale), maxTextW, lh, dryRun);
      return y - originY;
    };

    const availableTop = 176;
    const availableBottom = H - 20;
    const maxBodyH = availableBottom - availableTop;

    let chosenScale = 1.0;
    let bodyH = layoutBackBody(0, chosenScale, true);
    while (bodyH > maxBodyH && chosenScale > 0.80) {
      chosenScale = +(chosenScale - 0.02).toFixed(3);
      bodyH = layoutBackBody(0, chosenScale, true);
    }

    const centeredTop = Math.max(
      174,
      availableTop + Math.round((maxBodyH - bodyH) / 2)
    );
    layoutBackBody(centeredTop, chosenScale, false);

    drawBottomTriColorStripe(ctx, W, H);
    return canvas;
  }

  // ==================== EXACT 9:5 (1170 x 650) FRONT FACE ====================
  // 0. Central Guilloché Background Watermark ("BAF")
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#9A7D43';
  ctx.font = '900 49px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAF', 583, 352);
  ctx.restore();

  // 1. Header Polygons (height 162px)
  ctx.fillStyle = '#061B44';
  ctx.fillRect(315, 28, 855, 65);

  ctx.fillStyle = '#D8111F';
  ctx.fillRect(300, 93, 685, 7);
  ctx.fillStyle = '#FCD116';
  ctx.fillRect(985, 93, 185, 7);

  ctx.fillStyle = '#132C4B';
  ctx.beginPath();
  ctx.moveTo(288, 100);
  ctx.lineTo(983, 100);
  ctx.lineTo(952, 148);
  ctx.lineTo(265, 148);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#008E3B';
  ctx.beginPath();
  ctx.moveTo(983, 100);
  ctx.lineTo(1170, 100);
  ctx.lineTo(1170, 121);
  ctx.lineTo(970, 121);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#005E28';
  ctx.beginPath();
  ctx.moveTo(392, 0);
  ctx.lineTo(416, 28);
  ctx.lineTo(374, 28);
  ctx.closePath();
  ctx.fill();

  const greenGrad = ctx.createLinearGradient(0, 0, 0, 162);
  greenGrad.addColorStop(0, '#009E49');
  greenGrad.addColorStop(1, '#007D38');
  ctx.fillStyle = greenGrad;
  ctx.beginPath();
  ctx.moveTo(362, 0);
  ctx.lineTo(395, 0);
  ctx.lineTo(296, 162);
  ctx.lineTo(263, 162);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D8111F';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(362, 0);
  ctx.lineTo(263, 162);
  ctx.lineTo(0, 162);
  ctx.closePath();
  ctx.fill();

  // Left Red Trapezoid Coat of Arms (Transparent Background) & Larger White Texts
  if (crestImg) {
    const cx = 146,
      cy = 48;
    ctx.drawImage(crestImg, cx - 46, cy - 37, 92, 74);
  } else {
    drawGoldCrestCanvas(ctx, 146, 48, 78);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 17.2px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('REPÚBLICA DA GUINÉ-BISSAU', 146, 115, 266);
  ctx.font = '700 16.0px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MINISTÉRIO DAS FINANÇAS', 146, 138, 266);

  // Main Navy Header Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BRIGADA DE ACÇÃO FISCAL', 756, 73, 740);

  // Gold Sub-Banner Title
  ctx.fillStyle = '#F4CA4B';
  ctx.font = '800 24.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SERVIÇO ADUANEIRO NACIONAL', 638, 132, 560);
  ctx.textAlign = 'left';

  // Top-Right Borderless Semi-Transparent Circular Mini Portrait
  if (photoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(1113.5, 152.5, 28.5, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 0.65;
    if (agent.status === 'FALECIDO') {
      ctx.filter = 'grayscale(100%) contrast(110%)';
    }
    drawCoverImage(ctx, photoImg, 1085, 124, 57, 57, 'top', 1.24, 0.1);
    ctx.restore();
  }

  // Title & Nº / NO. Row
  ctx.fillStyle = '#000000';
  ctx.font = '800 28.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BILHETE DE IDENTIDADE PROFISSIONAL', 51, 200);
  ctx.font = '800 19.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PROFESSIONAL IDENTITY CARD', 51, 222);

  const cardNumRight = W - 79;
  ctx.textAlign = 'right';
  ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
  const cardNumText = agent.cardNumber;
  const numWidth = ctx.measureText(cardNumText).width;
  ctx.fillText(cardNumText, cardNumRight, 206);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardNumRight - numWidth - 4, 212);
  ctx.lineTo(cardNumRight + 2, 212);
  ctx.stroke();

  ctx.font = '800 28.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Nº / NO.', cardNumRight - numWidth - 12, 206);
  ctx.textAlign = 'left';

  // Left Portrait Frame (x=51, y=231, w=214, h=257) — CURVED BOTTOM + FORWARD ZOOM + TRANSPARENT
  const px = 51,
    py = 231,
    pw = 214,
    ph = 257;
  ctx.save();
  drawCurvedBottomFramePath(ctx, px, py, pw, ph, 12, 0.045);
  ctx.clip();
  if (photoImg) {
    if (agent.status === 'FALECIDO') {
      ctx.filter = 'grayscale(100%) contrast(110%)';
    }
    drawCoverImage(ctx, photoImg, px, py, pw, ph, 'top', 1.26, 0.1);
    ctx.filter = 'none';
  }
  ctx.restore();

  if (sealImg) {
    const sealW = Math.round(pw * 1.24);
    const sealH = Math.round((sealW * 289) / 286);
    const sx = px - Math.round(pw * (0.24 + 6.6667 / 59.7));
    const sy = py + ph + Math.round(ph * 0.20) - sealH;
    ctx.save();
    ctx.globalAlpha = CARD_LAYER_OPACITY.photoSeal;
    ctx.filter = 'brightness(110%) contrast(105%)';
    ctx.drawImage(sealImg, sx, sy, sealW, sealH);
    ctx.filter = 'none';
    drawSealCurvedTopText(
      ctx,
      'BRIGADA DE ACÇÃO FISCAL',
      sx + sealW * (142.5 / 286),
      sy + sealH * (140 / 289),
      sealW * (79.0 / 286),
      sealW * (12.2 / 286),
      sealW * (1.25 / 286)
    );
    // Centered BAF watermark inside portrait seal
    const bafCx = sx + sealW * (142.5 / 286);
    const bafCy = sy + sealH * (146 / 289);
    const bafFontPx = sealW * (36 / 286);
    const bafGrad = ctx.createLinearGradient(
      bafCx - sealW * 0.16,
      bafCy,
      bafCx + sealW * 0.16,
      bafCy
    );
    bafGrad.addColorStop(0, '#A94F48');
    bafGrad.addColorStop(0.5, '#B0843C');
    bafGrad.addColorStop(1, '#467C65');
    ctx.font = `900 ${bafFontPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = CARD_LAYER_OPACITY.photoSeal * 0.72;
    ctx.strokeStyle = '#3C2D22';
    ctx.lineWidth = sealW * (0.85 / 286);
    ctx.strokeText('BAF', bafCx, bafCy);
    ctx.globalAlpha = CARD_LAYER_OPACITY.photoSeal * 0.82;
    ctx.fillStyle = bafGrad;
    ctx.fillText('BAF', bafCx, bafCy);
    ctx.restore();
  }

  // Agent Code Text Below Portrait (Text only, no image)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Código/Code', px + pw / 2, 511);
  ctx.fillStyle = '#C81E2B';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(agentCode, px + pw / 2, 534);
  ctx.restore();

  // Right Column Structured Fields (x=290..1119) — UNIFIED TYPOGRAPHY
  const rx = 290;
  const rEnd = W - 51;

  // NOME / NAME
  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOME / NAME:', rx, 246);
  ctx.fillStyle = '#000000';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agent.fullName.toUpperCase(), rx, 267, rEnd - rx);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rx, 276);
  ctx.lineTo(rEnd, 276);
  ctx.stroke();

  // CATEGORIA / CATEGORY (Patentes)
  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CATEGORIA / CATEGORY:', rx, 293);
  ctx.fillStyle = '#000000';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agentPatente.toUpperCase(), rx, 314, rEnd - rx);
  ctx.beginPath();
  ctx.moveTo(rx, 323);
  ctx.lineTo(rEnd, 323);
  ctx.stroke();

  // FUNÇÃO / FUNCTION (Cargo)
  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FUNÇÃO / FUNCTION:', rx, 340);
  ctx.fillStyle = '#000000';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agent.rankTitle.toUpperCase(), rx, 361, rEnd - rx);
  ctx.beginPath();
  ctx.moveTo(rx, 370);
  ctx.lineTo(rEnd, 370);
  ctx.stroke();

  // Issue & Valid Until (Unified font sizes)
  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DATA DE EMISSÃO / DATE OF ISSUE:', rx, 388);
  ctx.fillText('VÁLIDO ATÉ / VALID UNTIL:', 715, 388);

  ctx.fillStyle = '#000000';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(issueFormatted, rx, 409);
  ctx.fillText(validUntilFormatted, 715, 409);

  // Rounded BI Box (y=421..505 — 16px clear above QR code)
  drawRoundedRectPath(ctx, rx, 421, rEnd - rx, 84, 11);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BI Nº / ID NO.:', rx + 14, 441);
  ctx.fillText('EMISSÃO DO BI / DATE OF ISSUE:', 715, 441);

  ctx.fillStyle = '#000000';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(biNumber, rx + 14, 462);
  ctx.fillText(biIssueDate, 715, 462);

  ctx.font = '700 13.1px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU', rx + 14, 483);
  ctx.fillStyle = '#000000';
  ctx.font = '700 11.2px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU', rx + 14, 497);

  // Bottom Unified Row: Titular Signature (left) + Comandante-Geral Signature + Enlarged QR Code (right)
  ctx.fillStyle = '#000000';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("ASSINATURA DO TITULAR / HOLDER'S SIGNATURE:", 51, 562, 420);

  if (sigImg) {
    ctx.drawImage(sigImg, 55, 567, 210, 40);
  } else {
    ctx.fillStyle = '#000000';
    ctx.font = '600 30px "Dancing Script", cursive';
    ctx.fillText(agent.fullName, 55, 602, 410);
  }

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(51, 611);
  ctx.lineTo(471, 611);
  ctx.stroke();

  // Comandante-Geral Signature
  ctx.fillStyle = '#000000';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:', 495, 562, 500);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = '600 29px "Dancing Script", cursive';
  ctx.fillText('O Comandante-Geral', 747, 602, 420);
  ctx.restore();

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(495, 611);
  ctx.lineTo(995, 611);
  ctx.stroke();

  // Bottom-Right Enlarged QR Code
  if (qrImg) {
    ctx.drawImage(qrImg, 1022, 521, 101, 101);
  }

  // Treated Official Commander Stamp (100% Visibility) Over Right Side of Commander Signature
  if (stampImg) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(833, 585);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.drawImage(stampImg, -50, -50, 100, 100);
    ctx.restore();
  }

  drawBottomTriColorStripe(ctx, W, H);
  return canvas;
}

export async function exportAgentCredentialPNG(agent: Agent, side: 'front' | 'back' = 'front') {
  const canvas = await renderOfficialCardToCanvas(agent, side);
  const blob = await canvasToBlob(canvas, 'image/png');
  downloadBlob(
    blob,
    `Cartao_BAF_9x5_${agent.cardNumber}_${side === 'front' ? 'Frente' : 'Verso'}.png`
  );
}

export async function exportAgentCredentialPDF(agent: Agent) {
  const [{ jsPDF }, frontCanvas, backCanvas] = await Promise.all([
    import('jspdf'),
    renderOfficialCardToCanvas(agent, 'front'),
    renderOfficialCardToCanvas(agent, 'back'),
  ]);

  // Exact 9x5 PVC plate format: 90mm x 50mm
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [90, 50],
  });

  doc.addImage(frontCanvas.toDataURL('image/png'), 'PNG', 0, 0, 90, 50);
  doc.addPage([90, 50], 'landscape');
  doc.addImage(backCanvas.toDataURL('image/png'), 'PNG', 0, 0, 90, 50);

  doc.save(`Cartao_BAF_9x5_${agent.cardNumber}.pdf`);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao gerar imagem do modelo.'));
      },
      mime,
      quality
    );
  });
}

/**
 * Renders the blank official 9:5 (1800x1000px) DGA card template as a single
 * high-resolution graphic with NO agent data, NO photo, NO QR code, and NO card number.
 */
export async function renderBlankTemplateToCanvas(): Promise<HTMLCanvasElement> {
  const VW = 1170;
  const VH = 650;
  const OUT_W = 1800;
  const OUT_H = 1000;

  const canvas = document.createElement('canvas');
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext('2d')!;

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const [wavesImg, rosetteImg, crestImg] = await Promise.all([
    loadImg(CARD_BG_WAVES_URL),
    loadImg(CARD_BG_ROSETTE_URL),
    loadImg(GB_CREST_URL),
  ]);

  ctx.save();
  ctx.scale(OUT_W / VW, OUT_H / VH);

  // 1. White Base + Independent Guilloché Waves (98%) + Right Rosette (26%)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, VW, VH);
  if (wavesImg) {
    ctx.save();
    ctx.globalAlpha = CARD_LAYER_OPACITY.waves;
    drawCoverImage(ctx, wavesImg, 0, 0, VW, VH, 'center', 1.032, 0.5, 0.1);
    ctx.restore();
  }
  if (rosetteImg) {
    ctx.save();
    ctx.globalAlpha = CARD_LAYER_OPACITY.rosette;
    drawCoverImage(ctx, rosetteImg, 0, 0, VW, VH, 'center');
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = 0.27 * CARD_LAYER_OPACITY.waves;
  ctx.fillStyle = '#B59E6B';
  ctx.font = '900 49px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAF', 583, 352);
  ctx.restore();

  // 2. Top Header Polygons
  ctx.fillStyle = '#061B44';
  ctx.fillRect(315, 28, 855, 65);

  ctx.fillStyle = '#D8111F';
  ctx.fillRect(300, 93, 685, 7);
  ctx.fillStyle = '#FCD116';
  ctx.fillRect(985, 93, 185, 7);

  ctx.fillStyle = '#132C4B';
  ctx.beginPath();
  ctx.moveTo(288, 100);
  ctx.lineTo(983, 100);
  ctx.lineTo(952, 148);
  ctx.lineTo(265, 148);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#008E3B';
  ctx.beginPath();
  ctx.moveTo(983, 100);
  ctx.lineTo(1170, 100);
  ctx.lineTo(1170, 121);
  ctx.lineTo(970, 121);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#005E28';
  ctx.beginPath();
  ctx.moveTo(392, 0);
  ctx.lineTo(416, 28);
  ctx.lineTo(374, 28);
  ctx.closePath();
  ctx.fill();

  const greenGrad = ctx.createLinearGradient(0, 0, 0, 162);
  greenGrad.addColorStop(0, '#009E49');
  greenGrad.addColorStop(1, '#007D38');
  ctx.fillStyle = greenGrad;
  ctx.beginPath();
  ctx.moveTo(362, 0);
  ctx.lineTo(395, 0);
  ctx.lineTo(296, 162);
  ctx.lineTo(263, 162);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D8111F';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(362, 0);
  ctx.lineTo(263, 162);
  ctx.lineTo(0, 162);
  ctx.closePath();
  ctx.fill();

  // 3. Left Coat of Arms (Transparent Background) & Larger Official Institution Texts
  if (crestImg) {
    const cx = 146;
    const cy = 48;
    ctx.drawImage(crestImg, cx - 46, cy - 37, 92, 74);
  } else {
    drawGoldCrestCanvas(ctx, 146, 48, 78);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 17.2px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('REPÚBLICA DA GUINÉ-BISSAU', 146, 115, 266);
  ctx.font = '700 16.0px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MINISTÉRIO DAS FINANÇAS', 146, 138, 266);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BRIGADA DE ACÇÃO FISCAL', 756, 73, 740);

  ctx.fillStyle = '#F4CA4B';
  ctx.font = '800 24.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SERVIÇO ADUANEIRO NACIONAL', 638, 132, 560);
  ctx.textAlign = 'left';

  // 4. Card Title & Blank Nº / NO. Underline
  ctx.fillStyle = '#000000';
  ctx.font = '800 28.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BILHETE DE IDENTIDADE PROFISSIONAL', 51, 200);
  ctx.font = '800 19.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PROFESSIONAL IDENTITY CARD', 51, 222);

  const blankNumWidth = 175;
  const blankNumRight = VW - 79;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(blankNumRight - blankNumWidth, 212);
  ctx.lineTo(blankNumRight, 212);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.font = '800 28.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Nº / NO.', blankNumRight - blankNumWidth - 10, 206);
  ctx.textAlign = 'left';

  // Blank Código/Code label below photo area (no data)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Código/Code', 158, 511);
  ctx.restore();

  // 5. Right Column Structured Labels Only (No Agent Data, No Photo, No QR)
  const rx = 290;
  const rEnd = VW - 51;

  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOME / NAME:', rx, 246);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rx, 276);
  ctx.lineTo(rEnd, 276);
  ctx.stroke();

  ctx.fillText('CATEGORIA / CATEGORY:', rx, 293);
  ctx.beginPath();
  ctx.moveTo(rx, 323);
  ctx.lineTo(rEnd, 323);
  ctx.stroke();

  ctx.fillText('FUNÇÃO / FUNCTION:', rx, 340);
  ctx.beginPath();
  ctx.moveTo(rx, 370);
  ctx.lineTo(rEnd, 370);
  ctx.stroke();

  ctx.fillText('DATA DE EMISSÃO / DATE OF ISSUE:', rx, 388);
  ctx.fillText('VÁLIDO ATÉ / VALID UNTIL:', 715, 388);

  drawRoundedRectPath(ctx, rx, 421, rEnd - rx, 84, 11);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = '700 14.3px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BI Nº / ID NO.:', rx + 14, 441);
  ctx.fillText('EMISSÃO DO BI / DATE OF ISSUE:', 715, 441);

  ctx.fillStyle = '#000000';
  ctx.font = '700 13.1px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU', rx + 14, 483);
  ctx.fillStyle = '#000000';
  ctx.font = '700 11.2px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU', rx + 14, 497);

  // 6. Unified Bottom Signature Labels & Lines (Titular left + Comandante-Geral)
  ctx.fillStyle = '#000000';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("ASSINATURA DO TITULAR / HOLDER'S SIGNATURE:", 51, 562, 324);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(51, 611);
  ctx.lineTo(375, 611);
  ctx.stroke();

  ctx.fillText('ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:', 400, 562, 425);
  ctx.beginPath();
  ctx.moveTo(400, 611);
  ctx.lineTo(825, 611);
  ctx.stroke();

  // 7. Bottom Guinea-Bissau Tri-Color Stripe
  drawBottomTriColorStripe(ctx, VW, VH);

  ctx.restore();
  return canvas;
}

/**
 * Exports the high-resolution (1800x1000) blank DGA card template as a single
 * lightweight kilobyte-sized JPEG image.
 */
export async function exportBlankCardTemplateJPG(): Promise<{
  sizeKb: number;
  width: number;
  height: number;
}> {
  const canvas = await renderBlankTemplateToCanvas();
  let blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
  if (blob.size > 550 * 1024) {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
  }
  downloadBlob(blob, 'Modelo_Cartao_BAF_9x5_Sem_Dados.jpg');
  return {
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    width: canvas.width,
    height: canvas.height,
  };
}

const PX_TO_MM = 25.4 / 96;
const PX_TO_PT = 0.75;

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [0, 0, 0];
}

const imgPngCache = new WeakMap<HTMLImageElement, Map<number, string>>();
const rotatedStampCache = new WeakMap<HTMLImageElement, string>();

function imageElementToPngDataUrl(img: HTMLImageElement, targetScale = 2): string {
  const byScale = imgPngCache.get(img);
  const cached = byScale?.get(targetScale);
  if (cached) return cached;

  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * targetScale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * targetScale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/png');

  if (byScale) {
    byScale.set(targetScale, dataUrl);
  } else {
    imgPngCache.set(img, new Map([[targetScale, dataUrl]]));
  }
  return dataUrl;
}

function getRotatedStampDataUrl(stampImg: HTMLImageElement): string {
  const cached = rotatedStampCache.get(stampImg);
  if (cached) return cached;
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 420;
  sCanvas.height = 420;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.translate(210, 210);
  sCtx.rotate((-6 * Math.PI) / 180);
  sCtx.drawImage(stampImg, -210, -210, 420, 420);
  const dataUrl = sCanvas.toDataURL('image/png');
  rotatedStampCache.set(stampImg, dataUrl);
  return dataUrl;
}

function pdfFillPolygon(
  doc: import('jspdf').jsPDF,
  points: [number, number][],
  hexColor: string
) {
  if (points.length < 3) return;
  const [r, g, b] = hexToRgbTuple(hexColor);
  doc.setFillColor(r, g, b);
  const ops = [
    { op: 'm' as const, c: [points[0][0], points[0][1]] },
    ...points.slice(1).map(([x, y]) => ({ op: 'l' as const, c: [x, y] })),
    { op: 'h' as const, c: [] },
  ];
  doc.path(ops);
  doc.fill();
}

function drawPdfBottomTriColorStripe(doc: import('jspdf').jsPDF) {
  const h = CR80_HEIGHT_MM * 0.0245;
  const y0 = CR80_HEIGHT_MM - h;
  const y1 = CR80_HEIGHT_MM;
  const sx = (vx: number) => (vx / 1170) * CR80_WIDTH_MM;

  pdfFillPolygon(
    doc,
    [
      [0, y0],
      [sx(382), y0],
      [sx(370), y1],
      [0, y1],
    ],
    '#E10E1B'
  );
  pdfFillPolygon(
    doc,
    [
      [sx(382), y0],
      [sx(784), y0],
      [sx(772), y1],
      [sx(370), y1],
    ],
    '#FCD116'
  );
  pdfFillPolygon(
    doc,
    [
      [sx(784), y0],
      [CR80_WIDTH_MM, y0],
      [CR80_WIDTH_MM, y1],
      [sx(772), y1],
    ],
    '#009E49'
  );
}

const cr80BgCache = new Map<string, Promise<string>>();

async function buildCR80BackgroundDataUrl(
  bgUrl: string,
  rosetteUrl: string,
  showOfficialOverlay: boolean
): Promise<string> {
  const cacheKey = `${bgUrl}|${rosetteUrl}|${showOfficialOverlay ? '1' : '0'}`;
  const cached = cr80BgCache.get(cacheKey);
  if (cached) return cached;

  const task = (async () => {
    const W = 2022;
    const H = 1275;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    const [bgImg, rosetteImg] = await Promise.all([
      bgUrl ? loadImg(bgUrl) : Promise.resolve(null),
      showOfficialOverlay ? loadImg(rosetteUrl) : Promise.resolve(null),
    ]);

    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = CARD_LAYER_OPACITY.waves;
      ctx.drawImage(bgImg, 0, 0, W, H);
      ctx.restore();
    }
    if (rosetteImg) {
      ctx.save();
      ctx.globalAlpha = CARD_LAYER_OPACITY.rosette;
      drawCoverImage(ctx, rosetteImg, 0, 0, W, H, 'center');
      ctx.restore();
    }
    if (showOfficialOverlay) {
      ctx.save();
      ctx.fillStyle = '#C7B48B';
      ctx.font = `900 ${Math.round(13.7 * (W / (CR80_WIDTH_MM / PX_TO_MM)))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BAF', W * 0.498, H * 0.542);
      ctx.restore();
    }
    return canvas.toDataURL('image/png');
  })().catch((err) => {
    cr80BgCache.delete(cacheKey);
    throw err;
  });

  if (cr80BgCache.size >= 8) {
    const firstKey = cr80BgCache.keys().next().value;
    if (firstKey) cr80BgCache.delete(firstKey);
  }
  cr80BgCache.set(cacheKey, task);
  return task;
}

async function buildCR80PortraitSealDataUrl(
  photoImg: HTMLImageElement | null,
  sealImg: HTMLImageElement | null,
  showOfficialOverlay: boolean,
  isDeceased: boolean
): Promise<{
  portraitUrl: string | null;
  sealUrl: string | null;
  miniPortraitUrl: string | null;
}> {
  let portraitUrl: string | null = null;
  let sealUrl: string | null = null;
  let miniPortraitUrl: string | null = null;

  if (photoImg) {
    const pw = 540;
    const ph = 648;
    const pCanvas = document.createElement('canvas');
    pCanvas.width = pw;
    pCanvas.height = ph;
    const pCtx = pCanvas.getContext('2d')!;
    drawCurvedBottomFramePath(pCtx, 0, 0, pw, ph, 27, 0.045);
    pCtx.clip();
    if (isDeceased) {
      pCtx.filter = 'grayscale(100%) contrast(110%)';
    }
    drawCoverImage(pCtx, photoImg, 0, 0, pw, ph, 'top', 1.26, 0.1);
    portraitUrl = pCanvas.toDataURL('image/png');

    const mw = 192;
    const mCanvas = document.createElement('canvas');
    mCanvas.width = mw;
    mCanvas.height = mw;
    const mCtx = mCanvas.getContext('2d')!;
    mCtx.beginPath();
    mCtx.arc(mw / 2, mw / 2, mw / 2, 0, Math.PI * 2);
    mCtx.closePath();
    mCtx.clip();
    mCtx.globalAlpha = 0.65;
    if (isDeceased) {
      mCtx.filter = 'grayscale(100%) contrast(110%)';
    }
    drawCoverImage(mCtx, photoImg, 0, 0, mw, mw, 'top', 1.24, 0.1);
    miniPortraitUrl = mCanvas.toDataURL('image/png');
  }

  if (showOfficialOverlay && sealImg) {
    const sw = 680;
    const sh = Math.round((sw * 289) / 286);
    const sCanvas = document.createElement('canvas');
    sCanvas.width = sw;
    sCanvas.height = sh;
    const sCtx = sCanvas.getContext('2d')!;
    sCtx.globalAlpha = CARD_LAYER_OPACITY.photoSeal;
    sCtx.drawImage(sealImg, 0, 0, sw, sh);
    drawSealCurvedTopText(
      sCtx,
      'BRIGADA DE ACÇÃO FISCAL',
      sw * (142.5 / 286),
      sh * (140 / 289),
      sw * (79.0 / 286),
      sw * (12.2 / 286),
      sw * (1.25 / 286)
    );
    const bafCx = sw * (142.5 / 286);
    const bafCy = sh * (146 / 289);
    const bafFontPx = sw * (36 / 286);
    const bafGrad = sCtx.createLinearGradient(bafCx - sw * 0.16, bafCy, bafCx + sw * 0.16, bafCy);
    bafGrad.addColorStop(0, '#A94F48');
    bafGrad.addColorStop(0.5, '#B0843C');
    bafGrad.addColorStop(1, '#467C65');
    sCtx.font = `900 ${bafFontPx}px "Plus Jakarta Sans", sans-serif`;
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.globalAlpha = CARD_LAYER_OPACITY.photoSeal * 0.72;
    sCtx.strokeStyle = '#3C2D22';
    sCtx.lineWidth = sw * (0.85 / 286);
    sCtx.strokeText('BAF', bafCx, bafCy);
    sCtx.globalAlpha = CARD_LAYER_OPACITY.photoSeal * 0.82;
    sCtx.fillStyle = bafGrad;
    sCtx.fillText('BAF', bafCx, bafCy);
    sealUrl = sCanvas.toDataURL('image/png');
  }

  return { portraitUrl, sealUrl, miniPortraitUrl };
}

function renderSignatureTextToPng(
  text: string,
  fontPx: number,
  boxWpx: number,
  boxHpx: number,
  align: 'center' | 'left' = 'center'
): string {
  const scale = 6;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(40, Math.round(boxWpx * scale));
  canvas.height = Math.max(20, Math.round(boxHpx * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#000000';
  ctx.font = `700 ${fontPx}px "Dancing Script", cursive`;
  ctx.textAlign = align;
  ctx.textBaseline = 'bottom';
  const tx = align === 'center' ? boxWpx / 2 : 0;
  ctx.fillText(text, tx, boxHpx - 1, boxWpx - 2);
  return canvas.toDataURL('image/png');
}

function drawFittedVectorText(
  doc: import('jspdf').jsPDF,
  text: string,
  xMm: number,
  yMm: number,
  maxWidthMm: number,
  baseFontPt: number,
  align: 'left' | 'center' | 'right' = 'left'
) {
  let pt = baseFontPt;
  doc.setFontSize(pt);
  let w = doc.getTextWidth(text);
  while (w > maxWidthMm && pt > 3.2) {
    pt = +(pt - 0.15).toFixed(2);
    doc.setFontSize(pt);
    w = doc.getTextWidth(text);
  }
  doc.text(text, xMm, yMm, { align, baseline: 'alphabetic' });
}

function drawPdfBackClauses(
  doc: import('jspdf').jsPDF,
  ox: number,
  oy: number
) {
  const leftMm = ox + 7 * PX_TO_MM;
  const maxWMm = CR80_WIDTH_MM - 14 * PX_TO_MM;
  const topMm = oy + CR80_HEIGHT_MM * 0.252;
  const bottomMm = oy + CR80_HEIGHT_MM * 0.968;
  const maxHMm = bottomMm - topMm;

  const clauses: [string, string][] = [
    [
      '1º',
      ' - É dispensado de licença de uso e porte de arma e não é responsável pelas consequências que resultem de uso legítimo que fizer dela, em protecção dos interesses da fazenda nacional ou em defesa própria no exercício das suas funções.',
    ],
    [
      '2º',
      ' - Pode prender em flagrante delito, tanto os indivíduos que o ultragem no exercício das suas funções como os delinquentes que devem legalmente ser capturados por tactos puníveis pelas leis fiscais, conduzindo-os imediatamente à presença da respectiva autoridade aduaneira ou fiscal.',
    ],
    [
      '3º',
      ' - Pode proceder a varejos, buscas ou apreensões em qualquer meio de transporte ou em estabelecimento, armazém ou loja, casa de habitações ou recinto fechado, por bem fundada suspeita de infracção fiscal, ou para pressão dos infractores, para impedir que este ou seus cúmplices façam desaparecer os vestígios de infracção.',
    ],
    [
      '4º',
      ' - Tem o direito de interrogar as pessoas que dentro se tornem suspeitas de qualquer infracção fiscal, e de sujeitar a exame as pessoas e as mercadorias ou meios de transporte que as acompanhem.',
    ],
    [
      '5º',
      ' - Pode quando encontrar alguma pessoa em flagrante delito de qualquer infracção fiscal, proceder à sua imediata detenção e apreensão de todas as armas ou instrumentos que tenham servido à prática de infracção e todas as mercadorias e respectivos meios de transporte. Pode também deter as pessoas que se lhe tornem fundamentalmente suspeitas de qualquer infracção fiscal. Deve ainda deter e apreender as mercadorias que encontre em quaisquer buscas, varejos ou infracção ou dentro das zonas fiscais, de tudo lavrará o competente auto de notícia.',
    ],
    [
      '6º',
      ' - Para efeito da obrigação geral da fiscalização e para cumprimentos de deveres e exercício de direito os agentes da Guarda-Fiscal, consideram-se como estando permanentemente no exercício das suas funções e terão franca entrada em qualquer recinto fechado de qualquer natureza ou com excesso efectivo por dinheiro.',
    ],
  ];

  const introText =
    'O Agente portador deste bilhete de identidade goza das seguintes prerrogativas:';
  const closingText =
    'As diversas autoridades civis ou militares prestarão todos os esclarecimentos e auxílio que por ele for requisitado a bem do serviço público e para perfeito desempenho das suas funções.';

  const layoutAtScale = (scale: number, dryRun: boolean, startY: number): number => {
    const bodyPt = +(3.75 * scale).toFixed(2);
    const introPt = +(3.65 * scale).toFixed(2);
    const lhMm = +(4.9 * PX_TO_MM * 1.15 * scale).toFixed(3);
    const paraGapMm = +(1.1 * PX_TO_MM * scale).toFixed(3);
    let y = startY;

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(introPt);
    const introLines = doc.splitTextToSize(introText, maxWMm) as string[];
    for (const line of introLines) {
      if (!dryRun) doc.text(line, leftMm, y);
      y += lhMm;
    }
    y += paraGapMm * 0.6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(bodyPt);
    for (const [num, body] of clauses) {
      const full = `${num}${body}`;
      const wrapped = doc.splitTextToSize(full, maxWMm) as string[];
      for (let li = 0; li < wrapped.length; li++) {
        const line = wrapped[li];
        const isLast = li === wrapped.length - 1;
        if (!dryRun) {
          if (!isLast && line.includes(' ')) {
            const words = line.split(' ');
            const spaceW = doc.getTextWidth(' ');
            const wordsW = words.reduce((acc, w) => acc + doc.getTextWidth(w), 0);
            const extraGap =
              words.length > 1 ? Math.max(spaceW, (maxWMm - wordsW) / (words.length - 1)) : spaceW;
            let cx = leftMm;
            for (const w of words) {
              doc.text(w, cx, y);
              cx += doc.getTextWidth(w) + extraGap;
            }
          } else {
            doc.text(line, leftMm, y);
          }
        }
        y += lhMm;
      }
      y += paraGapMm;
    }

    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(introPt);
    const closeLines = doc.splitTextToSize(closingText, maxWMm) as string[];
    for (let li = 0; li < closeLines.length; li++) {
      const line = closeLines[li];
      const isLast = li === closeLines.length - 1;
      if (!dryRun) {
        if (!isLast && line.includes(' ')) {
          const words = line.split(' ');
          const spaceW = doc.getTextWidth(' ');
          const wordsW = words.reduce((acc, w) => acc + doc.getTextWidth(w), 0);
          const extraGap =
            words.length > 1 ? Math.max(spaceW, (maxWMm - wordsW) / (words.length - 1)) : spaceW;
          let cx = leftMm;
          for (const w of words) {
            doc.text(w, cx, y);
            cx += doc.getTextWidth(w) + extraGap;
          }
        } else {
          doc.text(line, leftMm, y);
        }
      }
      y += lhMm;
    }

    return y - startY;
  };

  let scale = 1.0;
  let measuredH = layoutAtScale(scale, true, 0);
  while (measuredH > maxHMm && scale > 0.72) {
    scale = +(scale - 0.03).toFixed(2);
    measuredH = layoutAtScale(scale, true, 0);
  }
  const firstBaselineY = topMm + Math.max(0, (maxHMm - measuredH) / 2) + 4.9 * PX_TO_MM * scale * 0.85;
  layoutAtScale(scale, false, firstBaselineY);
}

async function renderCR80VectorPdfPage(
  doc: import('jspdf').jsPDF,
  member: CardMember,
  side: 'front' | 'back',
  config: CardStudioConfig
) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const ox = config.offsetXmm || 0;
  const oy = config.offsetYmm || 0;
  const mmX = (px: number) => ox + px * PX_TO_MM;
  const mmY = (px: number) => oy + px * PX_TO_MM;
  const mmSize = (px: number) => px * PX_TO_MM;
  const el = config.elements;
  const isDeceased = member.status === 'FALECIDO';

  const bgUrl = side === 'front' ? config.frontBg : config.backBg;
  const bgDataUrl = await buildCR80BackgroundDataUrl(
    bgUrl,
    CARD_BG_ROSETTE_URL,
    config.showOfficialOverlay
  );
  doc.addImage(bgDataUrl, 'PNG', 0, 0, CR80_WIDTH_MM, CR80_HEIGHT_MM);

  const crestImg = config.showLogo && config.logoUrl ? await loadImg(config.logoUrl) : null;

  if (side === 'back') {
    const hdrH = CR80_HEIGHT_MM * 0.246;
    const sx = (vx: number) => (vx / 1170) * CR80_WIDTH_MM;
    const sy = (vy: number) => (vy / 172) * hdrH;

    doc.setFillColor(216, 17, 31);
    doc.rect(sx(396), sy(26), sx(774), sy(8), 'F');
    pdfFillPolygon(
      doc,
      [
        [sx(396), sy(34)],
        [CR80_WIDTH_MM, sy(34)],
        [CR80_WIDTH_MM, sy(156)],
        [sx(320), sy(156)],
      ],
      '#0B2246'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(315), sy(156)],
        [CR80_WIDTH_MM, sy(156)],
        [CR80_WIDTH_MM, sy(164)],
        [sx(310), sy(164)],
      ],
      '#008E3B'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(310), sy(164)],
        [CR80_WIDTH_MM, sy(164)],
        [CR80_WIDTH_MM, sy(172)],
        [sx(305), sy(172)],
      ],
      '#FCD116'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(392), 0],
        [sx(440), sy(26)],
        [sx(376), sy(26)],
      ],
      '#9E0B16'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(412), 0],
        [sx(431), 0],
        [sx(323), sy(172)],
        [sx(304), sy(172)],
      ],
      '#FCD116'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(392), 0],
        [sx(412), 0],
        [sx(304), sy(172)],
        [sx(285), sy(172)],
      ],
      '#008E3B'
    );
    pdfFillPolygon(
      doc,
      [
        [0, 0],
        [sx(392), 0],
        [sx(285), sy(172)],
        [0, sy(172)],
      ],
      '#D8111F'
    );

    if (crestImg) {
      const crestPng = imageElementToPngDataUrl(crestImg, 2);
      if (crestPng) {
        const cw = mmSize(24.4);
        const ch = mmSize(19.5);
        const boxCx = ox + (CR80_WIDTH_MM * 0.276) / 2;
        doc.addImage(crestPng, 'PNG', boxCx - cw / 2, oy + 1.15, cw, ch);
      }
    }

    const trapCx = ox + (CR80_WIDTH_MM * 0.276) / 2;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    drawFittedVectorText(
      doc,
      'REPÚBLICA DA GUINÉ-BISSAU',
      trapCx,
      oy + 8.3,
      CR80_WIDTH_MM * 0.24,
      4.8 * PX_TO_PT,
      'center'
    );
    drawFittedVectorText(
      doc,
      'MINISTÉRIO DAS FINANÇAS',
      trapCx,
      oy + 9.9,
      CR80_WIDTH_MM * 0.22,
      4.45 * PX_TO_PT,
      'center'
    );

    const rightTitleX = ox + CR80_WIDTH_MM * 0.345;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    drawFittedVectorText(
      doc,
      config.backTitle.toUpperCase(),
      rightTitleX,
      oy + 6.9,
      CR80_WIDTH_MM * 0.61,
      9.1 * PX_TO_PT,
      'left'
    );
    doc.setTextColor(244, 202, 75);
    drawFittedVectorText(
      doc,
      config.backSubtitle.toUpperCase(),
      rightTitleX,
      oy + 9.5,
      CR80_WIDTH_MM * 0.61,
      6.4 * PX_TO_PT,
      'left'
    );

    drawPdfBackClauses(doc, ox, oy);
    if (config.showTriColorStripe) {
      drawPdfBottomTriColorStripe(doc);
    }
    return;
  }

  // ==================== FRONT CR-80 VECTOR + 600 DPI ====================
  if (config.showOfficialOverlay) {
    const hdrH = CR80_HEIGHT_MM * 0.249;
    const sx = (vx: number) => (vx / 1170) * CR80_WIDTH_MM;
    const sy = (vy: number) => (vy / 162) * hdrH;

    doc.setFillColor(6, 27, 68);
    doc.rect(sx(315), sy(28), sx(855), sy(65), 'F');
    doc.setFillColor(216, 17, 31);
    doc.rect(sx(300), sy(93), sx(685), sy(7), 'F');
    doc.setFillColor(252, 209, 22);
    doc.rect(sx(985), sy(93), sx(185), sy(7), 'F');
    pdfFillPolygon(
      doc,
      [
        [sx(288), sy(100)],
        [sx(983), sy(100)],
        [sx(952), sy(148)],
        [sx(265), sy(148)],
      ],
      '#132C4B'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(983), sy(100)],
        [CR80_WIDTH_MM, sy(100)],
        [CR80_WIDTH_MM, sy(121)],
        [sx(970), sy(121)],
      ],
      '#008E3B'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(392), 0],
        [sx(416), sy(28)],
        [sx(374), sy(28)],
      ],
      '#005E28'
    );
    pdfFillPolygon(
      doc,
      [
        [sx(362), 0],
        [sx(395), 0],
        [sx(296), sy(162)],
        [sx(263), sy(162)],
      ],
      '#008E3B'
    );
    pdfFillPolygon(
      doc,
      [
        [0, 0],
        [sx(362), 0],
        [sx(263), sy(162)],
        [0, sy(162)],
      ],
      '#D8111F'
    );
  }

  if (crestImg) {
    const crestPng = imageElementToPngDataUrl(crestImg, 2);
    if (crestPng) {
      doc.addImage(
        crestPng,
        'PNG',
        mmX(el.logo.left),
        mmY(el.logo.top),
        mmSize(el.logo.width || 25.5),
        mmSize(el.logo.height || 20.5)
      );
    }
  }

  if (config.showOfficialOverlay) {
    const trapCx = mmX(1.5 + 39);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    drawFittedVectorText(
      doc,
      'REPÚBLICA DA GUINÉ-BISSAU',
      trapCx,
      mmY(33.2),
      mmSize(75),
      4.8 * PX_TO_PT,
      'center'
    );
    drawFittedVectorText(
      doc,
      'MINISTÉRIO DAS FINANÇAS',
      trapCx,
      mmY(39.5),
      mmSize(70),
      4.45 * PX_TO_PT,
      'center'
    );
  }

  if (config.showOrgName) {
    const [r, g, b] = hexToRgbTuple(el.orgName.color || '#FFFFFF');
    doc.setTextColor(r, g, b);
    doc.setFont('helvetica', 'bold');
    const orgCx = mmX(el.orgName.left + (el.orgName.width || 217) / 2);
    const orgCy = mmY(el.orgName.top + (el.orgName.height || 20.5) * 0.68);
    drawFittedVectorText(
      doc,
      config.orgName.toUpperCase(),
      orgCx,
      orgCy,
      mmSize(el.orgName.width || 217),
      (el.orgName.fontSize || 10.7) * PX_TO_PT,
      'center'
    );
  }

  if (config.showOrgSubtitle) {
    const [r, g, b] = hexToRgbTuple(el.orgSubtitle.color || '#F4CA4B');
    doc.setTextColor(r, g, b);
    doc.setFont('helvetica', 'bold');
    const subCx = mmX(el.orgSubtitle.left + (el.orgSubtitle.width || 173) / 2);
    const subCy = mmY(el.orgSubtitle.top + (el.orgSubtitle.height || 15.2) * 0.68);
    drawFittedVectorText(
      doc,
      config.orgSubtitle.toUpperCase(),
      subCx,
      subCy,
      mmSize(el.orgSubtitle.width || 173),
      (el.orgSubtitle.fontSize || 6.9) * PX_TO_PT,
      'center'
    );
  }

  const transparentPhotoSrc = member.photoUrl
    ? member.photoUrl.startsWith('/assets/portraits/')
      ? member.photoUrl
      : await removePortraitBackgroundToPng(member.photoUrl)
    : '';
  const trimmedSigSrc = member.holderSignatureUrl
    ? await trimSignatureToInkBox(member.holderSignatureUrl)
    : '';
  const verifyUrl =
    member.verifyUrl || `${window.location.origin}/?verify=${encodeURIComponent(member.id)}`;

  const [photoImg, sealImg, stampImg, sigImg, presSigImg] = await Promise.all([
    loadImg(transparentPhotoSrc),
    config.showOfficialOverlay ? loadImg(CARD_SEAL_URL) : Promise.resolve(null),
    config.showCommanderStamp ? loadImg(COMMANDER_STAMP_URL) : Promise.resolve(null),
    trimmedSigSrc ? loadImg(trimmedSigSrc) : Promise.resolve(null),
    config.presidentSignatureUrl ? loadImg(config.presidentSignatureUrl) : Promise.resolve(null),
  ]);

  const { portraitUrl, sealUrl, miniPortraitUrl } = await buildCR80PortraitSealDataUrl(
    photoImg,
    sealImg,
    config.showOfficialOverlay,
    isDeceased
  );

  if (config.showOfficialOverlay && miniPortraitUrl) {
    const miniSize = mmSize(16);
    const miniX = ox + CR80_WIDTH_MM * (1 - 0.024) - miniSize;
    const miniY = oy + CR80_HEIGHT_MM * 0.191;
    doc.addImage(miniPortraitUrl, 'PNG', miniX, miniY, miniSize, miniSize);
  }

  // Bilingual Title (Pure #000000 vector)
  if (config.showOfficialOverlay) {
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.0 * PX_TO_PT);
    doc.text('BILHETE DE IDENTIDADE PROFISSIONAL', mmX(14.3), mmY(54.5 + 7.2));
    doc.setFontSize(5.48 * PX_TO_PT);
    doc.text('PROFESSIONAL IDENTITY CARD', mmX(14.3), mmY(54.5 + 13.0));
  }

  // ID Number (Pure #000000 vector)
  if (config.showIdNumber) {
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    const rightX = mmX(el.idNumber.left + (el.idNumber.width || 118));
    const baseLineY = mmY(el.idNumber.top + 7.2);
    const numPt = (el.idNumber.fontSize || 7.0) * PX_TO_PT;
    doc.setFontSize(numPt);
    const numW = doc.getTextWidth(member.idNumber);
    doc.text(member.idNumber, rightX - mmSize(0.8), baseLineY, { align: 'right' });
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(mmSize(0.65));
    doc.line(rightX - numW - mmSize(1.6), baseLineY + mmSize(0.9), rightX, baseLineY + mmSize(0.9));
    doc.setFontSize(8.0 * PX_TO_PT);
    doc.text('Nº / NO.', rightX - numW - mmSize(4.0), baseLineY, { align: 'right' });
  }

  // Portrait + Seal + Código/Code
  if (config.showPhoto) {
    const pw = el.photo.width || 59.7;
    const ph = el.photo.height || 71.6;
    if (portraitUrl) {
      doc.addImage(portraitUrl, 'PNG', mmX(el.photo.left), mmY(el.photo.top), mmSize(pw), mmSize(ph));
    }
    if (sealUrl) {
      const sealW = pw * 1.24;
      const sealH = (sealW * 289) / 286;
      const sx = el.photo.left - pw * 0.24 - 6.6667;
      const sy = el.photo.top + ph + ph * 0.20 - sealH;
      doc.addImage(sealUrl, 'PNG', mmX(sx), mmY(sy), mmSize(sealW), mmSize(sealH));
    }
    if (member.agentCode) {
      const cx = mmX(el.photo.left + pw / 2);
      const codeTop = el.photo.top + ph + 2.4;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.15 * PX_TO_PT);
      doc.text('Código/Code', cx, mmY(codeTop + 3.6), { align: 'center' });
      doc.setTextColor(200, 30, 43);
      doc.setFont('courier', 'bold');
      doc.setFontSize(5.7 * PX_TO_PT);
      doc.text(member.agentCode, cx, mmY(codeTop + 9.2), { align: 'center' });
    }
  }

  // Helper for underlined vector field
  const drawField = (
    leftPx: number,
    topPx: number,
    widthPx: number,
    label: string,
    value: string,
    fontPt: number
  ) => {
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.3 * PX_TO_PT);
    doc.text(label, mmX(leftPx), mmY(topPx + 3.7));
    drawFittedVectorText(
      doc,
      value.toUpperCase(),
      mmX(leftPx),
      mmY(topPx + 9.8),
      mmSize(widthPx),
      fontPt,
      'left'
    );
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(mmSize(0.6));
    doc.line(mmX(leftPx), mmY(topPx + 11.4), mmX(leftPx + widthPx), mmY(topPx + 11.4));
  };

  if (config.showFullName) {
    drawField(
      el.fullName.left,
      el.fullName.top,
      el.fullName.width || 230.8,
      'NOME / NAME:',
      member.fullName,
      (el.fullName.fontSize || 5.2) * PX_TO_PT
    );
  }
  if (config.showCategory) {
    drawField(
      el.category.left,
      el.category.top,
      el.category.width || 230.8,
      'CATEGORIA / CATEGORY:',
      member.category,
      (el.category.fontSize || 5.2) * PX_TO_PT
    );
  }
  if (config.showRankTitle) {
    drawField(
      el.rankTitle.left,
      el.rankTitle.top,
      el.rankTitle.width || 230.8,
      'FUNÇÃO / FUNCTION:',
      member.rankTitle || member.departmentLabel || '—',
      (el.rankTitle.fontSize || 5.2) * PX_TO_PT
    );
  }

  // Validity & Civil ID Box (pure #000000 vector)
  if (config.showValidity) {
    const vx = el.validity.left;
    const vy = el.validity.top;
    const vw = el.validity.width || 230.8;
    const col2X = vx + (vw - 6.5) / 2 + 6.5;

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.25 * PX_TO_PT);
    doc.text('DATA DE EMISSÃO / DATE OF ISSUE:', mmX(vx), mmY(vy + 3.6));
    doc.text('VÁLIDO ATÉ / VALID UNTIL:', mmX(col2X), mmY(vy + 3.6));

    doc.setFontSize((el.validity.fontSize || 5.2) * PX_TO_PT);
    doc.text(member.issueDate, mmX(vx), mmY(vy + 9.2));
    doc.text(member.validUntil, mmX(col2X), mmY(vy + 9.2));

    const boxTop = vy + 12.2;
    const boxH = 21.0;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(mmSize(0.65));
    doc.roundedRect(mmX(vx), mmY(boxTop), mmSize(vw), mmSize(boxH), mmSize(3), mmSize(3), 'S');

    const padX = vx + 3.8;
    const col2BoxX = vx + 3.8 + (vw - 7.6 - 6.5) / 2 + 6.5;
    doc.setFontSize(4.25 * PX_TO_PT);
    doc.text('BI Nº / ID NO.:', mmX(padX), mmY(boxTop + 5.2));
    doc.text('EMISSÃO DO BI / DATE OF ISSUE:', mmX(col2BoxX), mmY(boxTop + 5.2));

    doc.setFontSize(5.25 * PX_TO_PT);
    doc.text(member.biNumber || '—', mmX(padX), mmY(boxTop + 10.8));
    doc.text(member.biIssueDate || '—', mmX(col2BoxX), mmY(boxTop + 10.8));

    doc.setFontSize(3.95 * PX_TO_PT);
    doc.text('ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU', mmX(padX), mmY(boxTop + 15.6));
    doc.setFontSize(3.55 * PX_TO_PT);
    doc.text('CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU', mmX(padX), mmY(boxTop + 19.3));
  }

  // Holder Signature
  if (config.showHolderSignature) {
    const sx = el.holderSignature.left;
    const sy = el.holderSignature.top;
    const sw = el.holderSignature.width || 112;
    const sh = el.holderSignature.height || 22;

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(3.7 * PX_TO_PT);
    doc.text("ASSINATURA DO TITULAR / HOLDER'S SIGNATURE:", mmX(sx + sw / 2), mmY(sy + 3.2), {
      align: 'center',
    });

    const sigBoxTop = sy + 4.0;
    const sigBoxH = sh - 4.0;
    if (sigImg) {
      const ratio = sigImg.width / Math.max(1, sigImg.height);
      const maxH = mmSize(sigBoxH - 1.2);
      const maxW = mmSize(sw * 0.94);
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / ratio;
      }
      doc.addImage(
        trimmedSigSrc,
        'PNG',
        mmX(sx + sw / 2) - drawW / 2,
        mmY(sy + sh - 0.5) - drawH,
        drawW,
        drawH
      );
    } else {
      const sigPng = renderSignatureTextToPng(
        member.fullName,
        el.holderSignature.fontSize || 9.8,
        sw,
        sigBoxH,
        'center'
      );
      doc.addImage(sigPng, 'PNG', mmX(sx), mmY(sigBoxTop), mmSize(sw), mmSize(sigBoxH));
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(mmSize(0.65));
    doc.line(mmX(sx), mmY(sy + sh), mmX(sx + sw), mmY(sy + sh));
  }

  // Commander-General Signature
  if (config.showPresidentSignature) {
    const px = el.presidentSignature.left;
    const py = el.presidentSignature.top;
    const pw = el.presidentSignature.width || 142;
    const ph = el.presidentSignature.height || 22;

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(3.6 * PX_TO_PT);
    doc.text(
      'ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:',
      mmX(px + pw / 2),
      mmY(py + 3.1),
      { align: 'center' }
    );

    const sigBoxTop = py + 4.0;
    const sigBoxH = ph - 4.0;
    if (presSigImg && config.presidentSignatureUrl) {
      const presSigPng = imageElementToPngDataUrl(presSigImg, 2);
      if (presSigPng) {
        const ratio = presSigImg.width / Math.max(1, presSigImg.height);
        const maxH = mmSize(sigBoxH - 1.2);
        const maxW = mmSize(pw);
        let drawW = maxH * ratio;
        let drawH = maxH;
        if (drawW > maxW) {
          drawW = maxW;
          drawH = drawW / ratio;
        }
        doc.addImage(
          presSigPng,
          'PNG',
          mmX(px + pw / 2) - drawW / 2,
          mmY(py + ph - 0.5) - drawH,
          drawW,
          drawH
        );
      }
    } else {
      const sigPng = renderSignatureTextToPng(
        'O Comandante-Geral',
        el.presidentSignature.fontSize || 8.3,
        pw,
        sigBoxH,
        'center'
      );
      doc.addImage(sigPng, 'PNG', mmX(px), mmY(sigBoxTop), mmSize(pw), mmSize(sigBoxH));
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(mmSize(0.65));
    doc.line(mmX(px), mmY(py + ph), mmX(px + pw), mmY(py + ph));
  }

  // Official Commander Stamp
  if (stampImg) {
    const stampSize = mmSize(28);
    const stampX = ox + CR80_WIDTH_MM * (1 - 0.245) - stampSize;
    const stampY = oy + CR80_HEIGHT_MM * (1 - 0.022) - stampSize;
    doc.addImage(getRotatedStampDataUrl(stampImg), 'PNG', stampX, stampY, stampSize, stampSize);
  }

  // Vector Pure #000000 QR Code
  if (config.showQrCode) {
    const QRCode = await import('qrcode');
    const symbol = QRCode.create(verifyUrl, { errorCorrectionLevel: 'M' });
    const count = symbol.modules.size;
    const qrSizeMm = mmSize(el.qrCode.width || 28);
    const qrX = mmX(el.qrCode.left);
    const qrY = mmY(el.qrCode.top);
    const modMm = qrSizeMm / count;
    const [r, g, b] = hexToRgbTuple(normalizeInkColor(el.qrCode.color));
    doc.setFillColor(r, g, b);
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (symbol.modules.get(row, col)) {
          doc.rect(qrX + col * modMm, qrY + row * modMm, modMm + 0.015, modMm + 0.015, 'F');
        }
      }
    }
  }

  if (config.showTriColorStripe) {
    drawPdfBottomTriColorStripe(doc);
  }
}

export async function exportMembersToCR80PDF(
  members: CardMember[],
  side: CardPrintSide = 'both',
  copies = 1,
  config?: CardStudioConfig
): Promise<void> {
  if (members.length === 0) return;
  const resolvedConfig = config || createDefaultCardStudioConfig();
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [CR80_WIDTH_MM, CR80_HEIGHT_MM],
  });

  let isFirstPage = true;
  const safeCopies = Math.max(1, Math.min(50, Math.round(copies)));

  for (const member of members) {
    for (let copy = 0; copy < safeCopies; copy++) {
      if (side === 'front' || side === 'both') {
        if (!isFirstPage) doc.addPage([CR80_WIDTH_MM, CR80_HEIGHT_MM], 'landscape');
        await renderCR80VectorPdfPage(doc, member, 'front', resolvedConfig);
        isFirstPage = false;
      }
      if (side === 'back' || side === 'both') {
        if (!isFirstPage) doc.addPage([CR80_WIDTH_MM, CR80_HEIGHT_MM], 'landscape');
        await renderCR80VectorPdfPage(doc, member, 'back', resolvedConfig);
        isFirstPage = false;
      }
    }
  }

  const filename =
    members.length === 1
      ? `Cartao_CR80_${members[0].idNumber}.pdf`
      : `Lote_CR80_${members.length}_Cartoes.pdf`;
  doc.save(filename);
}
