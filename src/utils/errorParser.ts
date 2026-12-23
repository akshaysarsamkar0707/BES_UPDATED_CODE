import { ApiError } from '@/types/api.types';
export function errorMessage(error: unknown): string { if (error instanceof ApiError || error instanceof Error) return error.message; return 'Something went wrong. Please try again.'; }
