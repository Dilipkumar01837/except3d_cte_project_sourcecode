import { getAccessToken, setAccessToken, clearSession } from './session';
import axios, { type InternalAxiosRequestConfig } from 'axios';

export const apiClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// Auto-refresh on 401
let refreshing: Promise<string> | undefined;

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// Auth endpoints own their own error handling. Refreshing on a 401 from login
// or register would replace the actionable error ("Invalid email or password")
// with a redirect, and refreshing the refresh endpoint itself would loop.
const isAuthEndpoint = (url?: string): boolean =>
  ['/auth/login', '/auth/register', '/auth/refresh'].some((path) => url?.includes(path) ?? false);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(new Error(String(error)));

    const originalRequest = error.config as RetryConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;
      const previous = getAccessToken();
      if (originalRequest.headers.Authorization !== (previous ? 'Bearer ' + previous : undefined)) {
        throw error;
      }
      // Only the refresh itself can invalidate a session. A failed replay is a normal API error.
      refreshing ??= axios
        .post<{ data: { accessToken: string } }>(
          '/api/v1/auth/refresh',
          {},
          {
            withCredentials: true,
            timeout: 30_000,
          },
        )
        .then(({ data }) => {
          if (getAccessToken() !== previous) throw new Error('Session changed');
          const token = data.data.accessToken;
          if (!token) throw new Error('Missing access token');
          setAccessToken(token);
          return token;
        })
        .catch((reason: unknown) => {
          if (
            axios.isAxiosError(reason) &&
            reason.response?.status === 401 &&
            getAccessToken() === previous
          ) {
            clearSession();
          }
          throw reason instanceof Error ? reason : new Error('Refresh failed');
        })
        .finally(() => {
          refreshing = undefined;
        });
      const token = await refreshing;
      if (getAccessToken() !== token) throw new Error('Session changed');
      originalRequest.headers.Authorization = 'Bearer ' + token;
      return apiClient(originalRequest);
    }

    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  },
);
