import axios, { type InternalAxiosRequestConfig } from 'axios';

const STORAGE_KEY = 'admin_access_token';

export const apiClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Auth-Portal': 'admin' },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEY);
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

let refreshing: Promise<string> | undefined;

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(new Error(String(error)));

    const originalRequest = error.config as RetryConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      originalRequest.url !== '/auth/login' &&
      originalRequest.url !== '/auth/refresh'
    ) {
      originalRequest._retry = true;
      const previous = localStorage.getItem(STORAGE_KEY);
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
            headers: { 'X-Auth-Portal': 'admin' },
            timeout: 30_000,
          },
        )
        .then(({ data }) => {
          if (localStorage.getItem(STORAGE_KEY) !== previous) throw new Error('Session changed');
          const token = data.data.accessToken;
          if (!token) throw new Error('Missing access token');
          localStorage.setItem(STORAGE_KEY, token);
          return token;
        })
        .catch((reason: unknown) => {
          if (
            axios.isAxiosError(reason) &&
            reason.response?.status === 401 &&
            localStorage.getItem(STORAGE_KEY) === previous
          ) {
            localStorage.removeItem(STORAGE_KEY);
            window.location.href = `${import.meta.env.BASE_URL}login`;
          }
          throw reason instanceof Error ? reason : new Error('Refresh failed');
        })
        .finally(() => {
          refreshing = undefined;
        });
      const token = await refreshing;
      if (localStorage.getItem(STORAGE_KEY) !== token) throw new Error('Session changed');
      originalRequest.headers.Authorization = 'Bearer ' + token;
      return apiClient(originalRequest);
    }

    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  },
);

export const STORAGE_KEY_TOKEN = STORAGE_KEY;
