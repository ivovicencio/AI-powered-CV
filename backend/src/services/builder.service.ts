import { AdaptedCv } from '../interfaces/cv.interface';
import {
    BuilderAnswers,
    BuilderEducation,
    BuilderExperience,
    BuilderPolishResult,
    BuilderResult
} from '../interfaces/builder.interface';
import { AiServiceError } from './ai-service.error';
import { aiService } from './ai.service';

const unique = (values: string[]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];

    for (const value of values) {
        const clean = value.trim();
        const key = clean.toLocaleLowerCase('es');
        if (clean && !seen.has(key)) {
            seen.add(key);
            result.push(clean);
        }
    }
    return result;
};

const formatMonth = (value: string): string => {
    const [year, month] = value.split('-');
    return `${month}/${year}`;
};

const formatPeriod = (experience: BuilderExperience): string => {
    const start = formatMonth(experience.startMonth);
    if (experience.current || !experience.endMonth) return `${start} - Actualidad`;
    return `${start} - ${formatMonth(experience.endMonth)}`;
};

const formatEducationPeriod = (education: BuilderEducation): string => {
    if (!education.endYear) {
        return education.status === 'in-progress'
            ? `${education.startYear} - Actualidad`
            : education.startYear;
    }
    return `${education.startYear} - ${education.endYear}`;
};

const educationStatus = (education: BuilderEducation): string => {
    if (education.status === 'in-progress') return 'En curso';
    if (education.status === 'incomplete') return 'Incompleto';
    return 'Finalizado';
};

const projectType = (experience: BuilderExperience): 'Académico' | 'Personal' | 'Freelance' => {
    if (experience.kind === 'academic') return 'Académico';
    return 'Personal';
};

const sortExperiences = (experiences: BuilderExperience[]): BuilderExperience[] =>
    [...experiences].sort((a, b) => b.startMonth.localeCompare(a.startMonth));

const sortEducation = (education: BuilderEducation[]): BuilderEducation[] =>
    [...education].sort((a, b) => (b.endYear || '9999').localeCompare(a.endYear || '9999'));

const buildSummary = (
    answers: BuilderAnswers,
    employment: BuilderExperience[],
    projects: BuilderExperience[],
    skills: string[]
): string => {
    const role = answers.targetRole;
    const skillPhrase = skills.slice(0, 5).join(', ');
    const highlight = answers.highlight.trim();

    let summary: string;
    if (employment.length > 0) {
        const roles = unique(employment.map((item) => item.role)).slice(0, 3).join(', ');
        summary = `${role} con experiencia en ${roles}.`;
    } else if (projects.length > 0) {
        const names = unique(projects.map((item) => item.role)).slice(0, 3).join(', ');
        summary = `${role} con experiencia práctica en ${names}.`;
    } else {
        summary = `${role} con interés en desarrollar su carrera profesional.`;
    }

    if (skillPhrase) summary += ` Habilidades destacadas: ${skillPhrase}.`;
    if (highlight) summary += ` ${highlight}`;

    return summary.slice(0, 1200);
};

/**
 * Arma un CV completo usando solo los datos declarados por la persona.
 * No interviene IA: es la base determinística y también el fallback.
 */
export const assembleCv = (answers: BuilderAnswers): AdaptedCv => {
    const employment = sortExperiences(
        answers.experiences.filter((item) => item.kind === 'formal' || item.kind === 'informal')
    );
    const projects = sortExperiences(
        answers.experiences.filter((item) => item.kind !== 'formal' && item.kind !== 'informal')
    );
    const tools = unique(answers.experiences.flatMap((item) => item.tools));
    const skills = unique([...answers.skills, ...tools]);

    const workExperience = employment.map((item) => ({
        role: item.role,
        company: item.organization,
        period: formatPeriod(item),
        location: item.location,
        achievements: item.achievements.length > 0 ? item.achievements : item.tasks
    }));

    const academicAndPersonalProjects = projects.map((item) => ({
        name: item.role,
        type: projectType(item),
        toolsAndMethods: item.tools,
        description: item.tasks.join('. '),
        highlights: item.achievements
    }));

    const education = sortEducation(answers.education).map((item) => ({
        degree: item.degree,
        institution: item.institution,
        period: formatEducationPeriod(item),
        status: educationStatus(item)
    }));

    const languages = answers.languages.map((item) => `${item.name} (${item.level})`);

    return {
        personalInfo: {
            fullName: answers.personalInfo.fullName,
            targetRoleTitle: answers.targetRole,
            email: answers.personalInfo.email,
            phone: answers.personalInfo.phone,
            location: answers.personalInfo.location,
            linkedin: answers.personalInfo.linkedin,
            github: '',
            portfolio: answers.personalInfo.portfolio
        },
        professionalSummary: buildSummary(answers, employment, projects, skills),
        keySkills: skills.length > 0 ? [{ category: 'Competencias', skills }] : [],
        workExperience,
        academicAndPersonalProjects,
        education,
        certificationsAndCourses: answers.courses,
        languages
    };
};

const cleanBullets = (bullets: string[], fallback: string[]): string[] => {
    const clean = bullets
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 400))
        .filter(Boolean)
        .slice(0, 6);

    return clean.length > 0 ? clean : fallback;
};

const applyPolish = (base: AdaptedCv, polish: BuilderPolishResult): AdaptedCv => {
    const cv: AdaptedCv = {
        ...base,
        personalInfo: { ...base.personalInfo },
        keySkills: base.keySkills.map((group) => ({ ...group, skills: [...group.skills] })),
        workExperience: base.workExperience.map((item) => ({
            ...item,
            achievements: [...item.achievements]
        })),
        academicAndPersonalProjects: base.academicAndPersonalProjects.map((item) => ({
            ...item,
            toolsAndMethods: [...item.toolsAndMethods],
            highlights: [...item.highlights]
        })),
        education: base.education.map((item) => ({ ...item })),
        certificationsAndCourses: [...(base.certificationsAndCourses || [])],
        languages: [...(base.languages || [])]
    };

    const summary = polish.professionalSummary.trim().slice(0, 1200);
    if (summary) cv.professionalSummary = summary;

    for (const item of polish.workAchievements) {
        if (!Number.isInteger(item.index) || item.index < 0 || item.index >= cv.workExperience.length) continue;
        cv.workExperience[item.index].achievements = cleanBullets(
            item.bullets,
            cv.workExperience[item.index].achievements
        );
    }

    for (const item of polish.projectHighlights) {
        if (!Number.isInteger(item.index) || item.index < 0 || item.index >= cv.academicAndPersonalProjects.length) continue;
        cv.academicAndPersonalProjects[item.index].highlights = cleanBullets(
            item.bullets,
            cv.academicAndPersonalProjects[item.index].highlights
        );
    }

    return cv;
};

export const builderService = {
    buildCv: async (answers: BuilderAnswers): Promise<BuilderResult> => {
        const base = assembleCv(answers);

        try {
            const polish = await aiService.polishBuilderCv(base, answers);
            return { cv: applyPolish(base, polish), usedAi: true };
        } catch (error: unknown) {
            // El pulido es opcional: si falla, la persona igual recibe un CV válido.
            console.error(
                'No se pudo pulir el CV con IA; se devuelve la versión determinística.',
                error instanceof AiServiceError ? { statusCode: error.statusCode } : {}
            );
            return { cv: base, usedAi: false };
        }
    }
};
