export type Role = "STUDENT" | "EMPLOYER" | "ADMIN";

export type Proficiency = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type LocationPreference = "ONSITE" | "REMOTE" | "HYBRID" | "ANY";

export interface AuthUser {
  userId: string;
  email: string;
  role: Role;
  isVerified: boolean;
}

export interface AuthSession {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

export interface StudentSkill {
  skillId: number;
  name: string;
  proficiency: Proficiency;
}

export interface StudentProfile {
  studentId: string;
  fullName: string;
  missionStatement: string;
  sectors: { sectorId: number; name: string }[];
  skills: StudentSkill[];
  locationPreference: LocationPreference;
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  profileCompleteness: number;
}

export interface ImpactSector {
  sectorId: number;
  name: string;
}

export interface Skill {
  skillId: number;
  name: string;
}

export interface ApiError {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
}

// ---- Opportunities, matching, applications, notifications, admin ----
export type OppType = "INTERNSHIP" | "FULL_TIME" | "PART_TIME";
export type OppLocation = "ONSITE" | "REMOTE" | "HYBRID";
export type OppStatus = "ACTIVE" | "CLOSED" | "UNDER_REVIEW";
export type AppStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED";

export interface Opportunity {
  opportunityId: string;
  employerId: string;
  companyName: string;
  title: string;
  description: string;
  missionTags: string;
  type: OppType;
  location: OppLocation;
  compensation: string;
  deadline: string | null;
  status: OppStatus;
  sectors: { sectorId: number; name: string }[];
  skills: { skillId: number; name: string }[];
  applicantCount?: number;
}

export interface Match {
  opportunity: Opportunity;
  matchScore: number;
  applied: boolean;
}

export interface StudentApplication {
  applicationId: string;
  status: AppStatus;
  coverNote: string;
  submittedAt: string;
  opportunityId: string;
  opportunityTitle: string;
  type: OppType;
  location: OppLocation;
  companyName: string;
}

export interface EmployerApplication {
  applicationId: string;
  status: AppStatus;
  coverNote: string;
  notes: string;
  submittedAt: string;
  studentId: string;
  fullName: string;
  profileCompleteness: number;
}

export interface RankedStudent {
  studentId: string;
  fullName: string;
  profileCompleteness: number;
  matchScore: number;
}

export interface AppNotification {
  notificationId: string;
  type: "NEW_MATCH" | "APP_STATUS" | "NEW_APPLICATION";
  message: string;
  isRead: boolean;
  timestamp: string;
}

export interface AdminAnalytics {
  students: number;
  employers: number;
  pendingEmployers: number;
  activeOpportunities: number;
  totalApplications: number;
  placements: number;
  matchRate: number;
  placementRate: number;
}

export interface PendingEmployer {
  employerId: string;
  companyName: string;
  sector: string;
  description: string;
  email: string;
  createdAt: string;
}

export interface PendingStaff {
  userId: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface AdminListing {
  opportunityId: string;
  title: string;
  status: OppStatus;
  type: OppType;
  location: OppLocation;
  createdAt: string;
  companyName: string;
}
