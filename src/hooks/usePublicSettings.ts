import { useQuery } from '@tanstack/react-query';
import { typedApi } from '@/api/typedApi';
import { syncServerClock } from './useServerClock';

export function usePublicSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => {
      const { data, serverDateHeader } = await typedApi.getWithMeta('/api/public/settings');
      syncServerClock(serverDateHeader);
      return data;
    },
    staleTime: 60_000,
    retry: 1,
  });
}
