export interface MockNotificationItem {
  id: string;
  title: string;
  message: string;
  complaintId: string;
  ticketNo: string;
  createdAt: string;
  read: boolean;
}

export interface MockFeedbackRecord {
  complaintId: string;
  rating: number;
  comment: string;
  submittedAt: string;
}

export const mockNotificationsState: MockNotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Supervisor assigned to your report',
    message: 'Your street lighting report has been routed to the Ward 14 electrical team.',
    complaintId: '00000000-0000-0000-0000-000000000101',
    ticketNo: 'CMP-2026-000101',
    createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    read: false,
  },
  {
    id: 'notif-2',
    title: 'More information requested',
    message: 'Field Officer requested a clearer landmark near the junction. SLA clock is paused.',
    complaintId: '00000000-0000-0000-0000-000000000102',
    ticketNo: 'CMP-2026-000102',
    createdAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
    read: false,
  },
  {
    id: 'notif-3',
    title: 'Issue marked resolved',
    message: 'After-repair verification photo uploaded. Please rate the resolution or confirm closure.',
    complaintId: '00000000-0000-0000-0000-000000000103',
    ticketNo: 'CMP-2026-000103',
    createdAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
    read: true,
  },
];

export const mockFeedbackState = new Map<string, MockFeedbackRecord>();
export const mockComplaintOverrides = new Map<
  string,
  { status: 'CLOSED' | 'REOPENED'; reason?: string; updatedAt: string }
>();

export interface MockAnalyticsSummary {
  slaCompliancePercent: number;
  avgResolutionHours: number;
  totalResolved: number;
  departmentRanking: Array<{
    department: string;
    compliancePercent: number;
    resolvedCount: number;
  }>;
  categoryTrends: Array<{
    month: string;
    streetLighting: number;
    roads: number;
    sanitation: number;
    water: number;
  }>;
}

export interface MockHotspotPoint {
  lat: number;
  lng: number;
  intensity: number;
  count: number;
  wardName: string;
  categoryName: string;
}

export const mockAnalyticsSummary: MockAnalyticsSummary = {
  slaCompliancePercent: 88.4,
  avgResolutionHours: 19.6,
  totalResolved: 342,
  departmentRanking: [
    { department: 'Electrical & Lighting', compliancePercent: 93, resolvedCount: 112 },
    { department: 'Water Supply', compliancePercent: 89, resolvedCount: 84 },
    { department: 'Solid Waste', compliancePercent: 86, resolvedCount: 91 },
    { department: 'Roads & Bridges', compliancePercent: 81, resolvedCount: 55 },
  ],
  categoryTrends: [
    { month: 'Jul', streetLighting: 28, roads: 19, sanitation: 22, water: 15 },
    { month: 'Aug', streetLighting: 34, roads: 24, sanitation: 25, water: 18 },
    { month: 'Sep', streetLighting: 31, roads: 28, sanitation: 21, water: 22 },
    { month: 'Oct', streetLighting: 26, roads: 22, sanitation: 27, water: 19 },
    { month: 'Nov', streetLighting: 24, roads: 18, sanitation: 20, water: 16 },
  ],
};

export const mockAnalyticsHotspots: MockHotspotPoint[] = [
  { lat: 13.0827, lng: 80.2707, intensity: 0.9, count: 14, wardName: 'Ward 14', categoryName: 'Street Lighting' },
  { lat: 13.0604, lng: 80.2496, intensity: 0.75, count: 9, wardName: 'Ward 12', categoryName: 'Potholes' },
  { lat: 13.0418, lng: 80.2341, intensity: 0.85, count: 11, wardName: 'Ward 18', categoryName: 'Drainage' },
  { lat: 13.0982, lng: 80.2855, intensity: 0.6, count: 6, wardName: 'Ward 5', categoryName: 'Solid Waste' },
  { lat: 13.0285, lng: 80.2219, intensity: 0.7, count: 8, wardName: 'Ward 22', categoryName: 'Water Leak' },
];

export interface MockPublicTrackDto {
  ticketNo: string;
  categoryName: string;
  status: 'SUBMITTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'AWAITING_INFO' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' | 'REOPENED' | 'REJECTED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  createdAt: string;
  updatedAt: string;
  slaState: 'ON_TRACK' | 'WARNING_75' | 'URGENT_90' | 'BREACHED' | 'PAUSED';
  slaDueAt: string;
  slaWindowSeconds: number;
  slaPausedAt?: string | null;
  slaFraction: number;
  escalationLevel: number;
  finalBreachAt?: string | null;
}

export interface MockPublicSlaReportDto {
  generatedAt: string;
  slaCompliancePercent: number;
  avgResolutionHours: number;
  totalOpen: number;
  totalResolved: number;
  byDepartment: Array<{ department: string; compliancePercent: number; openCount: number }>;
  wardHotspots: MockHotspotPoint[];
}

export const mockPublicTrackMap: Record<string, MockPublicTrackDto> = {
  'demo-track-1': {
    ticketNo: 'CMP-2026-000101',
    categoryName: 'Street Lighting',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    createdAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
    updatedAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    slaState: 'WARNING_75',
    slaDueAt: new Date(Date.now() + 2 * 3600_000).toISOString(),
    slaWindowSeconds: 28_800,
    slaFraction: 0.78,
    escalationLevel: 1,
  },
  'demo-track-2': {
    ticketNo: 'CMP-2026-000102',
    categoryName: 'Water Leak',
    status: 'AWAITING_INFO',
    priority: 'MEDIUM',
    createdAt: new Date(Date.now() - 12 * 3600_000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    slaState: 'PAUSED',
    slaDueAt: new Date(Date.now() + 18 * 3600_000).toISOString(),
    slaWindowSeconds: 86_400,
    slaPausedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    slaFraction: 0.42,
    escalationLevel: 0,
  },
};

export const mockPublicSlaReport: MockPublicSlaReportDto = {
  generatedAt: new Date().toISOString(),
  slaCompliancePercent: 88.4,
  avgResolutionHours: 19.6,
  totalOpen: 47,
  totalResolved: 342,
  byDepartment: [
    { department: 'Electrical & Lighting', compliancePercent: 93, openCount: 11 },
    { department: 'Water Supply', compliancePercent: 89, openCount: 14 },
    { department: 'Solid Waste', compliancePercent: 86, openCount: 12 },
    { department: 'Roads & Bridges', compliancePercent: 81, openCount: 10 },
  ],
  wardHotspots: mockAnalyticsHotspots,
};
