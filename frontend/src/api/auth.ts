import { api } from "./client";
import type { AuthSession } from "./types";

export interface RegisterStudentPayload {
  email: string;
  password: string;
  fullName: string;
}

export interface RegisterEmployerPayload {
  companyName: string;
  email: string;
  password: string;
  sector: string;
  description: string;
}

export interface RegisterStaffPayload {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authApi = {
  registerStudent: (payload: RegisterStudentPayload) =>
    api.post<{ message: string; verifyUrl?: string }>("/auth/register/student", payload),

  registerEmployer: (payload: RegisterEmployerPayload) =>
    api.post<{ message: string; verifyUrl?: string }>("/auth/register/employer", payload),

  registerStaff: (payload: RegisterStaffPayload) =>
    api.post<{ message: string; verifyUrl?: string }>("/auth/register/staff", payload),

  verifyEmail: (token: string) =>
    api.get<{ message: string }>(`/auth/verify?token=${encodeURIComponent(token)}`),

  login: (payload: LoginPayload) => api.post<AuthSession>("/auth/login", payload),

  forgotPassword: (email: string) =>
    api.post<{ message: string; resetUrl?: string }>("/auth/password/forgot", { email }),

  resetPassword: (token: string, password: string) =>
    api.post<{ message: string }>("/auth/password/reset", { token, password }),
};
