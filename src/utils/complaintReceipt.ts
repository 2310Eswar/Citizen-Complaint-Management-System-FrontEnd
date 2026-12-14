import type { TFunction } from 'i18next';
import { typedApi, type Schemas } from '@/api/typedApi';
import { buildQrSvg } from './qrCodeSvg';

export interface ComplaintReceiptPhoto {
  id?: string;
  label?: string;
  attachmentType?: string;
  mimeType?: string;
  fileSize?: number;
  width?: number;
  height?: number;
  sha256?: string;
  uploadedAt?: string;
  photoLocationMatches?: boolean;
  dataUrl?: string;
}

export interface ComplaintReceiptTimelineItem {
  fromStatus?: string | null;
  toStatus?: string;
  actorRoleLabel?: string;
  remarks?: string | null;
  createdAt?: string;
}

export interface ComplaintReceiptComment {
  authorRoleLabel?: string;
  message?: string;
  createdAt?: string;
  visibility?: string;
}

export interface ComplaintReceiptData {
  id?: string;
  ticketNo: string;
  status?: string;
  priority?: string;
  merged?: boolean;
  parentTicketNo?: string;
  escalationLevel?: number;
  affectedCount?: number;
  categoryName?: string;
  departmentName?: string;
  wardNumber?: number;
  wardName?: string;
  anonymous?: boolean;
  citizenDisplayName?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number | null;
  address?: string;
  addressSource?: string;
  description?: string;
  photoLocationMatches?: boolean;
  slaState?: string;
  slaWindowSeconds?: number;
  slaDueAt?: string;
  slaPausedAt?: string;
  pausedDurationSeconds?: number;
  firstBreachedAt?: string;
  finalBreachAt?: string;
  slaOutcome?: string;
  createdAt?: string;
  updatedAt?: string;
  timeline?: ComplaintReceiptTimelineItem[];
  comments?: ComplaintReceiptComment[];
  photos?: ComplaintReceiptPhoto[];
  qrNonce?: number;
  verificationUrl?: string;
}

export interface ComplaintReceiptLabels {
  portalTitle: string;
  docTitle: string;
  printButton: string;
  copyTicketButton: string;
  copyCoordsButton: string;
  copiedNotice: string;
  verificationCode: string;
  scanToVerify: string;
  generatedAt: string;
  overviewHeading: string;
  ticketNo: string;
  complaintId: string;
  status: string;
  priority: string;
  category: string;
  department: string;
  ward: string;
  reporter: string;
  anonymousReporter: string;
  registeredCitizen: string;
  escalationLevel: string;
  affectedCount: string;
  mergedNotice: string;
  submittedAt: string;
  updatedAt: string;
  locationHeading: string;
  address: string;
  coordinates: string;
  openInMaps: string;
  accuracy: string;
  addressSource: string;
  photoGeoMatch: string;
  photoGeoNotApplicable: string;
  yes: string;
  no: string;
  slaHeading: string;
  slaState: string;
  slaWindow: string;
  slaDueAt: string;
  slaPausedAt: string;
  pausedDuration: string;
  slaOutcome: string;
  breachedAt: string;
  slaElapsedLabel: string;
  descriptionHeading: string;
  noDescription: string;
  attachmentsHeading: string;
  noAttachments: string;
  photoBeforeChip: string;
  photoAfterChip: string;
  photoReplyChip: string;
  timelineHeading: string;
  noTimeline: string;
  commentsHeading: string;
  noComments: string;
  tableFromTo: string;
  tableActor: string;
  tableRemarks: string;
  tableTimestamp: string;
  initialSubmission: string;
  footerRecordNote: string;
  notProvided: string;
}

const RECEIPT_TEXT: Record<
  'en' | 'ta',
  Omit<
    ComplaintReceiptLabels,
    | 'portalTitle'
    | 'verificationCode'
    | 'descriptionHeading'
    | 'attachmentsHeading'
    | 'timelineHeading'
    | 'commentsHeading'
  >
> = {
  en: {
    docTitle: 'Official Complaint Submission & Detail Record',
    printButton: 'Print / Save as PDF',
    copyTicketButton: 'Copy ticket number',
    copyCoordsButton: 'Copy coordinates',
    copiedNotice: 'Copied',
    scanToVerify: 'Scan to verify this record',
    generatedAt: 'Downloaded',
    overviewHeading: 'Complaint Overview',
    ticketNo: 'Ticket Number',
    complaintId: 'Reference UUID',
    status: 'Current Status',
    priority: 'Priority',
    category: 'Category',
    department: 'Department',
    ward: 'Ward',
    reporter: 'Submitted By',
    anonymousReporter: 'Anonymous report (identity shielded)',
    registeredCitizen: 'Registered citizen',
    escalationLevel: 'Escalation Level',
    affectedCount: 'Affected Citizens',
    mergedNotice: 'Merged into parent ticket {{ticket}}',
    submittedAt: 'Submitted At',
    updatedAt: 'Last Updated',
    locationHeading: 'Location & Geo-Routing',
    address: 'Address',
    coordinates: 'Coordinates (Lat, Lon)',
    openInMaps: 'Open in Google Maps',
    accuracy: 'GPS Accuracy',
    addressSource: 'Address Source',
    photoGeoMatch: 'Photo GPS Matches Location',
    photoGeoNotApplicable: 'Not applicable (no photos attached)',
    yes: 'Yes',
    no: 'No',
    slaHeading: 'SLA & Resolution Tracking',
    slaState: 'SLA State',
    slaWindow: 'SLA Target Window',
    slaDueAt: 'SLA Due Deadline',
    slaPausedAt: 'SLA Paused At',
    pausedDuration: 'Paused Duration',
    slaOutcome: 'SLA Outcome',
    breachedAt: 'Breached At',
    slaElapsedLabel: 'Window elapsed',
    noDescription: 'No description recorded.',
    noAttachments: 'No photos attached.',
    photoBeforeChip: 'Before',
    photoAfterChip: 'After',
    photoReplyChip: 'Citizen reply',
    noTimeline: 'No activity events recorded yet.',
    noComments: 'No comments yet.',
    tableFromTo: 'Transition',
    tableActor: 'Actor',
    tableRemarks: 'Remarks',
    tableTimestamp: 'Timestamp',
    initialSubmission: 'Initial submission',
    footerRecordNote:
      'Official CivicCare summary reflecting complaint status, SLA, and public activity at the time of download.',
    notProvided: '\u2014',
  },
  ta: {
    docTitle: 'அதிகாரப்பூர்வ புகார் பதிவு மற்றும் முழு விவர ஆவணம்',
    printButton: 'அச்சிடு / PDF ஆக சேமி',
    copyTicketButton: 'டிக்கெட் எண்ணை நகலெடு',
    copyCoordsButton: 'ஆயத்தொலைவுகளை நகலெடு',
    copiedNotice: 'நகலெடுக்கப்பட்டது',
    scanToVerify: 'இந்தப் பதிவைச் சரிபார்க்க ஸ்கேன் செய்க',
    generatedAt: 'பதிவிறக்கப்பட்ட நேரம்',
    overviewHeading: 'புகார் சுருக்கம்',
    ticketNo: 'டிக்கெட் எண்',
    complaintId: 'குறிப்பு UUID',
    status: 'தற்போதைய நிலை',
    priority: 'முன்னுரிமை',
    category: 'வகை',
    department: 'துறை',
    ward: 'வார்டு',
    reporter: 'சமர்ப்பித்தவர்',
    anonymousReporter: 'பெயர் மறைக்கப்பட்ட புகார்',
    registeredCitizen: 'பதிவு செய்த குடிமகன்',
    escalationLevel: 'மேல்முறையீடு நிலை',
    affectedCount: 'பாதிக்கப்பட்டவர்கள் எண்ணிக்கை',
    mergedNotice: '{{ticket}} மூல டிக்கெட்டுடன் இணைக்கப்பட்டது',
    submittedAt: 'சமர்ப்பிக்கப்பட்ட நேரம்',
    updatedAt: 'கடைசி புதுப்பிப்பு',
    locationHeading: 'இடம் மற்றும் புவி வழிகாட்டல்',
    address: 'முகவரி',
    coordinates: 'ஆயத்தொலைவுகள் (அட்சரேகை, தீர்க்கரேகை)',
    openInMaps: 'Google Maps-இல் திறக்கவும்',
    accuracy: 'GPS துல்லியம்',
    addressSource: 'முகவரி மூலம்',
    photoGeoMatch: 'புகைப்பட GPS இடத்துடன் பொருந்துகிறதா',
    photoGeoNotApplicable: 'பொருந்தாது (புகைப்படம் இணைக்கப்படவில்லை)',
    yes: 'ஆம்',
    no: 'இல்லை',
    slaHeading: 'SLA மற்றும் தீர்வு கண்காணிப்பு',
    slaState: 'SLA நிலை',
    slaWindow: 'SLA இலக்கு நேரம்',
    slaDueAt: 'SLA இறுதி நேரம்',
    slaPausedAt: 'SLA நிறுத்தப்பட்ட நேரம்',
    pausedDuration: 'நிறுத்தப்பட்ட கால அளவு',
    slaOutcome: 'SLA முடிவு',
    breachedAt: 'காலாவதியான நேரம்',
    slaElapsedLabel: 'செலவான நேரம்',
    noDescription: 'விவரம் பதிவு செய்யப்படவில்லை.',
    noAttachments: 'புகைப்படங்கள் இணைக்கப்படவில்லை.',
    photoBeforeChip: 'முன் நிலை',
    photoAfterChip: 'பின் நிலை',
    photoReplyChip: 'குடிமகன் பதில்',
    noTimeline: 'செயல்பாட்டு நிகழ்வுகள் இன்னும் இல்லை.',
    noComments: 'இன்னும் கருத்துகள் இல்லை.',
    tableFromTo: 'நிலை மாற்றம்',
    tableActor: 'நடவடிக்கையாளர்',
    tableRemarks: 'குறிப்புகள்',
    tableTimestamp: 'நேரம்',
    initialSubmission: 'ஆரம்ப சமர்ப்பிப்பு',
    footerRecordNote:
      'பதிவிறக்கப்பட்ட நேரத்தில் இருந்த புகார் நிலை, SLA மற்றும் பொது நடவடிக்கைகளைக் காட்டும் அதிகாரப்பூர்வ CivicCare ஆவணம்.',
    notProvided: '\u2014',
  },
};

export function getReceiptLabels(t: TFunction, lang = 'en'): ComplaintReceiptLabels {
  const locale = lang.startsWith('ta') ? 'ta' : 'en';
  return {
    ...RECEIPT_TEXT[locale],
    portalTitle: t('app.title', 'CivicCare'),
    verificationCode: t('citizen.qrTitle', 'Ticket verification code'),
    descriptionHeading: t('detail.descriptionHeading', 'Description'),
    attachmentsHeading: t('detail.attachmentsHeading', 'Before & after photos'),
    timelineHeading: t('detail.timelineHeading', 'Activity timeline'),
    commentsHeading: t('detail.commentsHeading', 'Comments'),
  };
}

/**
 * Resolves the public verification / tracking URL encoded inside the receipt QR code.
 * Points to CivicCare's public tracking page (`/track/<ticketNo>`) on the active origin.
 */
export function getVerificationUrl(ticketNo: string, nonce = 0, explicitUrl?: string): string {
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) {
    return explicitUrl;
  }
  const hasOrigin =
    typeof window !== 'undefined' &&
    typeof window.location?.origin === 'string' &&
    window.location.origin !== 'null' &&
    /^https?:\/\//i.test(window.location.origin);
  const baseOrigin = hasOrigin ? window.location.origin : 'https://civiccare.gov';
  const encodedTicket = encodeURIComponent(ticketNo || 'complaint');
  return nonce > 0 ? `${baseOrigin}/track/${encodedTicket}?v=${nonce}` : `${baseOrigin}/track/${encodedTicket}`;
}

/**
 * Legacy 7x7 deterministic preview pattern preserved for QrCodeSlot inline UI widget.
 */
export function computeQrCells(ticketNo: string, nonce = 0): boolean[] {
  const seedInput = `${ticketNo}:${nonce}`;
  let hash = 2166136261;
  for (let i = 0; i < seedInput.length; i += 1) {
    hash ^= seedInput.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[] = [];
  for (let i = 0; i < 49; i += 1) {
    hash ^= i * 31 + 17;
    hash = Math.imul(hash, 16777619);
    const r = Math.floor(i / 7);
    const c = i % 7;
    const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
    grid.push(isCorner ? true : (hash & 1) === 1);
  }
  return grid;
}

/**
 * Generates a real scannable ISO 18004 QR Code SVG encoding the ticket verification URL.
 */
export function buildQrGridSvgMarkup(
  ticketNo: string,
  nonce = 0,
  size = 96,
  explicitUrl?: string
): string {
  const url = getVerificationUrl(ticketNo, nonce, explicitUrl);
  return buildQrSvg(url, {
    size,
    darkColor: '#131a2e',
    ariaLabel: `Scannable QR verification code for ticket ${ticketNo}`,
  });
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso?: string | null, fallback = '—'): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

function formatDayKey(iso?: string | null, lang = 'en'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang.startsWith('ta') ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function renderTimeTag(iso?: string | null, fallback = '—'): string {
  if (!iso) return `<span class="value-empty">${escapeHtml(fallback)}</span>`;
  const formatted = formatDateTime(iso, fallback);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return `<span class="mono">${escapeHtml(formatted)}</span>`;
  }
  return `<time class="mono" datetime="${escapeHtml(parsed.toISOString())}">${escapeHtml(formatted)}</time>`;
}

function formatDuration(seconds?: number | null, fallback = '—'): string {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds)) return fallback;
  const total = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return `${days}d ${remHrs}h`;
  }
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSafeImageDataUrl(url?: string): url is string {
  return typeof url === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url);
}

type StatusTone = 'submitted' | 'progress' | 'resolved' | 'escalated' | 'paused';

function getStatusTone(rawStatus?: string): StatusTone {
  const s = (rawStatus ?? '').toUpperCase();
  if (s === 'ESCALATED' || s === 'BREACHED' || s === 'REJECTED') return 'escalated';
  if (s === 'RESOLVED' || s === 'CLOSED' || s === 'ON_TRACK' || s === 'MET') return 'resolved';
  if (s === 'IN_PROGRESS' || s === 'ASSIGNED' || s === 'AWAITING_REVIEW' || s === 'REOPENED' || s === 'AT_RISK') {
    return 'progress';
  }
  if (s === 'AWAITING_INFO' || s === 'PAUSED') return 'paused';
  return 'submitted';
}

function statusIconSvg(tone: StatusTone): string {
  switch (tone) {
    case 'resolved':
      return `<svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm2.97 4.72-3.6 3.75a.65.65 0 0 1-.94 0L4.97 8.46a.65.65 0 1 1 .94-.9l1.02 1.06 3.13-3.26a.65.65 0 0 1 .91.86Z"/></svg>`;
    case 'escalated':
      return `<svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7.15 2.45a1 1 0 0 1 1.7 0l5.45 9.2A1 1 0 0 1 13.45 13H2.55a1 1 0 0 1-.85-1.35l5.45-9.2ZM8 5.75a.65.65 0 0 0-.65.65v2.75a.65.65 0 0 0 1.3 0V6.4A.65.65 0 0 0 8 5.75Zm0 5.95a.78.78 0 1 0 0-1.56.78.78 0 0 0 0 1.56Z"/></svg>`;
    case 'progress':
      return `<svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.75a6.25 6.25 0 1 0 6.25 6.25.65.65 0 0 0-1.3 0A4.95 4.95 0 1 1 8 3.05c.98 0 1.9.28 2.68.78H9.4a.65.65 0 0 0 0 1.3h2.8a.65.65 0 0 0 .65-.65v-2.8a.65.65 0 1 0-1.3 0v1.1A6.22 6.22 0 0 0 8 1.75Z"/></svg>`;
    case 'paused':
      return `<svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.15 5.4a.65.65 0 0 1 .65.65v3.9a.65.65 0 0 1-1.3 0v-3.9a.65.65 0 0 1 .65-.65Zm3.7 0a.65.65 0 0 1 .65.65v3.9a.65.65 0 0 1-1.3 0v-3.9a.65.65 0 0 1 .65-.65Z"/></svg>`;
    default:
      return `<svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 3a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Zm-.65 3a.65.65 0 0 1 1.3 0v4a.65.65 0 0 1-1.3 0v-4Z"/></svg>`;
  }
}

function renderStatusChip(text: string, tone: StatusTone, className = 'status-chip'): string {
  return `<span class="${className} tone-${tone}"><span class="chip-dot" aria-hidden="true"></span>${statusIconSvg(tone)}<span>${escapeHtml(text)}</span></span>`;
}

function fieldItem(
  label: string,
  valueHtml: string,
  options?: { mono?: boolean; isEmpty?: boolean }
): string {
  const classes = [
    'field-value',
    options?.mono ? 'mono' : '',
    options?.isEmpty ? 'value-empty' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<div class="field-item"><dt class="field-label">${escapeHtml(label)}</dt><dd class="${classes}">${valueHtml}</dd></div>`;
}

function sectionIconSvg(kind: 'overview' | 'location' | 'sla' | 'desc' | 'photos' | 'timeline' | 'comments'): string {
  switch (kind) {
    case 'overview':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M4.5 2.5A1.5 1.5 0 0 0 3 4v12a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 17 16V6.8a1.5 1.5 0 0 0-.44-1.06l-2.8-2.8A1.5 1.5 0 0 0 12.7 2.5H4.5Zm2.25 5a.75.75 0 0 1 .75-.75h5a.75.75 0 0 1 0 1.5h-5a.75.75 0 0 1-.75-.75Zm0 3.5a.75.75 0 0 1 .75-.75h5a.75.75 0 0 1 0 1.5h-5a.75.75 0 0 1-.75-.75Zm0 3.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 0 1.5h-3a.75.75 0 0 1-.75-.75Z"/></svg>`;
    case 'location':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 2a5.75 5.75 0 0 0-5.75 5.75c0 4.02 4.74 9.07 5.2 9.55a.76.76 0 0 0 1.1 0c.46-.48 5.2-5.53 5.2-9.55A5.75 5.75 0 0 0 10 2Zm0 8a2.25 2.25 0 1 1 0-4.5 2.25 2.25 0 0 1 0 4.5Z"/></svg>`;
    case 'sla':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm.75 3.75a.75.75 0 0 0-1.5 0v4c0 .2.08.39.22.53l2.5 2.5a.75.75 0 0 0 1.06-1.06l-2.28-2.28V6.25Z"/></svg>`;
    case 'desc':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M3.5 5a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 0 1.5H4.25A.75.75 0 0 1 3.5 5Zm0 3.75a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 0 1.5H4.25a.75.75 0 0 1-.75-.75Zm0 3.75a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1-.75-.75Z"/></svg>`;
    case 'photos':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M4 3.5A2.5 2.5 0 0 0 1.5 6v8A2.5 2.5 0 0 0 4 16.5h12a2.5 2.5 0 0 0 2.5-2.5V6A2.5 2.5 0 0 0 16 3.5H4Zm3 3.75a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm-2.5 6.5 3.1-3.45a.75.75 0 0 1 1.12 0l1.95 2.15 2.1-2.5a.75.75 0 0 1 1.15 0L16.5 13.75H4.5Z"/></svg>`;
    case 'timeline':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M4.25 3.5a.75.75 0 0 1 .75.75v11.5a.75.75 0 0 1-1.5 0V4.25a.75.75 0 0 1 .75-.75Zm4 1.5a.75.75 0 0 1 .75-.75h7.25a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Zm0 5a.75.75 0 0 1 .75-.75h7.25a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Zm0 5a.75.75 0 0 1 .75-.75h5.25a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Z"/></svg>`;
    case 'comments':
      return `<svg class="section-icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M4 3.5A2.5 2.5 0 0 0 1.5 6v6.5A2.5 2.5 0 0 0 4 15h1.5v2.2a.6.6 0 0 0 1.02.43L9.15 15H16a2.5 2.5 0 0 0 2.5-2.5V6A2.5 2.5 0 0 0 16 3.5H4Z"/></svg>`;
  }
}

function computeSlaElapsedPercent(data: ComplaintReceiptData): number {
  const outcome = (data.slaOutcome ?? '').toUpperCase();
  const state = (data.slaState ?? '').toUpperCase();
  if (state === 'BREACHED' || outcome === 'BREACHED') return 100;
  if (data.createdAt && data.slaDueAt) {
    const startMs = new Date(data.createdAt).getTime();
    const dueMs = new Date(data.slaDueAt).getTime();
    const totalMs = Math.max(1000, dueMs - startMs);
    const refMs =
      data.slaPausedAt && !Number.isNaN(new Date(data.slaPausedAt).getTime())
        ? new Date(data.slaPausedAt).getTime()
        : data.updatedAt && (data.status === 'RESOLVED' || data.status === 'CLOSED')
          ? new Date(data.updatedAt).getTime()
          : Date.now();
    const pausedMs = (data.pausedDurationSeconds ?? 0) * 1000;
    const elapsed = Math.max(0, refMs - startMs - pausedMs);
    return Math.min(100, Math.max(0, Math.round((elapsed / totalMs) * 100)));
  }
  return 0;
}

function formatPriorityTone(priority?: string): StatusTone {
  const p = (priority ?? '').toUpperCase();
  if (p === 'CRITICAL' || p === 'URGENT' || p === 'HIGH') return 'escalated';
  if (p === 'MEDIUM') return 'progress';
  return 'submitted';
}

export function buildComplaintReceiptHtml(
  data: ComplaintReceiptData,
  lang: string,
  labels: ComplaintReceiptLabels
): string {
  const safeLang = lang.startsWith('ta') ? 'ta' : 'en';
  const na = labels.notProvided;
  const nowIso = new Date().toISOString();
  const downloadedText = formatDateTime(nowIso, na);
  const verificationUrl = getVerificationUrl(data.ticketNo, data.qrNonce ?? 0, data.verificationUrl);

  const wardValue =
    data.wardNumber !== undefined && data.wardName
      ? `#${data.wardNumber} — ${data.wardName}`
      : (data.wardName ?? na);

  const reporterValue = data.anonymous
    ? labels.anonymousReporter
    : (data.citizenDisplayName ?? labels.registeredCitizen);

  const hasCoords = typeof data.latitude === 'number' && typeof data.longitude === 'number';
  const coordString = hasCoords ? `${data.latitude!.toFixed(6)}, ${data.longitude!.toFixed(6)}` : na;
  const googleMapsHref = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${data.latitude!.toFixed(6)},${data.longitude!.toFixed(6)}`)}`
    : null;

  const accuracyValue =
    typeof data.accuracyMeters === 'number' ? `±${Math.round(data.accuracyMeters)} m` : na;

  const photoCount = data.photos?.length ?? 0;
  // When no photos exist, show "Not applicable" instead of a misleading "No".
  const photoGeoValue =
    photoCount === 0
      ? labels.photoGeoNotApplicable
      : data.photoLocationMatches === undefined
        ? na
        : data.photoLocationMatches
          ? labels.yes
          : labels.no;

  const escalationValue = data.escalationLevel !== undefined ? `L${data.escalationLevel}` : na;

  const publicComments = (data.comments ?? []).filter(
    (c) => !c.visibility || c.visibility === 'PUBLIC'
  );

  // Timeline rendered as semantic ordered list <ol> grouped by day when 3+ entries
  const timelineEntries = data.timeline ?? [];
  const shouldGroupByDay = timelineEntries.length >= 3;
  let lastDayHeading = '';
  const timelineListItems = timelineEntries
    .map((item, idx) => {
      const dayLabel = shouldGroupByDay ? formatDayKey(item.createdAt, safeLang) : '';
      const daySeparator =
        dayLabel && dayLabel !== lastDayHeading
          ? `<li class="timeline-day-sep" role="presentation"><span>${escapeHtml(dayLabel)}</span></li>`
          : '';
      if (dayLabel) lastDayHeading = dayLabel;

      const toStatus = item.toStatus ?? labels.initialSubmission;
      const transition = item.fromStatus ? `${item.fromStatus} -> ${toStatus}` : toStatus;
      const tone = getStatusTone(item.toStatus ?? item.fromStatus ?? undefined);
      const isLatest = idx === timelineEntries.length - 1;

      return `${daySeparator}<li class="timeline-item${isLatest ? ' is-latest' : ''}">
        <span class="timeline-dot tone-${tone}" aria-hidden="true"></span>
        <div class="timeline-card">
          <div class="timeline-head">
            <div class="timeline-head-left">
              ${renderStatusChip(transition, tone, 'timeline-status-pill')}
              <span class="timeline-actor">${escapeHtml(item.actorRoleLabel ?? na)}</span>
            </div>
            <div class="timeline-time">${renderTimeTag(item.createdAt, na)}</div>
          </div>
          <p class="timeline-remarks${item.remarks?.trim() ? '' : ' value-empty'}">${escapeHtml(
            item.remarks?.trim() ? item.remarks : na
          )}</p>
        </div>
      </li>`;
    })
    .join('');

  const commentCards = publicComments
    .map(
      (c) => `<article class="comment-bubble">
        <div class="comment-meta">
          <span class="comment-author-chip">${escapeHtml(c.authorRoleLabel ?? na)}</span>
          <span class="comment-time">${renderTimeTag(c.createdAt, na)}</span>
        </div>
        <div class="comment-body">${escapeHtml(c.message ?? '')}</div>
      </article>`
    )
    .join('');

  const photoCards = (data.photos ?? [])
    .map((photo, idx) => {
      const dims = photo.width && photo.height ? `${photo.width}x${photo.height}` : '';
      const sizeStr = formatBytes(photo.fileSize);
      const rawType = (photo.attachmentType ?? '').toUpperCase();
      const chipLabel =
        rawType === 'AFTER'
          ? labels.photoAfterChip
          : rawType === 'CITIZEN_REPLY'
            ? labels.photoReplyChip
            : labels.photoBeforeChip;
      const chipClass = rawType === 'AFTER' ? 'photo-chip-after' : 'photo-chip-before';
      const metaDetails = [photo.attachmentType ?? photo.label ?? `Photo ${idx + 1}`, dims, sizeStr]
        .filter(Boolean)
        .join(' · ');
      const imgTag = isSafeImageDataUrl(photo.dataUrl)
        ? `<img src="${photo.dataUrl}" alt="${escapeHtml(photo.attachmentType ?? `Photo ${idx + 1}`)}" />`
        : `<div class="photo-placeholder">${sectionIconSvg('photos')}</div>`;
      const shaRow = photo.sha256
        ? `<div class="photo-meta mono">SHA-256: ${escapeHtml(photo.sha256.slice(0, 16))}…</div>`
        : '';
      const timeRow = photo.uploadedAt ? `<div class="photo-meta">${renderTimeTag(photo.uploadedAt, na)}</div>` : '';
      return `<figure class="photo-card">
        <div class="photo-media">
          ${imgTag}
          <span class="photo-type-chip ${chipClass}">${escapeHtml(chipLabel)}</span>
        </div>
        <figcaption class="photo-caption">
          <div class="photo-title">${escapeHtml(metaDetails)}</div>
          ${timeRow}
          ${shaRow}
        </figcaption>
      </figure>`;
    })
    .join('');

  const mergedBanner =
    data.merged && data.parentTicketNo
      ? `<div class="banner" role="note">${escapeHtml(
          labels.mergedNotice.includes('{{ticket}}')
            ? labels.mergedNotice.replace('{{ticket}}', data.parentTicketNo)
            : `${labels.mergedNotice}: ${data.parentTicketNo}`
        )}</div>`
      : '';

  const breachInfoHtml =
    data.finalBreachAt ?? data.firstBreachedAt
      ? renderTimeTag(data.finalBreachAt ?? data.firstBreachedAt, na)
      : `<span class="value-empty">${escapeHtml(na)}</span>`;

  const qrSvg = buildQrGridSvgMarkup(data.ticketNo, data.qrNonce ?? 0, 96, verificationUrl);
  const statusTone = getStatusTone(data.status);
  const slaTone = getStatusTone(data.slaState ?? data.slaOutcome);
  const slaPct = computeSlaElapsedPercent(data);
  const safeCssTicket = (data.ticketNo || 'Complaint').replace(/[^a-zA-Z0-9._-]/g, '');

  return `<!DOCTYPE html>
<html lang="${safeLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(data.ticketNo)} — ${escapeHtml(labels.docTitle)}</title>
  <style>
    /* ======================================================================
       1. DESIGN TOKENS
       ====================================================================== */
    :root {
      --cc-header-bg: #e3f4f8;
      --cc-header-surface: #eef8fb;
      --cc-header-border: #e6eaf0;
      --cc-header-text: #131a2e;
      --cc-header-muted: #5b6475;
      --cc-accent-lime: #ff4d1c;
      --cc-accent-solid: #d93a0b;
      --cc-accent-lime-ink: #ffffff;
      --cc-accent-soft: #ffe9e1;

      --cc-page-bg: #eef2f6;
      --cc-sheet-bg: #ffffff;
      --cc-surface-subtle: #f5f7fa;
      --cc-ink: #131a2e;
      --cc-ink-muted: #5b6475;
      --cc-ink-empty: #8b95a6;
      --cc-border: #e6eaf0;

      --cc-status-submitted: #2563eb;
      --cc-status-submitted-bg: #e7efff;
      --cc-status-progress: #a16207;
      --cc-status-progress-bg: #fff6d6;
      --cc-status-resolved: #15803d;
      --cc-status-resolved-bg: #e4f6ea;
      --cc-status-escalated: #c81e3a;
      --cc-status-escalated-bg: #ffe4e8;
      --cc-status-paused: #64748b;
      --cc-status-paused-bg: #eef1f5;

      --cc-font-sans: "Plus Jakarta Sans", "Outfit", "Noto Sans Tamil", "Nirmala UI", "Latha", "Tamil Sangam MN", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --cc-font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      --cc-radius-sheet: 22px;
      --cc-radius-card: 16px;
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px 40px;
      background: var(--cc-page-bg);
      color: var(--cc-ink);
      font-family: var(--cc-font-sans);
      font-size: 14px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .mono { font-family: var(--cc-font-mono); }
    .icon-inline { width: 13px; height: 13px; flex-shrink: 0; }

    .sheet {
      max-width: 900px;
      margin: 0 auto;
      background: var(--cc-sheet-bg);
      border: 1px solid var(--cc-border);
      border-radius: var(--cc-radius-sheet);
      overflow: hidden;
      box-shadow: 0 10px 32px rgba(15, 26, 21, 0.08);
    }

    /* ======================================================================
       2. HERO HEADER (Deep green + lime radial highlight + scannable QR)
       ====================================================================== */
    .doc-header {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: stretch;
      gap: 20px;
      padding: 28px 32px;
      background:
        radial-gradient(circle at 86% 14%, rgba(255, 77, 28, 0.08), transparent 46%),
        linear-gradient(135deg, var(--cc-header-bg) 0%, var(--cc-header-surface) 100%);
      color: var(--cc-header-text);
      border-bottom: 3px solid var(--cc-accent-lime);
    }
    .header-main { flex: 1 1 460px; min-width: 0; }
    .brand-row {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--cc-accent-solid);
    }
    .brand-shield { width: 18px; height: 18px; color: var(--cc-accent-solid); }
    .doc-title {
      margin: 8px 0 12px;
      font-size: 22px;
      line-height: 1.28;
      font-weight: 700;
      color: var(--cc-header-text);
    }
    .ticket-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .ticket-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 14px;
      border-radius: 999px;
      background: var(--cc-sheet-bg);
      border: 1px solid var(--cc-border);
      font-family: var(--cc-font-mono);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--cc-ink);
    }
    .copy-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--cc-border);
      background: var(--cc-sheet-bg);
      color: var(--cc-ink);
      font-family: var(--cc-font-sans);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;
    }
    .copy-btn-dark {
      border-color: var(--cc-border);
      background: var(--cc-sheet-bg);
      color: var(--cc-ink);
    }
    .copy-btn-dark:hover { background: var(--cc-accent-soft); border-color: var(--cc-accent-lime); }

    .header-facts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
      margin-top: 14px;
    }
    .fact-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.78);
      border: 1px solid var(--cc-border);
      color: var(--cc-ink);
    }

    /* Status chips (WCAG AA on both white paper & dark header) */
    .status-chip, .timeline-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid transparent;
      line-height: 1.2;
    }
    .chip-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: currentColor;
      flex-shrink: 0;
    }
    .tone-submitted {
      color: var(--cc-status-submitted);
      background: var(--cc-status-submitted-bg);
      border-color: rgba(37, 99, 235, 0.26);
    }
    .tone-progress {
      color: var(--cc-status-progress);
      background: var(--cc-status-progress-bg);
      border-color: rgba(180, 83, 9, 0.26);
    }
    .tone-resolved {
      color: var(--cc-status-resolved);
      background: var(--cc-status-resolved-bg);
      border-color: rgba(21, 128, 61, 0.26);
    }
    .tone-escalated {
      color: var(--cc-status-escalated);
      background: var(--cc-status-escalated-bg);
      border-color: rgba(185, 28, 28, 0.26);
    }
    .tone-paused {
      color: var(--cc-status-paused);
      background: var(--cc-status-paused-bg);
      border-color: rgba(107, 114, 128, 0.28);
    }

    .qr-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 12px;
      background: #ffffff;
      color: var(--cc-ink);
      border: 1px solid rgba(255, 255, 255, 0.2);
      flex-shrink: 0;
    }
    .qr-box svg { display: block; border-radius: 4px; }
    .qr-caption {
      font-size: 10.5px;
      font-weight: 700;
      color: var(--cc-ink-muted);
      text-align: center;
      max-width: 118px;
      line-height: 1.25;
    }

    /* ======================================================================
       3. STICKY TOOLBAR (Screen-only)
       ====================================================================== */
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 32px;
      background: rgba(247, 250, 248, 0.92);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--cc-border);
      font-size: 12.5px;
      color: var(--cc-ink-muted);
    }
    .toolbar-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .btn-primary {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 18px;
      border-radius: 999px;
      border: none;
      background: var(--cc-accent-solid);
      color: #ffffff;
      font-family: var(--cc-font-sans);
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 16px rgba(255, 77, 28, 0.28);
      transition: transform 0.14s ease, filter 0.14s ease;
    }
    .btn-primary:hover { filter: brightness(0.96); }
    button:focus-visible, a:focus-visible {
      outline: 2px solid var(--cc-accent-lime);
      outline-offset: 2px;
    }

    /* ======================================================================
       4. SECTIONS & DEFINITION LAYOUT
       ====================================================================== */
    .content { padding: 28px 32px 32px; display: grid; gap: 28px; }
    .section { break-inside: avoid; }
    .section-heading {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 14px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--cc-border);
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--cc-ink);
      break-after: avoid;
    }
    .section-icon { width: 17px; height: 17px; color: var(--cc-status-resolved); flex-shrink: 0; }

    .dl-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px 22px;
      margin: 0;
    }
    .field-item {
      margin: 0;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--cc-border);
      break-inside: avoid;
    }
    .field-label {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--cc-ink-muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .field-value {
      margin: 4px 0 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--cc-ink);
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .value-empty { color: var(--cc-ink-empty); font-weight: 500; }

    .banner {
      padding: 11px 15px;
      border-radius: var(--cc-radius-card);
      border: 1px solid rgba(37, 99, 235, 0.28);
      background: var(--cc-status-submitted-bg);
      color: var(--cc-status-submitted);
      font-size: 13.5px;
      font-weight: 600;
    }

    /* Location Coordinates Card */
    .coords-card {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
      padding: 12px 16px;
      border-radius: var(--cc-radius-card);
      border: 1px solid var(--cc-border);
      background: var(--cc-surface-subtle);
      break-inside: avoid;
    }
    .coords-main { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .coords-value { font-size: 14px; font-weight: 700; color: var(--cc-ink); }
    .accuracy-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--cc-sheet-bg);
      border: 1px solid var(--cc-border);
      font-size: 11.5px;
      font-weight: 600;
      color: var(--cc-ink-muted);
    }
    .coords-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .maps-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--cc-status-resolved);
      color: var(--cc-status-resolved);
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
    }
    .maps-link:hover { background: var(--cc-status-resolved-bg); }

    /* SLA Progress Bar */
    .sla-progress-card {
      margin-bottom: 16px;
      padding: 14px 16px;
      border-radius: var(--cc-radius-card);
      border: 1px solid var(--cc-border);
      background: var(--cc-surface-subtle);
      break-inside: avoid;
    }
    .sla-progress-top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .sla-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background: var(--cc-border);
      overflow: hidden;
    }
    .sla-fill {
      height: 100%;
      width: var(--sla-pct, 0%);
      border-radius: 999px;
      background: var(--cc-status-resolved);
    }
    .sla-fill.tone-progress { background: var(--cc-status-progress); }
    .sla-fill.tone-escalated { background: var(--cc-status-escalated); }
    .sla-fill.tone-paused { background: var(--cc-status-paused); }
    .sla-fill.tone-submitted { background: var(--cc-status-submitted); }

    /* Description Quote Block */
    .desc-quote {
      margin: 0;
      padding: 14px 18px;
      border-left: 4px solid var(--cc-accent-lime);
      border-radius: 0 var(--cc-radius-card) var(--cc-radius-card) 0;
      background: var(--cc-surface-subtle);
      max-width: 75ch;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 14px;
      line-height: 1.65;
      color: var(--cc-ink);
      break-inside: avoid;
    }

    /* Photos Grid */
    .photos-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
    }
    .photo-card {
      margin: 0;
      border: 1px solid var(--cc-border);
      border-radius: var(--cc-radius-card);
      overflow: hidden;
      background: var(--cc-sheet-bg);
      break-inside: avoid;
    }
    .photo-media { position: relative; background: var(--cc-surface-subtle); }
    .photo-media img {
      display: block;
      width: 100%;
      max-height: 190px;
      object-fit: cover;
    }
    .photo-placeholder {
      height: 130px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--cc-ink-empty);
    }
    .photo-type-chip {
      position: absolute;
      top: 8px;
      left: 8px;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
    }
    .photo-chip-before { background: rgba(19, 26, 46, 0.85); color: #ffffff; }
    .photo-chip-after { background: var(--cc-accent-solid); color: #ffffff; }
    .photo-caption { padding: 10px 12px; font-size: 12px; }
    .photo-title { font-weight: 700; color: var(--cc-ink); }
    .photo-meta { margin-top: 3px; font-size: 11.5px; color: var(--cc-ink-muted); }

    /* Empty state card */
    .empty-state {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 14px 16px;
      border-radius: var(--cc-radius-card);
      border: 1px dashed var(--cc-border);
      background: var(--cc-surface-subtle);
      font-size: 13.5px;
      color: var(--cc-ink-muted);
    }

    /* ======================================================================
       5. VERTICAL ACTIVITY TIMELINE
       ====================================================================== */
    .timeline-list {
      position: relative;
      list-style: none;
      margin: 0;
      padding: 4px 0 4px 24px;
      display: grid;
      gap: 12px;
    }
    .timeline-list::before {
      content: "";
      position: absolute;
      left: 7px;
      top: 12px;
      bottom: 12px;
      width: 2px;
      background: linear-gradient(to bottom, var(--cc-border) 0%, var(--cc-border) 82%, transparent 100%);
    }
    .timeline-day-sep {
      margin: 6px 0 -2px -24px;
      padding-left: 24px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--cc-ink-muted);
      break-after: avoid;
    }
    .timeline-day-sep span {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      background: var(--cc-surface-subtle);
      border: 1px solid var(--cc-border);
    }
    .timeline-item { position: relative; break-inside: avoid; }
    .timeline-dot {
      position: absolute;
      left: -22px;
      top: 14px;
      width: 12px;
      height: 12px;
      border-radius: 999px;
      background: currentColor;
      border: 2px solid var(--cc-sheet-bg);
      box-shadow: 0 0 0 1px var(--cc-border);
    }
    .timeline-item.is-latest .timeline-dot {
      box-shadow: 0 0 0 3px var(--cc-accent-soft);
    }
    .timeline-card {
      padding: 11px 14px;
      border-radius: var(--cc-radius-card);
      border: 1px solid var(--cc-border);
      background: var(--cc-surface-subtle);
    }
    .timeline-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .timeline-head-left { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .timeline-actor { font-size: 12.5px; font-weight: 700; color: var(--cc-ink); }
    .timeline-time { font-size: 11.5px; color: var(--cc-ink-muted); }
    .timeline-remarks { margin: 6px 0 0; font-size: 13.5px; color: var(--cc-ink); white-space: pre-wrap; word-break: break-word; }

    /* Comments */
    .comments-list { display: grid; gap: 10px; }
    .comment-bubble {
      padding: 12px 16px;
      border-radius: var(--cc-radius-card);
      border: 1px solid var(--cc-border);
      background: var(--cc-surface-subtle);
      break-inside: avoid;
    }
    .comment-meta {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .comment-author-chip {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--cc-sheet-bg);
      border: 1px solid var(--cc-border);
      font-size: 11.5px;
      font-weight: 700;
      color: var(--cc-ink);
    }
    .comment-time { font-size: 11.5px; color: var(--cc-ink-muted); }
    .comment-body { font-size: 14px; white-space: pre-wrap; word-break: break-word; color: var(--cc-ink); }

    /* Footer */
    .doc-footer {
      padding: 18px 32px 22px;
      border-top: 1px solid var(--cc-border);
      background: var(--cc-surface-subtle);
      font-size: 11.5px;
      color: var(--cc-ink-muted);
      line-height: 1.5;
    }
    .doc-footer p { margin: 2px 0; overflow-wrap: anywhere; }

    /* ======================================================================
       6. SCREEN-ONLY MOTION & RESPONSIVE RULES
       ====================================================================== */
    @media (prefers-reduced-motion: no-preference) {
      @keyframes fadeUp {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes fadeOnly {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes slaGrow {
        from { width: 0%; }
        to { width: var(--sla-pct, 0%); }
      }
      .doc-header { animation: fadeOnly 280ms ease-out both; }
      .content .section { animation: fadeUp 320ms ease-out both; }
      .content .section:nth-child(1) { animation-delay: 0ms; }
      .content .section:nth-child(2) { animation-delay: 50ms; }
      .content .section:nth-child(3) { animation-delay: 100ms; }
      .content .section:nth-child(4) { animation-delay: 150ms; }
      .content .section:nth-child(5) { animation-delay: 200ms; }
      .content .section:nth-child(6) { animation-delay: 250ms; }
      .sla-fill { animation: slaGrow 700ms cubic-bezier(0.22, 1, 0.36, 1) both; }
      .btn-primary:hover, .copy-btn:hover { transform: translateY(-1px); }
      .btn-primary:active, .copy-btn:active { transform: scale(0.97); }
    }

    @media (max-width: 720px) {
      body { padding: 12px 8px 28px; }
      .doc-header, .toolbar, .content, .doc-footer { padding-left: 18px; padding-right: 18px; }
      .dl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 480px) {
      .dl-grid { grid-template-columns: 1fr; }
      .qr-box { width: 100%; }
    }

    /* ======================================================================
       7. PRINT & PDF RULES
       ====================================================================== */
    @page {
      size: A4;
      margin: 14mm;
      @top-left {
        content: "CivicCare · ${safeCssTicket}";
        font-size: 9pt;
        color: #5b6b61;
      }
      @bottom-right {
        content: counter(page) " / " counter(pages);
        font-size: 9pt;
        color: #5b6b61;
      }
    }
    @media print {
      * {
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
        animation: none !important;
        transition: none !important;
      }
      body { background: #ffffff; padding: 0; }
      .sheet {
        max-width: 100%;
        border: none;
        border-radius: 0;
        box-shadow: none;
      }
      .toolbar, .copy-btn { display: none !important; }
      a[href^="http"]::after {
        content: " (" attr(href) ")";
        font-family: var(--cc-font-mono);
        font-size: 10.5px;
        font-weight: 400;
        color: var(--cc-ink-muted);
        word-break: break-all;
      }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header class="doc-header">
      <div class="header-main">
        <div class="brand-row">
          <svg class="brand-shield" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M12 2 4 5.5v6c0 5.05 3.4 9.74 8 10.95 4.6-1.21 8-5.9 8-10.95v-6L12 2Zm-1.1 13.3L7.6 12l1.2-1.2 2.1 2.1 4.3-4.3 1.2 1.2-5.5 5.5Z" />
          </svg>
          <span>${escapeHtml(labels.portalTitle)}</span>
        </div>
        <h1 class="doc-title">${escapeHtml(labels.docTitle)}</h1>
        <div class="ticket-row">
          <span class="ticket-badge">${escapeHtml(data.ticketNo)}</span>
          <button type="button" class="copy-btn copy-btn-dark" data-copy="${escapeHtml(data.ticketNo)}" data-copied-label="${escapeHtml(labels.copiedNotice)}">${escapeHtml(labels.copyTicketButton)}</button>
          ${data.status ? renderStatusChip(data.status, statusTone) : ''}
        </div>
        <div class="header-facts">
          ${data.priority ? `<span class="fact-chip"><span>${escapeHtml(labels.priority)}:</span> ${renderStatusChip(data.priority, formatPriorityTone(data.priority))}</span>` : ''}
          ${data.slaState ? `<span class="fact-chip"><span>${escapeHtml(labels.slaState)}:</span> ${renderStatusChip(data.slaState, slaTone)}</span>` : ''}
          ${data.categoryName ? `<span class="fact-chip">${escapeHtml(data.categoryName)}</span>` : ''}
        </div>
      </div>
      <div class="qr-box">
        ${qrSvg}
        <div class="qr-caption">${escapeHtml(labels.scanToVerify)} · ${escapeHtml(labels.verificationCode)}</div>
      </div>
    </header>

    <div class="toolbar">
      <span>${escapeHtml(labels.generatedAt)}: <time class="mono" datetime="${escapeHtml(nowIso)}">${escapeHtml(downloadedText)}</time></span>
      <div class="toolbar-actions">
        <button type="button" class="copy-btn" data-copy="${escapeHtml(data.ticketNo)}" data-copied-label="${escapeHtml(labels.copiedNotice)}">${escapeHtml(labels.copyTicketButton)}</button>
        <button type="button" class="btn-primary" id="cc-print-btn">
          <svg class="icon-inline" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1.5h8v3H4v-3Zm-2 4A1.5 1.5 0 0 0 .5 7v3.5A1.5 1.5 0 0 0 2 12h1.5v2.5h9V12H14a1.5 1.5 0 0 0 1.5-1.5V7A1.5 1.5 0 0 0 14 5.5H2Zm2.5 5v2.5h7v-2.5h-7Z"/></svg>
          <span>${escapeHtml(labels.printButton)}</span>
        </button>
      </div>
    </div>

    <div class="content">
      ${mergedBanner}

      <section class="section" aria-labelledby="sec-overview">
        <h2 class="section-heading" id="sec-overview">${sectionIconSvg('overview')}<span>${escapeHtml(labels.overviewHeading)}</span></h2>
        <dl class="dl-grid">
          ${fieldItem(labels.ticketNo, escapeHtml(data.ticketNo), { mono: true })}
          ${fieldItem(labels.status, data.status ? renderStatusChip(data.status, statusTone) : escapeHtml(na), { isEmpty: !data.status })}
          ${fieldItem(labels.priority, escapeHtml(data.priority ?? na), { isEmpty: !data.priority })}
          ${fieldItem(labels.submittedAt, renderTimeTag(data.createdAt, na), { isEmpty: !data.createdAt })}
          ${fieldItem(labels.complaintId, escapeHtml(data.id ?? na), { mono: true, isEmpty: !data.id })}
          ${fieldItem(labels.category, escapeHtml(data.categoryName ?? na), { isEmpty: !data.categoryName })}
          ${fieldItem(labels.department, escapeHtml(data.departmentName ?? na), { isEmpty: !data.departmentName })}
          ${fieldItem(labels.ward, escapeHtml(wardValue), { isEmpty: wardValue === na })}
          ${fieldItem(labels.reporter, escapeHtml(reporterValue))}
          ${fieldItem(labels.escalationLevel, escapeHtml(escalationValue), { mono: data.escalationLevel !== undefined, isEmpty: escalationValue === na })}
          ${fieldItem(labels.affectedCount, escapeHtml(String(data.affectedCount ?? 1)))}
          ${fieldItem(labels.updatedAt, renderTimeTag(data.updatedAt, na), { isEmpty: !data.updatedAt })}
        </dl>
      </section>

      <section class="section" aria-labelledby="sec-location">
        <h2 class="section-heading" id="sec-location">${sectionIconSvg('location')}<span>${escapeHtml(labels.locationHeading)}</span></h2>
        ${
          hasCoords
            ? `<div class="coords-card">
                <div class="coords-main">
                  <span class="coords-value mono">${escapeHtml(coordString)}</span>
                  ${accuracyValue !== na ? `<span class="accuracy-badge">${escapeHtml(accuracyValue)}</span>` : ''}
                </div>
                <div class="coords-actions">
                  <button type="button" class="copy-btn" data-copy="${escapeHtml(coordString)}" data-copied-label="${escapeHtml(labels.copiedNotice)}">${escapeHtml(labels.copyCoordsButton)}</button>
                  ${googleMapsHref ? `<a class="maps-link" href="${escapeHtml(googleMapsHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(labels.openInMaps)}</a>` : ''}
                </div>
              </div>`
            : ''
        }
        <dl class="dl-grid">
          ${fieldItem(labels.address, escapeHtml(data.address?.trim() ? data.address : na), { isEmpty: !data.address?.trim() })}
          ${fieldItem(labels.coordinates, escapeHtml(coordString), { mono: hasCoords, isEmpty: !hasCoords })}
          ${fieldItem(labels.accuracy, escapeHtml(accuracyValue), { isEmpty: accuracyValue === na })}
          ${fieldItem(labels.addressSource, escapeHtml(data.addressSource ?? na), { isEmpty: !data.addressSource })}
          ${fieldItem(labels.photoGeoMatch, escapeHtml(photoGeoValue), { isEmpty: photoGeoValue === na })}
        </dl>
      </section>

      <section class="section" aria-labelledby="sec-sla">
        <h2 class="section-heading" id="sec-sla">${sectionIconSvg('sla')}<span>${escapeHtml(labels.slaHeading)}</span></h2>
        <div class="sla-progress-card">
          <div class="sla-progress-top">
            <span><strong>${escapeHtml(labels.slaElapsedLabel)}:</strong> <span class="mono">${slaPct}%</span>${data.slaWindowSeconds ? ` (${escapeHtml(formatDuration(data.slaWindowSeconds, na))})` : ''}</span>
            <span>${escapeHtml(labels.slaDueAt)}: ${renderTimeTag(data.slaDueAt, na)}</span>
          </div>
          <div class="sla-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${slaPct}" aria-label="${escapeHtml(labels.slaElapsedLabel)}">
            <div class="sla-fill tone-${slaTone}" style="--sla-pct: ${slaPct}%"></div>
          </div>
        </div>
        <dl class="dl-grid">
          ${fieldItem(labels.slaState, data.slaState ? renderStatusChip(data.slaState, slaTone) : escapeHtml(na), { isEmpty: !data.slaState })}
          ${fieldItem(labels.slaWindow, escapeHtml(formatDuration(data.slaWindowSeconds, na)), { isEmpty: !data.slaWindowSeconds })}
          ${fieldItem(labels.slaDueAt, renderTimeTag(data.slaDueAt, na), { isEmpty: !data.slaDueAt })}
          ${fieldItem(labels.slaPausedAt, renderTimeTag(data.slaPausedAt, na), { isEmpty: !data.slaPausedAt })}
          ${fieldItem(labels.pausedDuration, escapeHtml(formatDuration(data.pausedDurationSeconds, na)), { isEmpty: data.pausedDurationSeconds === undefined || data.pausedDurationSeconds === null })}
          ${fieldItem(labels.slaOutcome, escapeHtml(data.slaOutcome ?? na), { isEmpty: !data.slaOutcome })}
          ${fieldItem(labels.breachedAt, breachInfoHtml, { isEmpty: !(data.finalBreachAt ?? data.firstBreachedAt) })}
        </dl>
      </section>

      <section class="section" aria-labelledby="sec-desc">
        <h2 class="section-heading" id="sec-desc">${sectionIconSvg('desc')}<span>${escapeHtml(labels.descriptionHeading)}</span></h2>
        <blockquote class="desc-quote${data.description?.trim() ? '' : ' value-empty'}">${escapeHtml(
          data.description?.trim() ? data.description : labels.noDescription
        )}</blockquote>
      </section>

      <section class="section" aria-labelledby="sec-photos">
        <h2 class="section-heading" id="sec-photos">${sectionIconSvg('photos')}<span>${escapeHtml(labels.attachmentsHeading)}</span></h2>
        ${
          photoCards
            ? `<div class="photos-grid">${photoCards}</div>`
            : `<div class="empty-state">${sectionIconSvg('photos')}<span>${escapeHtml(labels.noAttachments)}</span></div>`
        }
      </section>

      <section class="section" aria-labelledby="sec-timeline">
        <h2 class="section-heading" id="sec-timeline">${sectionIconSvg('timeline')}<span>${escapeHtml(labels.timelineHeading)}</span></h2>
        ${
          timelineListItems
            ? `<ol class="timeline-list">${timelineListItems}</ol>`
            : `<div class="empty-state">${sectionIconSvg('timeline')}<span>${escapeHtml(labels.noTimeline)}</span></div>`
        }
      </section>

      <section class="section" aria-labelledby="sec-comments">
        <h2 class="section-heading" id="sec-comments">${sectionIconSvg('comments')}<span>${escapeHtml(labels.commentsHeading)}</span></h2>
        ${
          commentCards
            ? `<div class="comments-list">${commentCards}</div>`
            : `<div class="empty-state">${sectionIconSvg('comments')}<span>${escapeHtml(labels.noComments)}</span></div>`
        }
      </section>
    </div>

    <footer class="doc-footer">
      <p><strong>${escapeHtml(labels.portalTitle)}</strong> · ${escapeHtml(labels.generatedAt)}: <time class="mono" datetime="${escapeHtml(nowIso)}">${escapeHtml(downloadedText)}</time> · ${escapeHtml(labels.scanToVerify)}: <a href="${escapeHtml(verificationUrl)}">${escapeHtml(verificationUrl)}</a></p>
      <p>${escapeHtml(labels.footerRecordNote)}</p>
    </footer>
  </main>

  <script>
    (function () {
      var printBtn = document.getElementById('cc-print-btn');
      if (printBtn) {
        printBtn.addEventListener('click', function () {
          window.print();
        });
      }
      document.addEventListener('click', function (ev) {
        var target = ev.target && ev.target.closest ? ev.target.closest('[data-copy]') : null;
        if (!target) return;
        var text = target.getAttribute('data-copy');
        if (!text) return;
        var origLabel = target.textContent;
        var copiedLabel = target.getAttribute('data-copied-label') || 'Copied';
        var showDone = function () {
          target.textContent = copiedLabel;
          window.setTimeout(function () {
            target.textContent = origLabel;
          }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(showDone, function () {});
        } else {
          try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showDone();
          } catch (e) {}
        }
      });
    })();
  </script>
</body>
</html>`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchComplaintReceiptPhotos(
  complaint: Schemas['ComplaintDetailDto']
): Promise<ComplaintReceiptPhoto[]> {
  const attachments = complaint.attachments ?? [];
  if (!complaint.id || attachments.length === 0) return [];

  return Promise.all(
    attachments.map(async (att) => {
      let dataUrl: string | undefined;
      if (att.id) {
        try {
          const blob = await typedApi.fetchAttachmentBlob(complaint.id!, att.id, false);
          dataUrl = await blobToDataUrl(blob);
        } catch {
          // Preserve photo metadata even if image bytes fail to download
        }
      }
      return {
        id: att.id,
        attachmentType: att.attachmentType,
        mimeType: att.mimeType,
        fileSize: att.fileSize,
        width: att.width,
        height: att.height,
        sha256: att.sha256,
        uploadedAt: att.uploadedAt,
        photoLocationMatches: att.photoLocationMatches,
        dataUrl,
      };
    })
  );
}

export function mapDetailToReceiptData(
  complaint: Schemas['ComplaintDetailDto'],
  extra?: { qrNonce?: number; photos?: ComplaintReceiptPhoto[]; verificationUrl?: string }
): ComplaintReceiptData {
  return {
    id: complaint.id,
    ticketNo: complaint.ticketNo ?? 'complaint',
    status: complaint.status,
    priority: complaint.priority,
    merged: complaint.merged,
    parentTicketNo: complaint.parentTicketNo,
    escalationLevel: complaint.escalationLevel,
    affectedCount: complaint.affectedCount,
    categoryName: complaint.categoryName,
    departmentName: complaint.departmentName,
    wardNumber: complaint.wardNumber,
    wardName: complaint.wardName,
    anonymous: complaint.anonymous,
    citizenDisplayName: complaint.citizenDisplayName,
    latitude: complaint.latitude,
    longitude: complaint.longitude,
    accuracyMeters: complaint.accuracyMeters,
    address: complaint.address,
    addressSource: complaint.addressSource,
    description: complaint.description,
    photoLocationMatches: complaint.photoLocationMatches,
    slaState: complaint.slaState,
    slaWindowSeconds: complaint.slaWindowSeconds,
    slaDueAt: complaint.slaDueAt,
    slaPausedAt: complaint.slaPausedAt,
    pausedDurationSeconds: complaint.pausedDurationSeconds,
    firstBreachedAt: complaint.firstBreachedAt,
    finalBreachAt: complaint.finalBreachAt,
    slaOutcome: complaint.slaOutcome,
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    timeline: complaint.timeline,
    comments: complaint.comments,
    photos: extra?.photos ?? complaint.attachments,
    qrNonce: extra?.qrNonce,
    verificationUrl: extra?.verificationUrl,
  };
}

export async function downloadFullComplaintDetail(
  complaint: Schemas['ComplaintDetailDto'],
  options: { lang: string; labels: ComplaintReceiptLabels; qrNonce?: number }
): Promise<string> {
  const photos = await fetchComplaintReceiptPhotos(complaint);
  const receiptData = mapDetailToReceiptData(complaint, {
    qrNonce: options.qrNonce,
    photos,
  });
  return downloadComplaintReceipt(receiptData, {
    lang: options.lang,
    labels: options.labels,
  });
}

export async function buildSubmissionReceiptData(
  submission: Schemas['ComplaintSubmissionResponse'],
  draft: {
    categoryName?: string;
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number | null;
    address?: string;
    addressSource?: string;
    description?: string;
    anonymous?: boolean;
  },
  localPhotos: Array<{ file: File }> = []
): Promise<ComplaintReceiptData> {
  if (submission.id) {
    try {
      const fullDetail = await typedApi.get('/api/complaints/{id}', {
        pathParams: { id: submission.id },
      });
      const photos = await fetchComplaintReceiptPhotos(fullDetail);
      return mapDetailToReceiptData(
        {
          ...fullDetail,
          description: fullDetail.description ?? draft.description,
          categoryName: fullDetail.categoryName ?? draft.categoryName,
          address: fullDetail.address ?? submission.address ?? draft.address,
        },
        { photos }
      );
    } catch {
      // Fall back to combining submission response, draft fields, and local photo blobs
    }
  }

  const fallbackPhotos: ComplaintReceiptPhoto[] = await Promise.all(
    localPhotos.map(async (p, idx) => {
      let dataUrl: string | undefined;
      try {
        dataUrl = await blobToDataUrl(p.file);
      } catch {
        // Ignore read failures on fallback
      }
      return {
        label: p.file.name || `Photo ${idx + 1}`,
        attachmentType: 'BEFORE',
        mimeType: p.file.type,
        fileSize: p.file.size,
        dataUrl,
      };
    })
  );

  return {
    id: submission.id,
    ticketNo: submission.ticketNo ?? 'complaint',
    status: submission.status ?? 'SUBMITTED',
    merged: submission.merged,
    parentTicketNo: submission.parentTicketNo,
    affectedCount: submission.affectedCount ?? 1,
    categoryName: draft.categoryName,
    departmentName: submission.departmentName,
    wardName: submission.wardName,
    anonymous: draft.anonymous,
    latitude: draft.latitude,
    longitude: draft.longitude,
    accuracyMeters: draft.accuracyMeters,
    address: submission.address ?? draft.address,
    addressSource: draft.addressSource,
    description: draft.description,
    slaDueAt: submission.slaDueAt,
    createdAt: submission.createdAt,
    updatedAt: submission.createdAt,
    photos: fallbackPhotos,
  };
}

export function downloadComplaintReceipt(
  data: ComplaintReceiptData,
  options: { lang: string; labels: ComplaintReceiptLabels }
): string {
  const html = buildComplaintReceiptHtml(data, options.lang, options.labels);
  const safeTicket = (data.ticketNo || 'complaint').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeTicket}-complaint-details.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return html;
}
