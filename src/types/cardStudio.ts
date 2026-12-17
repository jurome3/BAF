export const CR80_WIDTH_MM = 85.6;
export const CR80_HEIGHT_MM = 53.98;
export const CR80_RADIUS_MM = 3.18;
export const CR80_BASE_WIDTH_PX = 326;
export const CR80_BASE_HEIGHT_PX = 205;

export type CardPrintSide = 'front' | 'back' | 'both';

export type CardFontFamily = 'display' | 'sans' | 'mono' | 'signature';

export type CardElementId =
  | 'logo'
  | 'orgName'
  | 'orgSubtitle'
  | 'photo'
  | 'fullName'
  | 'idNumber'
  | 'category'
  | 'rankTitle'
  | 'validity'
  | 'qrCode'
  | 'holderSignature'
  | 'presidentSignature';

export interface CardElementCalibration {
  left: number; // X px in 326x205 coordinate space
  top: number; // Y px in 326x205 coordinate space
  width?: number;
  height?: number;
  fontSize?: number;
  fontFamily: CardFontFamily;
  color: string;
}

export interface CardMember {
  id: string;
  fullName: string;
  idNumber: string; // e.g. BAF-2026-0001
  agentCode?: string;
  biNumber?: string;
  biIssueDate?: string;
  category: string; // e.g. Major-General
  rankTitle?: string; // e.g. Inspetor-Geral Aduaneiro
  departmentLabel?: string;
  issueDate: string;
  validUntil: string;
  photoUrl: string;
  holderSignatureUrl?: string;
  bloodType?: string;
  status?: 'ATIVO' | 'RESERVA' | 'FALECIDO';
  verifyUrl?: string;
}

export interface PrinterOption {
  id: string;
  name: string;
  driver: string;
  dpi: string;
  supportsDuplex: boolean;
  isCustom?: boolean;
  isUsb?: boolean;
}

export interface CardStudioConfig {
  frontBg: string;
  backBg: string;
  logoUrl: string;
  presidentSignatureUrl: string;
  orgName: string;
  orgSubtitle: string;
  backTitle: string;
  backSubtitle: string;
  showOfficialOverlay: boolean;
  showCommanderStamp: boolean;
  showTriColorStripe: boolean;
  showLogo: boolean;
  showOrgName: boolean;
  showOrgSubtitle: boolean;
  showPhoto: boolean;
  showFullName: boolean;
  showIdNumber: boolean;
  showCategory: boolean;
  showRankTitle: boolean;
  showValidity: boolean;
  showQrCode: boolean;
  showHolderSignature: boolean;
  showPresidentSignature: boolean;
  offsetXmm: number;
  offsetYmm: number;
  selectedPrinterId: string;
  elements: Record<CardElementId, CardElementCalibration>;
}
