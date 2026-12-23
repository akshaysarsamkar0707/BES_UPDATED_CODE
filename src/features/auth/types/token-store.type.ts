export interface TokenState { accessToken: string | null; refreshToken: string | null; setTokens: (accessToken: string, refreshToken: string | null) => void; clearTokens: () => void }
