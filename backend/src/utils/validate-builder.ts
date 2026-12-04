import {
    BuilderAnswers,
    BuilderEducation,
    BuilderExperience,
    BuilderExperienceKind,
    BuilderExperienceLevel,
    BuilderGoal,
    BuilderLanguage
} from '../interfaces/builder.interface';

const GOALS: BuilderGoal[] = ['first-job', 'career-change', 'target-company', 'update'];
const LEVELS: BuilderExperienceLevel[] = ['none', 'informal', 'junior', 'experienced'];
const KINDS: BuilderExperienceKind[] = ['formal', 'informal', 'academic', 'personal', 'volunteer'];
const STATUSES: BuilderEducation['status'][] = ['in-progress', 'completed', 'incomplete'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, maxLength: number): string =>
    typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

const textArray = (value: unknown, maxItems: number, maxLength: number): string[] => {
    if (!Array.isArray(value)) return [];

    const result: string[] = [];
    for (const item of value) {
        const clean = text(item, maxLength);
        if (clean && !result.includes(clean)) result.push(clean);
        if (result.length >= maxItems) break;
    }
    return result;
};

const isMonth = (value: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const isYear = (value: string): boolean => /^(19|20)\d{2}$/.test(value);

const parseExperience = (value: unknown): BuilderExperience | null => {
    if (!isRecord(value)) return null;

    const kind = KINDS.includes(value.kind as BuilderExperienceKind)
        ? (value.kind as BuilderExperienceKind)
        : 'formal';

    const role = text(value.role, 120);
    const organization = text(value.organization, 120);
    const startMonth = text(value.startMonth, 7);
    const current = value.current === true;

    if (role.length < 2 || organization.length < 2 || !isMonth(startMonth)) return null;

    const rawEndMonth = text(value.endMonth, 7);
    const endMonth = current || !isMonth(rawEndMonth) ? '' : rawEndMonth;

    return {
        kind,
        role,
        organization,
        location: text(value.location, 120),
        startMonth,
        endMonth,
        current: current || !endMonth,
        tasks: textArray(value.tasks, 12, 400),
        achievements: textArray(value.achievements, 12, 400),
        tools: textArray(value.tools, 15, 80)
    };
};

const parseEducation = (value: unknown): BuilderEducation | null => {
    if (!isRecord(value)) return null;

    const degree = text(value.degree, 160);
    const institution = text(value.institution, 160);
    const startYear = text(value.startYear, 4);

    if (degree.length < 2 || institution.length < 2 || !isYear(startYear)) return null;

    const rawEndYear = text(value.endYear, 4);
    const endYear = isYear(rawEndYear) ? rawEndYear : '';

    return {
        level: text(value.level, 60),
        degree,
        institution,
        startYear,
        endYear,
        status: STATUSES.includes(value.status as BuilderEducation['status'])
            ? (value.status as BuilderEducation['status'])
            : 'completed'
    };
};

const parseLanguage = (value: unknown): BuilderLanguage | null => {
    if (!isRecord(value)) return null;

    const name = text(value.name, 60);
    if (name.length < 2) return null;

    return {
        name,
        level: text(value.level, 40) || 'Intermedio'
    };
};

/**
 * Convierte el payload del constructor en un contrato seguro.
 * Devuelve null si faltan los datos mínimos para generar un CV.
 * Los textos y arrays se recortan antes de llegar al prompt o al generador.
 */
export const parseBuilderAnswers = (value: unknown): BuilderAnswers | null => {
    if (!isRecord(value)) return null;

    if (!GOALS.includes(value.goal as BuilderGoal)) return null;
    if (!LEVELS.includes(value.experienceLevel as BuilderExperienceLevel)) return null;

    const personalInfo = isRecord(value.personalInfo) ? value.personalInfo : {};
    const fullName = text(personalInfo.fullName, 120);
    const targetRole = text(value.targetRole, 120);
    const email = text(personalInfo.email, 160);
    const phone = text(personalInfo.phone, 40);
    const location = text(personalInfo.location, 120);

    if (fullName.length < 3) return null;
    if (targetRole.length < 2) return null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    if (phone.replace(/\D/g, '').length < 6) return null;

    const experiences = Array.isArray(value.experiences)
        ? value.experiences.map(parseExperience).filter((item): item is BuilderExperience => item !== null)
        : [];

    const education = Array.isArray(value.education)
        ? value.education.map(parseEducation).filter((item): item is BuilderEducation => item !== null)
        : [];

    const languages = Array.isArray(value.languages)
        ? value.languages.map(parseLanguage).filter((item): item is BuilderLanguage => item !== null)
        : [];

    return {
        goal: value.goal as BuilderGoal,
        experienceLevel: value.experienceLevel as BuilderExperienceLevel,
        targetRole,
        jobDescription: text(value.jobDescription, 8000),
        personalInfo: {
            fullName,
            email,
            phone,
            location,
            linkedin: text(personalInfo.linkedin, 300),
            portfolio: text(personalInfo.portfolio, 300)
        },
        experiences: experiences.slice(0, 8),
        education: education.slice(0, 5),
        courses: textArray(value.courses, 15, 200),
        skills: textArray(value.skills, 30, 80),
        languages: languages.slice(0, 8),
        highlight: text(value.highlight, 1000)
    };
};
