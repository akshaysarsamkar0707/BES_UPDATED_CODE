import { http } from "@/services/api/http.service";
import { API_ENDPOINTS } from "@/services/api/apiEndpoints";
import type { RequestOptions } from "@/types/api.types";
import type { AuthActionResponse, LoginRequest, LoginResponse, RefreshResponse, RegisterRequest, User, UserInfoResponse,} from "../types/auth.types";

const PUBLIC_REQUEST = { skipSessionExpiry: true, skipAuth: true };

async function postAuthAction( path: string, body: object, fallback: string, skipGlobalLoader = false,): Promise<void> {
  const response = await http.post<AuthActionResponse>(path, body, { ...PUBLIC_REQUEST, skipGlobalLoader,});
  if (!response?.status) {
    throw new Error(response?.message || fallback);
  }
}

async function login(input: LoginRequest): Promise<NonNullable<LoginResponse["data"]>> {
  const response = await http.post<LoginResponse>( API_ENDPOINTS.auth.login, input, PUBLIC_REQUEST,);
  if (!response?.status || !response.data?.token) { throw new Error(response?.message || "Access token not received from server.");}
  return response.data;
}

async function userInfo(signal?: AbortSignal, options?: Pick<RequestOptions, "skipGlobalLoader">): Promise<User> {
  const response = await http.get<UserInfoResponse>(API_ENDPOINTS.auth.userInfo, { signal, skipSessionExpiry: true, ...options });

  if (!response?.SUCCESS || !response.DATA) {
    throw new Error(response?.message || response?.MESSAGE || "Unable to fetch user information.");
  }
  return response.DATA;
}

async function refresh(refreshToken: string, options?: Pick<RequestOptions, "signal" | "skipGlobalLoader">): Promise<RefreshResponse> {
  const response = await http.post<RefreshResponse>(API_ENDPOINTS.auth.refreshToken, { refreshToken }, { ...PUBLIC_REQUEST, ...options });
  if (!response || response.status === false || response.SUCCESS === false) {
    throw new Error(response?.message || response?.MESSAGE || "Unable to refresh your session.");
  }

  return response;
}

async function register(input: RegisterRequest): Promise<void> {
  await postAuthAction( API_ENDPOINTS.auth.register, input, "Unable to create your account.",);
}

async function forgot(email: string): Promise<void> {
  await postAuthAction( API_ENDPOINTS.auth.forgotPassword, { email }, "Unable to send a verification code.", true,);
}

async function verifyOtp(email: string, otp: string): Promise<void> {
  await postAuthAction( API_ENDPOINTS.auth.verifyOtp, { email, otp }, "Unable to verify the code.", true,);
}

async function reset( email: string, otp: string, newPassword: string, confirmPassword: string,): Promise<void> {
  await postAuthAction(API_ENDPOINTS.auth.resetPassword,{ email, otp, newPassword, confirmPassword },"Unable to reset your password.",true,);
}

export const authService = { login, userInfo, refresh, register, forgot, verifyOtp, reset,
};
