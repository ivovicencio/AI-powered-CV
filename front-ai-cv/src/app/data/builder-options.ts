import {
  BuilderDraft,
  BuilderExperienceKind,
  BuilderExperienceLevel,
  BuilderGoal,
  EducationDraft,
  ExperienceDraft,
} from '../interfaces/builder.interface';

export const GOAL_OPTIONS: {
  value: BuilderGoal;
  label: string;
  hint: string;
  icon: string;
}[] = [
  {
    value: 'first-job',
    label: 'Conseguir mi primer empleo',
    hint: 'Sin experiencia formal o con pocas prácticas',
    icon: 'bi-rocket-takeoff',
  },
  {
    value: 'career-change',
    label: 'Cambiar de trabajo',
    hint: 'Quiero dar el próximo paso profesional',
    icon: 'bi-arrow-left-right',
  },
  {
    value: 'target-company',
    label: 'Postularme a una empresa puntual',
    hint: 'Tengo una búsqueda o una oferta en mente',
    icon: 'bi-building',
  },
  {
    value: 'update',
    label: 'Actualizar mi CV',
    hint: 'Quiero tenerlo al día para futuras búsquedas',
    icon: 'bi-arrow-repeat',
  },
];

export const LEVEL_OPTIONS: {
  value: BuilderExperienceLevel;
  label: string;
  hint: string;
}[] = [
  {
    value: 'none',
    label: 'Todavía ninguna',
    hint: 'Primer empleo, prácticas o proyectos',
  },
  {
    value: 'informal',
    label: 'Trabajos informales o changas',
    hint: 'Experiencia real aunque no esté registrada',
  },
  {
    value: 'junior',
    label: 'Entre 1 y 3 años',
    hint: 'Ya trabajé en relación de dependencia',
  },
  {
    value: 'experienced',
    label: 'Más de 3 años',
    hint: 'Quiero destacar trayectoria y resultados',
  },
];

export const EXPERIENCE_KIND_OPTIONS: {
  value: BuilderExperienceKind;
  label: string;
  hint: string;
  icon: string;
}[] = [
  {
    value: 'formal',
    label: 'Trabajo formal',
    hint: 'Relación de dependencia, contrato o pasantía',
    icon: 'bi-briefcase',
  },
  {
    value: 'informal',
    label: 'Changa o trabajo informal',
    hint: 'Sin registro formal, pero con tareas reales',
    icon: 'bi-tools',
  },
  {
    value: 'academic',
    label: 'Proyecto de estudio',
    hint: 'Trabajo final, investigación o práctica académica',
    icon: 'bi-mortarboard',
  },
  {
    value: 'personal',
    label: 'Proyecto personal',
    hint: 'Emprendimiento, hobby o iniciativa propia',
    icon: 'bi-lightbulb',
  },
  {
    value: 'volunteer',
    label: 'Voluntariado',
    hint: 'Organización social, comunitaria o deportiva',
    icon: 'bi-heart',
  },
];

export const EDUCATION_LEVELS = ['Secundario', 'Terciario', 'Universitario', 'Posgrado', 'Curso'];

export const EDUCATION_STATUS_OPTIONS: {
  value: EducationDraft['status'];
  label: string;
}[] = [
  { value: 'in-progress', label: 'En curso' },
  { value: 'completed', label: 'Finalizado' },
  { value: 'incomplete', label: 'Incompleto' },
];

export const LANGUAGE_LEVELS = ['Básico', 'Intermedio', 'Avanzado', 'Nativo'];

export const SKILL_SUGGESTIONS = [
  'Comunicación',
  'Trabajo en equipo',
  'Atención al cliente',
  'Organización',
  'Resolución de problemas',
  'Excel',
  'Word',
  'PowerPoint',
  'Google Workspace',
  'Ventas',
  'Gestión de proyectos',
  'Redacción',
  'Redes sociales',
  'Canva',
  'SQL',
  'Python',
  'Análisis de datos',
  'Inglés',
];

export const emptyExperience = (kind: BuilderExperienceKind = 'formal'): ExperienceDraft => ({
  kind,
  role: '',
  organization: '',
  location: '',
  startMonth: '',
  endMonth: '',
  current: false,
  tasksText: '',
  achievementsText: '',
  toolsText: '',
});

export const emptyEducation = (): EducationDraft => ({
  level: 'Universitario',
  degree: '',
  institution: '',
  startYear: '',
  endYear: '',
  status: 'in-progress',
});

export const emptyDraft = (): BuilderDraft => ({
  goal: '',
  experienceLevel: '',
  fullName: '',
  targetRole: '',
  email: '',
  phone: '',
  location: '',
  linkedin: '',
  portfolio: '',
  experiences: [],
  education: [],
  coursesText: '',
  skills: [],
  languages: [],
  highlight: '',
  jobDescription: '',
});
