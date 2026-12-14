// User Roles
export type UserRole = 'CITIZEN' | 'OFFICER' | 'ADMIN';

// Complaint Priorities
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

// Complaint Status Lifecycle
export type ComplaintStatus =
  | 'SUBMITTED'
  | 'WARD_ASSIGNED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_WARD_REVIEW'
  | 'AWAITING_REVIEW'
  | 'ESCALATED'
  | 'AWAITING_INFO'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'
  | 'REOPENED';

// Attachment Types
export type AttachmentType = 'BEFORE' | 'AFTER' | 'CITIZEN_REPLY';

// Authenticated User Profile (matches UserProfileDto)
export interface UserProfile {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string | null;
  role: UserRole;
  mustChangePassword: boolean;
  level?: number;
  officerId?: string;
  departmentId?: string;
  departmentName?: string;
  wardId?: string | null;
  wardNumber?: number | null;
  wardName?: string | null;
  designation?: string;
  preferredLanguage?: 'en' | 'ta' | string;
  notificationPreferences?: {
    emailUpdates?: boolean;
    slaAlerts?: boolean;
    [key: string]: boolean | undefined;
  };
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface GenericMessageResponse {
  message: string;
}

export type OtpPurpose = 'SIGNUP' | 'PASSWORD_RESET';

export interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
