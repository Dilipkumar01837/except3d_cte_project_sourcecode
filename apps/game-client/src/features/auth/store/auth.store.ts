import { resetTelemetry } from '@/shared/lib/telemetry';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '@/shared/lib/auth-api';
import type { AuthState, UserProfile } from '@/shared/types/auth';

interface AuthActions {
  status: 'checking' | 'authed' | 'anon';
  clearSession: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    username: string;
    password: string;
    collegeName: string;
    branch: string;
    year: number;
    mobileNumber?: string;
    displayName?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  updateProfile: (data: {
    collegeName?: string;
    stream?: string;
    mobileNumber?: string;
    displayName?: string;
    bio?: string;
    avatarUrl?: string | null;
  }) => Promise<void>;
  clearError: () => void;
  setUser: (user: UserProfile) => void;
}

type AuthStore = AuthState & AuthActions;
let loadingUser: Promise<void> | undefined;

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err !== 'object' || err === null) return fallback;
  const r = (err as Record<string, unknown>)['response'];
  if (typeof r !== 'object' || r === null) return fallback;
  const d = (r as Record<string, unknown>)['data'];
  if (typeof d !== 'object' || d === null) return fallback;
  const e = (d as Record<string, unknown>)['error'];
  if (typeof e !== 'object' || e === null) return fallback;
  const error = e as Record<string, unknown>;
  const details = error['details'];
  if (Array.isArray(details) && details.length > 0) {
    const firstDetail: unknown = details[0];
    if (typeof firstDetail === 'object' && firstDetail !== null) {
      const detailMessage = (firstDetail as Record<string, unknown>)['message'];
      if (typeof detailMessage === 'string') return detailMessage;
    }
  }
  const msg = error['message'];
  return typeof msg === 'string' ? msg : fallback;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      status: 'anon',
      clearSession: () => {
        resetTelemetry();
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          status: 'anon',
          isLoading: false,
        });
      },
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      setUser: (user) => set({ user }),

      clearError: () => set({ error: null }),

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { accessToken, user } = await authApi.login({ email, password });
          set({ user, accessToken, isAuthenticated: true, status: 'authed', isLoading: false });
        } catch (err: unknown) {
          set({ error: extractErrorMessage(err, 'Login failed'), isLoading: false });
          throw err;
        }
      },

      register: async (data) => {
        set({ isLoading: true, error: null });
        try {
          const { accessToken, user } = await authApi.register(data);
          set({ user, accessToken, isAuthenticated: true, status: 'authed', isLoading: false });
        } catch (err: unknown) {
          set({ error: extractErrorMessage(err, 'Registration failed'), isLoading: false });
          throw err;
        }
      },

      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          get().clearSession();
        }
      },

      loadUser: () => {
        if (loadingUser) return loadingUser;
        loadingUser = (async () => {
          const { accessToken, user } = get();
          if (!accessToken) return;
          // Only block the UI on the initial session hydrate — background refreshes
          // must not flip isLoading or ProtectedRoute will unmount its children.
          const isInitialLoad = !user;
          if (isInitialLoad) set({ isLoading: true });
          try {
            const fetchedUser = await authApi.getMe();
            if (!get().accessToken) return;
            set({ user: fetchedUser, isAuthenticated: true, status: 'authed', isLoading: false });
          } catch {
            get().clearSession();
          }
        })().finally(() => {
          loadingUser = undefined;
        });
        return loadingUser;
      },

      updateProfile: async (data) => {
        set({ isLoading: true, error: null });
        try {
          await authApi.updateProfile(data);
          const user = await authApi.getMe();
          set({ user, isLoading: false });
        } catch (err: unknown) {
          set({ error: extractErrorMessage(err, 'Update failed'), isLoading: false });
          throw err;
        }
      },
    }),
    {
      name: 'auth-store',
      merge: (persisted, current) => {
        const saved = persisted as Partial<AuthState> | undefined;
        const accessToken = typeof saved?.accessToken === 'string' ? saved.accessToken : null;
        return {
          ...current,
          accessToken,
          user: null,
          isAuthenticated: false,
          status: accessToken ? 'checking' : 'anon',
        };
      },
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);
