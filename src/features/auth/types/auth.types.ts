export interface User {
  userId: number;
  personName: string;
  email: string;
  companyName?: string;
  roles?: { roleId: number; roleName: string }[];
}
export interface LoginRequest {
  email: string;
  password: string;
}
export interface RegisterRequest extends LoginRequest {
  personName: string;
  companyName: string;
  mobileNumber: number;
  roleId: number;
}
export interface LoginResponse {
  status: boolean;
  message?: string;
  data?: { token: string; refreshToken?: string; roles?: string[] };
}
export interface AuthActionResponse {
  status: boolean;
  message?: string;
}
export interface UserInfoResponse {
  SUCCESS: boolean;
  DATA?: User;
  MESSAGE?: string;
  message?: string;
}
export interface RefreshData {
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  roles?: string[];
}
export interface RefreshResponse extends RefreshData {
  status?: boolean;
  SUCCESS?: boolean;
  message?: string;
  MESSAGE?: string;
  data?: RefreshData;
  DATA?: RefreshData;
}
