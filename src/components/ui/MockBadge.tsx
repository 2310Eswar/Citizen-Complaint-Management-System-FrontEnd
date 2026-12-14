import React from 'react';
import { FlaskConical } from 'lucide-react';
import type { MockGroup } from '@/api/mockConfig';

interface MockBadgeProps {
  group: MockGroup;
  className?: string;
}

/**
 * Dev-only badge marking UI backed by MSW mock endpoints (`VITE_MOCK_GROUPS`).
 */
export const MockBadge: React.FC<MockBadgeProps> = ({ group, className = '' }) => {
  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-signal/40 bg-amber-bg px-2.5 py-0.5 text-xs font-medium text-amber-text ${className}`}
      title={`Mocked via VITE_MOCK_GROUPS (${group})`}
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-signal" aria-hidden="true" />
      <span>Mock: {group}</span>
    </span>
  );
};
