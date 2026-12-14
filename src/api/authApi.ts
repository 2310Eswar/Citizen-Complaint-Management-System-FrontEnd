import { api } from './client';
import type { AuthResponse, GenericMessageResponse, OtpPurpose, UserProfile } from '@/types';

export interface RegisterPayload {
  fullName: string;
  email?: string;
  mobile?: string;
  password: string;
  preferredLanguage?: 'en' | 'ta';
}

export interface VerifyOtpPayload {
  identifier: string;
  otp: string;
  purpose: OtpPurpose;
}

export interface ResendOtpPayload {
  identifier: string;
  purpose: OtpPurpose;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface GoogleLoginPayload {
  idToken: string;
  preferredLanguage?: 'en' | 'ta';
}

export interface ResetPasswordPayload {
  identifier: string;
  otp: string;
  newPassword: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  preferredLanguage?: 'en' | 'ta';
  notificationPreferences?: {
    emailUpdates?: boolean;
    slaAlerts?: boolean;
  };
}

export interface RequestContactChangePayload {
  channel: 'EMAIL' | 'MOBILE';
  newContact: string;
}

export interface VerifyContactChangePayload {
  channel: 'EMAIL' | 'MOBILE';
  newContact: string;
  otp: string;
}

export interface UserSessionItem {
  familyId: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

export const authApi = {
  register: async (payload: RegisterPayload): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/register', payload);
    return data;
  },

  verifyOtp: async (payload: VerifyOtpPayload): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/verify-otp', payload);
    return data;
  },

  resendOtp: async (payload: ResendOtpPayload): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/resend-otp', payload);
    return data;
  },

  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  googleLogin: async (payload: GoogleLoginPayload): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/google', payload);
    return data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },

  forgotPassword: async (identifier: string): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/forgot-password', { identifier });
    return data;
  },

  resetPassword: async (payload: ResetPasswordPayload): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/reset-password', payload);
    return data;
  },

  changePassword: async (payload: ChangePasswordPayload): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>('/auth/change-password', payload);
    return data;
  },

  getMe: async (): Promise<UserProfile> => {
    const { data } = await api.get<UserProfile>('/users/me/profile');
    return data;
  },

  updateProfile: async (payload: UpdateProfilePayload): Promise<UserProfile> => {
    const { data } = await api.patch<UserProfile>('/users/me/profile', payload);
    return data;
  },

  requestContactChange: async (
    payload: RequestContactChangePayload
  ): Promise<GenericMessageResponse> => {
    const { data } = await api.post<GenericMessageResponse>(
      '/users/me/contact-change/request',
      payload
    );
    return data;
  },

  verifyContactChange: async (payload: VerifyContactChangePayload): Promise<UserProfile> => {
    const { data } = await api.post<UserProfile>('/users/me/contact-change/verify', payload);
    return data;
  },

  listSessions: async (): Promise<UserSessionItem[]> => {
    const { data } = await api.get<UserSessionItem[]>('/users/me/sessions');
    return data;
  },

  revokeOtherSessions: async (): Promise<{ message: string; revokedCount: number }> => {
    const { data } = await api.post<{ message: string; revokedCount: number }>(
      '/users/me/sessions/revoke-others'
    );
    return data;
  },
};
