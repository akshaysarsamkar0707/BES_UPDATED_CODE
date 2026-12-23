import type { User } from './auth.types';
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';
export interface AuthState { user: User | null; status: AuthStatus; setUser: (user: User) => void; clear: () => void }
