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
