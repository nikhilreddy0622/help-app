import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError, type ApiClient } from '@help/api-client';
import { ApiProvider } from './lib/api';
import { SiteProvider } from './state/SiteContext';
import { AuthProvider } from './state/AuthContext';
import { LocationProvider } from './state/LocationContext';
import { CompareProvider } from './state/CompareContext';

export const makeQueryClient = (server = false) =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // 'always': offline requests fail into the error state instead of pausing silently (blank page).
        networkMode: 'always',
        // Server: one quick attempt. Browser: retry network/5xx twice with backoff, never 4xx.
        retry: server ? false : (count, e) => (e instanceof ApiError && e.status >= 400 && e.status < 500 ? false : count < 2),
      },
    },
  });

/** Providers shared by the browser entry and the SSR entry. */
export function AppProviders({ qc, api, origin, children }: { qc: QueryClient; api: ApiClient; origin: string; children: ReactNode }) {
  return (
    <QueryClientProvider client={qc}>
      <ApiProvider value={api}>
        <SiteProvider value={{ origin }}>
          <AuthProvider>
            <LocationProvider><CompareProvider>{children}</CompareProvider></LocationProvider>
          </AuthProvider>
        </SiteProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}
