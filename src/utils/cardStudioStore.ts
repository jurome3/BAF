import { Agent, DEPARTMENT_LABELS } from '../types/dga';
import {
  CardElementId,
  CardMember,
  CardStudioConfig,
  PrinterOption,
} from '../types/cardStudio';
import {
  formatDisplayDate,
  formatValidityDate,
  getAgentBiIssueDate,
  getAgentBiNumber,
  getAgentCode,
  getAgentPatente,
} from './offlineStore';

const STUDIO_CONFIG_KEY = 'baf_card_studio_config_v4';
const CUSTOM_PRINTERS_KEY = 'baf_custom_printers_v1';

export const PRINTER_OPTIONS: PrinterOption[] = [
  {
    id: 'zebra-zc300',
    name: 'Zebra ZC300 PVC Duplex',
    driver: 'Zebra CardStudio · ZC300 USB/LAN',
    dpi: '300 DPI',
    supportsDuplex: true,
  },
  {
    id: 'zebra-zc100',
    name: 'Zebra ZC100 PVC Simplex',
    driver: 'Zebra ZC100 Thermal Driver',
    dpi: '300 DPI',
    supportsDuplex: false,
  },
  {
    id: 'cr80-generic',
    name: 'Impressora Térmica PVC CR-80',
    driver: 'Driver Padrão ISO/IEC 7810 ID-1',
    dpi: '300 DPI',
    supportsDuplex: true,
  },
  {
    id: 'browser-native',
    name: 'Impressora do Navegador (PDF / Sistema)',
    driver: 'Diálogo Nativo @page 85.6×53.98mm',
    dpi: '300 DPI',
    supportsDuplex: true,
  },
];

export const CARD_ELEMENT_LABELS: Record<CardElementId, string> = {
  logo: 'Logótipo Oficial',
  orgName: 'Título (BAF)',
  orgSubtitle: 'Subtítulo (Serviço Aduaneiro)',
  photo: 'Foto do Titular',
  fullName: 'Nome Completo',
  idNumber: 'Número de Cartão',
  category: 'Categoria (Patente)',
  rankTitle: 'Função / Cargo',
  validity: 'Emissão, Validade & BI',
  qrCode: 'QR Code de Verificação',
  holderSignature: 'Assinatura do Titular',
  presidentSignature: 'Assinatura do Comandante-Geral',
};

export const CARD_FONT_STACKS: Record<'display' | 'sans' | 'mono' | 'signature', string> = {
  display: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  sans: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  signature: '"Dancing Script", cursive',
};

export function createDefaultCardStudioConfig(): CardStudioConfig {
  return {
    frontBg: '/assets/card-bg-waves.webp',
    backBg: '/assets/card-bg-waves.webp',
    logoUrl: '/assets/gb-coat-of-arms.webp',
    presidentSignatureUrl: '',
    orgName: 'BRIGADA DE ACÇÃO FISCAL',
    orgSubtitle: 'SERVIÇO ADUANEIRO NACIONAL',
    backTitle: 'PRERROGATIVAS E DEVERES DE SERVIÇO',
    backSubtitle: 'BRIGADA DE ACÇÃO FISCAL · SERVIÇO ADUANEIRO',
    showOfficialOverlay: true,
    showCommanderStamp: true,
    showTriColorStripe: true,
    showLogo: true,
    showOrgName: true,
    showOrgSubtitle: true,
    showPhoto: true,
    showFullName: true,
    showIdNumber: true,
    showCategory: true,
    showRankTitle: true,
    showValidity: true,
    showQrCode: true,
    showHolderSignature: true,
    showPresidentSignature: true,
    offsetXmm: 0,
    offsetYmm: 0,
    selectedPrinterId: 'zebra-zc300',
    elements: {
      logo: {
        left: 28,
        top: 5.5,
        width: 25.5,
        height: 20.5,
        fontFamily: 'display',
        color: '#FFFFFF',
      },
      orgName: {
        left: 104,
        top: 8.8,
        width: 217,
        height: 20.5,
        fontSize: 10.7,
        fontFamily: 'display',
        color: '#FFFFFF',
      },
      orgSubtitle: {
        left: 94.5,
        top: 31.6,
        width: 173,
        height: 15.2,
        fontSize: 6.9,
        fontFamily: 'display',
        color: '#F4CA4B',
      },
      photo: {
        left: 14.3,
        top: 72.8,
        width: 59.7,
        height: 71.6,
        fontFamily: 'sans',
        color: '#000000',
      },
      idNumber: {
        left: 186,
        top: 55.5,
        width: 118,
        fontSize: 7.0,
        fontFamily: 'display',
        color: '#000000',
      },
      fullName: {
        left: 80.8,
        top: 76,
        width: 230.8,
        fontSize: 5.75,
        fontFamily: 'display',
        color: '#000000',
      },
      category: {
        left: 80.8,
        top: 88.5,
        width: 230.8,
        fontSize: 5.75,
        fontFamily: 'display',
        color: '#000000',
      },
      rankTitle: {
        left: 80.8,
        top: 101,
        width: 230.8,
        fontSize: 5.75,
        fontFamily: 'display',
        color: '#000000',
      },
      validity: {
        left: 80.8,
        top: 113.5,
        width: 230.8,
        fontSize: 5.75,
        fontFamily: 'display',
        color: '#000000',
      },
      qrCode: {
        left: 276,
        top: 159.5,
        width: 37.5,
        height: 37.5,
        fontFamily: 'mono',
        color: '#000000',
      },
      holderSignature: {
        left: 11.5,
        top: 173,
        width: 112,
        height: 23,
        fontSize: 9.8,
        fontFamily: 'signature',
        color: '#000000',
      },
      presidentSignature: {
        left: 129,
        top: 173,
        width: 141,
        height: 23,
        fontSize: 8.3,
        fontFamily: 'signature',
        color: '#000000',
      },
    },
  };
}

const LEGACY_DARK_INK_HEXES = new Set([
  '#050c1a',
  '#0b1324',
  '#0f172a',
  '#14233c',
  '#0f2a56',
  '#1e293b',
  '#020617',
]);

export function normalizeInkColor(color?: string): string {
  if (!color) return '#000000';
  return LEGACY_DARK_INK_HEXES.has(color.trim().toLowerCase()) ? '#000000' : color;
}

export function loadCardStudioConfig(): CardStudioConfig {
  const defaults = createDefaultCardStudioConfig();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STUDIO_CONFIG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CardStudioConfig>;
    const mergedElements = { ...defaults.elements };
    if (parsed.elements) {
      (Object.keys(defaults.elements) as CardElementId[]).forEach((key) => {
        if (parsed.elements?.[key]) {
          const merged = { ...defaults.elements[key], ...parsed.elements[key] };
          merged.color = normalizeInkColor(merged.color);
          mergedElements[key] = merged;
        }
      });
    }
    return {
      ...defaults,
      ...parsed,
      elements: mergedElements,
    };
  } catch {
    return defaults;
  }
}

export function saveCardStudioConfig(config: CardStudioConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetCardStudioConfig(): CardStudioConfig {
  const defaults = createDefaultCardStudioConfig();
  saveCardStudioConfig(defaults);
  return defaults;
}

export function loadCustomPrinters(): PrinterOption[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRINTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PrinterOption =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
    );
  } catch {
    return [];
  }
}

export function saveCustomPrinters(printers: PrinterOption[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PRINTERS_KEY, JSON.stringify(printers));
  } catch {
    // Ignore storage quota errors
  }
}

export function agentToCardMember(agent: Agent): CardMember {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    id: agent.id,
    fullName: agent.fullName,
    idNumber: agent.cardNumber,
    agentCode: getAgentCode(agent),
    biNumber: getAgentBiNumber(agent),
    biIssueDate: getAgentBiIssueDate(agent),
    category: getAgentPatente(agent),
    rankTitle: agent.rankTitle,
    departmentLabel: DEPARTMENT_LABELS[agent.department],
    issueDate: formatDisplayDate(agent.issueDate),
    validUntil: formatValidityDate(agent.issueDate, agent.validUntil),
    photoUrl: agent.photoUrl,
    holderSignatureUrl: agent.signatureUrl,
    bloodType: agent.bloodType,
    status: agent.status,
    verifyUrl: `${origin}/?verify=${encodeURIComponent(agent.id)}`,
  };
}
