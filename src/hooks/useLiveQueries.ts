import { useEffect, useState } from 'react';
import {
  useQuery,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query';
import { typedApi, type Schemas } from '@/api/typedApi';
import { syncServerClock } from './useServerClock';

function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  return visible;
}

/**
 * Polls an active complaint detail view every 15s (pauses while tab is hidden).
 * Transport-agnostic wrapper designed to swap to STOMP in Phase 7 without touching screens.
 */
export function useLiveComplaint(
  complaintId: string | undefined,
  mode: 'officer'
): UseQueryResult<Schemas['OfficerComplaintDetailDto']>;
export function useLiveComplaint(
  complaintId: string | undefined,
  mode?: 'citizen'
): UseQueryResult<Schemas['ComplaintDetailDto']>;
export function useLiveComplaint(
  complaintId: string | undefined,
  mode: 'citizen' | 'officer' = 'citizen'
): UseQueryResult<Schemas['ComplaintDetailDto'] | Schemas['OfficerComplaintDetailDto']> {
  const isVisible = useDocumentVisible();

  return useQuery<Schemas['ComplaintDetailDto'] | Schemas['OfficerComplaintDetailDto']>({
    queryKey: ['complaint-detail', mode, complaintId],
    enabled: Boolean(complaintId),
    queryFn: async () => {
      if (!complaintId) {
        throw new Error('Missing complaint ID');
      }
      const res =
        mode === 'officer'
          ? await typedApi.getWithMeta('/api/officer/complaints/{id}', {
              pathParams: { id: complaintId },
            })
          : await typedApi.getWithMeta('/api/complaints/{id}', {
              pathParams: { id: complaintId },
            });
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      return res.data;
    },
    refetchInterval: isVisible ? 15_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 10_000,
  });
}

/**
 * Polls a list or officer queue every 25s (pauses while tab is hidden).
 */
export function useLiveQueue<TData>(
  queryKey: QueryKey,
  queryFn: () => Promise<TData>,
  options?: Omit<UseQueryOptions<TData>, 'queryKey' | 'queryFn' | 'refetchInterval'> & {
    intervalMs?: number;
  }
): UseQueryResult<TData> {
  const isVisible = useDocumentVisible();
  const intervalMs = options?.intervalMs ?? 25_000;

  return useQuery({
    queryKey,
    queryFn,
    ...options,
    refetchInterval: isVisible ? intervalMs : false,
    refetchIntervalInBackground: false,
  });
}
