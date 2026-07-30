import { api } from "./client";
import type { ImpactSector, Proficiency, Skill, StudentProfile } from "./types";

export interface UpdateStudentProfilePayload {
  fullName: string;
  missionStatement: string;
  sectorIds: number[];
  skills: { skillId: number; proficiency: Proficiency }[];
  locationPreference: StudentProfile["locationPreference"];
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
}

export const studentsApi = {
  getMe: () => api.get<StudentProfile>("/students/me"),
  updateMe: (payload: UpdateStudentProfilePayload) =>
    api.put<StudentProfile>("/students/me", payload),
};

export const taxonomyApi = {
  getSectors: () => api.get<ImpactSector[]>("/sectors"),
  getSkills: () => api.get<Skill[]>("/skills"),
};
