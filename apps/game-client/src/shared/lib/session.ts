import { useAuthStore } from '@/features/auth/store/auth.store';

export const getAccessToken = () => useAuthStore.getState().accessToken;
export const setAccessToken = (accessToken: string) => {
  useAuthStore.setState({ accessToken });
};
export const clearSession = () => {
  useAuthStore.getState().clearSession();
};
