import { beforeEach, expect, it, vi } from 'vitest';
import axios, { AxiosError, AxiosHeaders } from 'axios';
import { apiClient } from './api-client';
import { useAuthStore } from '@/features/auth/store/auth.store';

beforeEach(() => {
  vi.restoreAllMocks();
  useAuthStore.setState({ accessToken: 'old', isAuthenticated: true, status: 'authed' });
});

it('refreshes once and retries using the token in the store', async () => {
  vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'new' } } });
  let calls = 0;
  apiClient.defaults.adapter = async (config) => {
    await Promise.resolve();
    calls++;
    if (calls === 1)
      throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: {},
      });
    expect(config.headers.Authorization).toBe('Bearer new');
    return { status: 200, statusText: 'OK', headers: new AxiosHeaders(), config, data: {} };
  };
  await apiClient.get('/auth/me');
  expect(useAuthStore.getState().accessToken).toBe('new');
  expect(calls).toBe(2);
});

it('clears a failed session without navigating', async () => {
  vi.spyOn(axios, 'post').mockRejectedValue(new Error('expired refresh'));
  apiClient.defaults.adapter = async (config) => {
    await Promise.resolve();
    throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, undefined, {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
      data: {},
    });
  };
  await expect(apiClient.get('/auth/me')).rejects.toThrow('expired refresh');
  expect(useAuthStore.getState()).toMatchObject({
    accessToken: null,
    user: null,
    status: 'anon',
    isAuthenticated: false,
  });
});
