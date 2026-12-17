import { Agent, DEPARTMENT_DIVISIONS, DEPARTMENT_LABELS } from '../types/dga';
import { CR80_HEIGHT_MM, CR80_WIDTH_MM, CardMember, CardPrintSide } from '../types/cardStudio';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentPatente,
} from './offlineStore';
import { removePortraitBackgroundToPng } from './transparentPortrait';

import {
  CARD_BG_ROSETTE_URL,
  CARD_BG_WAVES_URL,
  CARD_LAYER_OPACITY,
  CARD_SEAL_URL,
  COMMANDER_STAMP_URL,
  GB_CREST_URL,
} from '../components/OfficialDGACard';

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

function loadImg(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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
      const bodyFont = `600 ${bodyFontPx}px "DM Sans", sans-serif`;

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
  ctx.fillStyle = '#0B1324';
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
  ctx.strokeStyle = '#0B1324';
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
    const sx = px - Math.round(pw * 0.24);
    const sy = py + ph + Math.round(ph * 0.11) - sealH;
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
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 13.5px "DM Sans", sans-serif';
  ctx.fillText('Código/Code', px + pw / 2, 511);
  ctx.fillStyle = '#C81E2B';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(agentCode, px + pw / 2, 534);
  ctx.restore();

  // Right Column Structured Fields (x=290..1119) — UNIFIED TYPOGRAPHY
  const rx = 290;
  const rEnd = W - 51;

  // NOME / NAME
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('NOME / NAME:', rx, 246);
  ctx.fillStyle = '#0B1324';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agent.fullName.toUpperCase(), rx, 267, rEnd - rx);
  ctx.strokeStyle = 'rgba(100,116,139,0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(rx, 276);
  ctx.lineTo(rEnd, 276);
  ctx.stroke();

  // CATEGORIA / CATEGORY (Patentes)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('CATEGORIA / CATEGORY:', rx, 293);
  ctx.fillStyle = '#0B1324';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agentPatente.toUpperCase(), rx, 314, rEnd - rx);
  ctx.beginPath();
  ctx.moveTo(rx, 323);
  ctx.lineTo(rEnd, 323);
  ctx.stroke();

  // FUNÇÃO / FUNCTION (Cargo)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('FUNÇÃO / FUNCTION:', rx, 340);
  ctx.fillStyle = '#0B1324';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(agent.rankTitle.toUpperCase(), rx, 361, rEnd - rx);
  ctx.beginPath();
  ctx.moveTo(rx, 370);
  ctx.lineTo(rEnd, 370);
  ctx.stroke();

  // Issue & Valid Until (Unified font sizes)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('DATA DE EMISSÃO / DATE OF ISSUE:', rx, 388);
  ctx.fillText('VÁLIDO ATÉ / VALID UNTIL:', 715, 388);

  ctx.fillStyle = '#0B1324';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(issueFormatted, rx, 409);
  ctx.fillText(validUntilFormatted, 715, 409);

  // Rounded BI Box (y=421..505 — 16px clear above QR code)
  drawRoundedRectPath(ctx, rx, 421, rEnd - rx, 84, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(100,116,139,0.78)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('BI Nº / ID NO.:', rx + 14, 441);
  ctx.fillText('EMISSÃO DO BI / DATE OF ISSUE:', 715, 441);

  ctx.fillStyle = '#0B1324';
  ctx.font = '800 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(biNumber, rx + 14, 462);
  ctx.fillText(biIssueDate, 715, 462);

  ctx.font = '600 13.1px "DM Sans", sans-serif';
  ctx.fillText('ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU', rx + 14, 483);
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 11.2px "DM Sans", sans-serif';
  ctx.fillText('CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU', rx + 14, 497);

  // Bottom Unified Row: Titular Signature (left) + Comandante-Geral Signature + Enlarged QR Code (right)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  ctx.fillText("ASSINATURA DO TITULAR / HOLDER'S SIGNATURE:", 51, 562, 420);

  if (sigImg) {
    ctx.drawImage(sigImg, 55, 567, 210, 40);
  } else {
    ctx.fillStyle = '#14233C';
    ctx.font = '600 30px "Dancing Script", cursive';
    ctx.fillText(agent.fullName, 55, 602, 410);
  }

  ctx.strokeStyle = 'rgba(71,85,105,0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(51, 611);
  ctx.lineTo(471, 611);
  ctx.stroke();

  // Comandante-Geral Signature
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  ctx.fillText('ASSINATURA DO COMANDANTE-GERAL / COMMANDER-GENERAL:', 495, 562, 500);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F2A56';
  ctx.font = '600 29px "Dancing Script", cursive';
  ctx.fillText('O Comandante-Geral', 747, 602, 420);
  ctx.restore();

  ctx.strokeStyle = 'rgba(71,85,105,0.78)';
  ctx.lineWidth = 1.5;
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
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `Cartao_BAF_9x5_${agent.cardNumber}_${side === 'front' ? 'Frente' : 'Verso'}.png`;
  a.click();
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
  ctx.fillStyle = '#0B1324';
  ctx.font = '800 28.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BILHETE DE IDENTIDADE PROFISSIONAL', 51, 200);
  ctx.font = '800 19.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PROFESSIONAL IDENTITY CARD', 51, 222);

  const blankNumWidth = 175;
  const blankNumRight = VW - 79;
  ctx.strokeStyle = '#0B1324';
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
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 13.5px "DM Sans", sans-serif';
  ctx.fillText('Código/Code', 158, 511);
  ctx.restore();

  // 5. Right Column Structured Labels Only (No Agent Data, No Photo, No QR)
  const rx = 290;
  const rEnd = VW - 51;

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('NOME / NAME:', rx, 246);
  ctx.strokeStyle = 'rgba(100,116,139,0.7)';
  ctx.lineWidth = 1.3;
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
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(100,116,139,0.78)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 14.3px "DM Sans", sans-serif';
  ctx.fillText('BI Nº / ID NO.:', rx + 14, 441);
  ctx.fillText('EMISSÃO DO BI / DATE OF ISSUE:', 715, 441);

  ctx.fillStyle = '#0B1324';
  ctx.font = '600 13.1px "DM Sans", sans-serif';
  ctx.fillText('ARQUIVO DE IDENTIFICAÇÃO CIVIL DA GUINÉ-BISSAU', rx + 14, 483);
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 11.2px "DM Sans", sans-serif';
  ctx.fillText('CIVIL IDENTIFICATION ARCHIVE OF GUINEA-BISSAU', rx + 14, 497);

  // 6. Unified Bottom Signature Labels & Lines (Titular left + Comandante-Geral)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  ctx.fillText("ASSINATURA DO TITULAR / HOLDER'S SIGNATURE:", 51, 562, 324);

  ctx.strokeStyle = 'rgba(71,85,105,0.78)';
  ctx.lineWidth = 1.5;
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

function cardMemberToAgent(member: CardMember): Agent {
  const now = new Date().toISOString();
  return {
    id: member.id,
    cardNumber: member.idNumber,
    fullName: member.fullName,
    department: 'DIRECAO_GERAL',
    rankCategory: 'Quadros Superiores',
    rankTitle: member.rankTitle || member.category,
    patente: member.category,
    agentCode: member.agentCode,
    biNumber: member.biNumber,
    biIssueDate: member.biIssueDate,
    operationalRole: member.rankTitle || member.departmentLabel || '',
    postLocation: member.departmentLabel || 'Comando Geral BAF',
    bloodType: (member.bloodType as Agent['bloodType']) || 'O+',
    issueDate: member.issueDate,
    validUntil: member.validUntil,
    photoUrl: member.photoUrl,
    signatureUrl: member.holderSignatureUrl,
    status: member.status || 'ATIVO',
    nfcTagId: member.idNumber,
    accessLevel: 'Nível 1',
    missionHistory: [],
    documents: [],
    createdAt: now,
    updatedAt: now,
  };
}

export async function exportMembersToCR80PDF(
  members: CardMember[],
  side: CardPrintSide = 'both',
  copies = 1
): Promise<void> {
  if (members.length === 0) return;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [CR80_WIDTH_MM, CR80_HEIGHT_MM],
  });

  let isFirstPage = true;
  const safeCopies = Math.max(1, Math.min(50, Math.round(copies)));

  for (const member of members) {
    const agent = cardMemberToAgent(member);
    const frontCanvas =
      side === 'front' || side === 'both'
        ? await renderOfficialCardToCanvas(agent, 'front')
        : null;
    const backCanvas =
      side === 'back' || side === 'both'
        ? await renderOfficialCardToCanvas(agent, 'back')
        : null;

    for (let copy = 0; copy < safeCopies; copy++) {
      if (frontCanvas) {
        if (!isFirstPage) doc.addPage([CR80_WIDTH_MM, CR80_HEIGHT_MM], 'landscape');
        doc.addImage(
          frontCanvas.toDataURL('image/png'),
          'PNG',
          0,
          0,
          CR80_WIDTH_MM,
          CR80_HEIGHT_MM
        );
        isFirstPage = false;
      }
      if (backCanvas) {
        if (!isFirstPage) doc.addPage([CR80_WIDTH_MM, CR80_HEIGHT_MM], 'landscape');
        doc.addImage(
          backCanvas.toDataURL('image/png'),
          'PNG',
          0,
          0,
          CR80_WIDTH_MM,
          CR80_HEIGHT_MM
        );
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
