export type MockGroup = 'notifications' | 'feedback' | 'analytics' | 'public-tracking';

const ALL_MOCK_GROUPS: readonly MockGroup[] = [
  'notifications',
  'feedback',
  'analytics',
  'public-tracking',
];

export function getEnabledMockGroups(): Set<MockGroup> {
  const raw = import.meta.env.VITE_MOCK_GROUPS ?? '';
  const enabled = new Set<MockGroup>();
  for (const part of String(raw).split(',')) {
    const trimmed = part.trim() as MockGroup;
    if (ALL_MOCK_GROUPS.includes(trimmed)) {
      enabled.add(trimmed);
    }
  }
  return enabled;
}

export function isMockGroupEnabled(group: MockGroup): boolean {
  return getEnabledMockGroups().has(group);
}

export const MOCK_ENDPOINTS = {
  notifications: [
    'GET /api/notifications',
    'POST /api/notifications/{id}/read',
    'POST /api/notifications/read-all',
  ],
  feedback: [
    'POST /api/complaints/{id}/feedback',
    'POST /api/complaints/{id}/close',
    'POST /api/complaints/{id}/reopen',
  ],
  analytics: [
    'GET /api/admin/analytics/summary',
    'GET /api/admin/analytics/hotspots',
    'GET /api/admin/analytics/export.csv',
  ],
  'public-tracking': [
    'GET /api/public/track/{token}',
    'GET /api/public/sla-report',
  ],
} as const;
