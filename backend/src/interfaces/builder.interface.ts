import { AdaptedCv } from './cv.interface';

export type BuilderGoal = 'first-job' | 'career-change' | 'target-company' | 'update';

export type BuilderExperienceLevel = 'none' | 'informal' | 'junior' | 'experienced';

export type BuilderExperienceKind =
    | 'formal'
    | 'informal'
    | 'academic'
    | 'personal'
    | 'volunteer';

export interface BuilderExperience {
    kind: BuilderExperienceKind;
    role: string;
    organization: string;
    location: string;
    startMonth: string; // YYYY-MM
    endMonth: string;   // YYYY-MM, vacío si current
    current: boolean;
    tasks: string[];
    achievements: string[];
    tools: string[];
}

export interface BuilderEducation {
    level: string;
    degree: string;
    institution: string;
    startYear: string;
    endYear: string;
    status: 'in-progress' | 'completed' | 'incomplete';
}

export interface BuilderLanguage {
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
    experiences: BuilderExperience[];
    education: BuilderEducation[];
    courses: string[];
    skills: string[];
    languages: BuilderLanguage[];
    highlight: string;
}

export interface BuilderPolishResult {
    professionalSummary: string;
    workAchievements: { index: number; bullets: string[] }[];
    projectHighlights: { index: number; bullets: string[] }[];
}

export interface BuilderResult {
    cv: AdaptedCv;
    usedAi: boolean;
}
