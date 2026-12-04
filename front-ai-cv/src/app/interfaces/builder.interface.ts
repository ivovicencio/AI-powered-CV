import { AdaptedCv } from './cv.interface';

export type BuilderGoal = 'first-job' | 'career-change' | 'target-company' | 'update';

export type BuilderExperienceLevel = 'none' | 'informal' | 'junior' | 'experienced';

export type BuilderExperienceKind = 'formal' | 'informal' | 'academic' | 'personal' | 'volunteer';

export interface BuilderExperienceInput {
  kind: BuilderExperienceKind;
  role: string;
  organization: string;
  location: string;
  startMonth: string;
  endMonth: string;
  current: boolean;
  tasks: string[];
  achievements: string[];
  tools: string[];
}

export interface BuilderEducationInput {
  level: string;
  degree: string;
  institution: string;
  startYear: string;
  endYear: string;
  status: 'in-progress' | 'completed' | 'incomplete';
}

export interface BuilderLanguageInput {
  name: string;
  level: string;
}

export interface BuilderAnswers {
  goal: BuilderGoal;
  experienceLevel: BuilderExperienceLevel;
  targetRole: string;
  jobDescription: string;
  personalInfo: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    portfolio: string;
  };
  experiences: BuilderExperienceInput[];
  education: BuilderEducationInput[];
  courses: string[];
  skills: string[];
  languages: BuilderLanguageInput[];
  highlight: string;
}

export interface BuilderResult {
  cv: AdaptedCv;
  usedAi: boolean;
}

export type BuilderStage =
  | 'goal'
  | 'level'
  | 'basics'
  | 'experience-list'
  | 'experience-details'
  | 'experience-content'
  | 'education-list'
  | 'education-details'
  | 'courses'
  | 'skills'
  | 'languages'
  | 'highlight'
  | 'review';

export interface ExperienceDraft {
  kind: BuilderExperienceKind;
  role: string;
  organization: string;
  location: string;
  startMonth: string;
  endMonth: string;
  current: boolean;
  tasksText: string;
  achievementsText: string;
  toolsText: string;
}

export interface EducationDraft {
  level: string;
  degree: string;
  institution: string;
  startYear: string;
  endYear: string;
  status: 'in-progress' | 'completed' | 'incomplete';
}

export interface LanguageDraft {
  name: string;
  level: string;
}

export interface BuilderDraft {
  goal: BuilderGoal | '';
  experienceLevel: BuilderExperienceLevel | '';
  fullName: string;
  targetRole: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  portfolio: string;
  experiences: ExperienceDraft[];
  education: EducationDraft[];
  coursesText: string;
  skills: string[];
  languages: LanguageDraft[];
  highlight: string;
  jobDescription: string;
}
