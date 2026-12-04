import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CvService } from '../../services/cv.service';
import { BuilderService } from '../../services/builder.service';
import { AdaptedCv } from '../../interfaces/cv.interface';
import {
  BuilderAnswers,
  BuilderDraft,
  BuilderEducationInput,
  BuilderExperienceInput,
  BuilderExperienceKind,
  BuilderExperienceLevel,
  BuilderGoal,
  BuilderLanguageInput,
  BuilderStage,
  EducationDraft,
  ExperienceDraft,
} from '../../interfaces/builder.interface';
import {
  EDUCATION_LEVELS,
  EDUCATION_STATUS_OPTIONS,
  EXPERIENCE_KIND_OPTIONS,
  GOAL_OPTIONS,
  LANGUAGE_LEVELS,
  LEVEL_OPTIONS,
  SKILL_SUGGESTIONS,
  emptyDraft,
  emptyEducation,
  emptyExperience,
} from '../../data/builder-options';

const DRAFT_KEY = 'armadito:builder:v1';

const splitLines = (value: string): string[] =>
  value
    .split(/\r?\n|;/)
    .map((item) => item.trim())
    .filter(Boolean);

const splitTags = (value: string): string[] =>
  value
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean);

const unique = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const key = value.toLocaleLowerCase('es');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }
  return result;
};

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');

const isMonth = (value: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const isYear = (value: string): boolean => /^(19|20)\d{2}$/.test(value);

const hasDraftContent = (draft: BuilderDraft): boolean =>
  Boolean(
    draft.fullName.trim() ||
      draft.targetRole.trim() ||
      draft.experiences.length ||
      draft.education.length ||
      draft.skills.length ||
      draft.languages.length,
  );

@Component({
  selector: 'app-builder',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './builder.html',
  styleUrl: './builder.css',
})
export class Builder {
  private readonly builderService = inject(BuilderService);
  private readonly cvService = inject(CvService);

  readonly goalOptions = GOAL_OPTIONS;
  readonly levelOptions = LEVEL_OPTIONS;
  readonly experienceKindOptions = EXPERIENCE_KIND_OPTIONS;
  readonly educationLevels = EDUCATION_LEVELS;
  readonly educationStatusOptions = EDUCATION_STATUS_OPTIONS;
  readonly languageLevels = LANGUAGE_LEVELS;
  readonly skillSuggestions = SKILL_SUGGESTIONS;

  readonly draft = signal<BuilderDraft>(emptyDraft());
  readonly stage = signal<BuilderStage>('goal');
  readonly errorMessage = signal<string | null>(null);
  readonly restoredDraft = signal(false);
  readonly isGenerating = signal(false);
  readonly adaptedCv = signal<AdaptedCv | null>(null);
  readonly usedAi = signal(true);
  readonly isExportingPdf = signal(false);
  readonly isExportingDocx = signal(false);

  readonly experienceForm = signal<ExperienceDraft>(emptyExperience());
  readonly experienceFormIndex = signal<number | null>(null);
  readonly educationForm = signal<EducationDraft>(emptyEducation());
  readonly educationFormIndex = signal<number | null>(null);
  readonly customSkill = signal('');

  private readonly history: BuilderStage[] = [];

  private readonly stageBlocks: Record<BuilderStage, { index: number; title: string }> = {
    goal: { index: 1, title: 'Objetivo' },
    level: { index: 1, title: 'Experiencia' },
    basics: { index: 2, title: 'Datos y contacto' },
    'experience-list': { index: 3, title: 'Experiencia' },
    'experience-details': { index: 3, title: 'Experiencia' },
    'experience-content': { index: 3, title: 'Experiencia' },
    'education-list': { index: 4, title: 'Educación' },
    'education-details': { index: 4, title: 'Educación' },
    courses: { index: 4, title: 'Educación' },
    skills: { index: 5, title: 'Habilidades' },
    languages: { index: 5, title: 'Idiomas' },
    highlight: { index: 6, title: 'Resumen' },
    review: { index: 6, title: 'Revisión' },
  };

  readonly progress = computed(() => {
    const block = this.stageBlocks[this.stage()];
    return { ...block, percent: Math.round((block.index / 6) * 100) };
  });

  readonly primaryLabel = computed(() =>
    this.stage() === 'highlight' ? 'Generar mi CV' : 'Continuar',
  );

  readonly availableExperienceKinds = computed(() => {
    const level = this.draft().experienceLevel;
    const allowed =
      level === 'none' || level === 'informal'
        ? EXPERIENCE_KIND_OPTIONS.filter((option) => option.value !== 'formal')
        : EXPERIENCE_KIND_OPTIONS;

    const current = this.experienceForm().kind;
    if (allowed.some((option) => option.value === current)) return allowed;

    // Al editar una entrada cargada con otro nivel, no ocultamos su tipo actual.
    const currentOption = EXPERIENCE_KIND_OPTIONS.find((option) => option.value === current);
    return currentOption ? [currentOption, ...allowed] : allowed;
  });

  readonly suggestedSkills = computed(() => {
    const selected = this.draft().skills;
    const tools = this.draft().experiences.flatMap((item) => splitTags(item.toolsText));
    return unique([...SKILL_SUGGESTIONS, ...tools])
      .filter((skill) => !selected.includes(skill))
      .slice(0, 24);
  });

  readonly atsChecks = computed(() => {
    const cv = this.adaptedCv();
    if (!cv) return [] as { label: string; ok: boolean }[];

    const hasCompleteExperienceDates = cv.workExperience.every((item) =>
      /\d{2}\/\d{4}/.test(item.period),
    );

    return [
      {
        label: 'Email y teléfono en el cuerpo del CV',
        ok: Boolean(cv.personalInfo.email && cv.personalInfo.phone),
      },
      {
        label: 'Puesto objetivo definido',
        ok: cv.personalInfo.targetRoleTitle.trim().length > 0,
      },
      {
        label: 'Experiencia o proyectos cargados',
        ok: cv.workExperience.length + cv.academicAndPersonalProjects.length > 0,
      },
      { label: 'Formación académica cargada', ok: cv.education.length > 0 },
      {
        label: 'Habilidades declaradas',
        ok: cv.keySkills.some((group) => group.skills.length > 0),
      },
      {
        label: 'Fechas de experiencia con mes y año',
        ok: hasCompleteExperienceDates,
      },
      { label: 'Sin foto ni datos sensibles', ok: true },
    ];
  });

  readonly completedChecks = computed(
    () => this.atsChecks().filter((check) => check.ok).length,
  );

  readonly keywordCoverage = computed(() => {
    const draft = this.draft();
    const description = draft.jobDescription.trim();
    if (!description) return null;

    const skills = unique([
      ...draft.skills,
      ...draft.experiences.flatMap((item) => splitTags(item.toolsText)),
    ]);
    if (skills.length === 0) return null;

    const haystack = normalizeText(description);
    const matched = skills.filter((skill) => haystack.includes(normalizeText(skill)));

    return {
      matched: matched.length,
      total: skills.length,
      matchedSkills: matched,
    };
  });

  constructor() {
    const saved = this.loadDraft();
    if (saved) {
      this.draft.set(saved);
      this.stage.set(this.resumeStage(saved));
      this.restoredDraft.set(true);
    }

    effect(() => {
      this.persistDraft(this.draft());
    });
  }

  setGoal(goal: BuilderGoal): void {
    this.draft.update((draft) => ({ ...draft, goal }));
    this.errorMessage.set(null);
  }

  setLevel(level: BuilderExperienceLevel): void {
    this.draft.update((draft) => ({ ...draft, experienceLevel: level }));
    this.errorMessage.set(null);
  }

  updateDraft(patch: Partial<BuilderDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...patch }));
  }

  skipTargetRole(): void {
    this.updateDraft({ targetRole: 'Perfil profesional' });
    this.errorMessage.set(null);
  }

  dismissRestored(): void {
    this.restoredDraft.set(false);
  }

  primaryAction(): void {
    switch (this.stage()) {
      case 'goal':
        if (!this.draft().goal) {
          this.setError('Elegí qué querés lograr con este CV.');
          return;
        }
        this.goTo('level');
        break;
      case 'level':
        if (!this.draft().experienceLevel) {
          this.setError('Elegí cuánta experiencia laboral tenés.');
          return;
        }
        this.goTo('basics');
        break;
      case 'basics':
        if (!this.validateBasics()) return;
        this.goTo('experience-list');
        break;
      case 'experience-list':
        this.goTo('education-list');
        break;
      case 'education-list':
        this.goTo('courses');
        break;
      case 'courses':
        this.goTo('skills');
        break;
      case 'skills':
        this.goTo('languages');
        break;
      case 'languages':
        this.goTo('highlight');
        break;
      case 'highlight':
        this.generateCv();
        break;
      default:
        break;
    }
  }

  back(): void {
    const previous = this.history.pop();
    this.stage.set(previous ?? 'goal');
    this.errorMessage.set(null);
  }

  editSection(stage: BuilderStage): void {
    this.goTo(stage);
  }

  // Experiencia

  startNewExperience(): void {
    const level = this.draft().experienceLevel;
    const kind: BuilderExperienceKind =
      level === 'none' || level === 'informal' ? 'informal' : 'formal';

    this.experienceForm.set(emptyExperience(kind));
    this.experienceFormIndex.set(null);
    this.goTo('experience-details');
  }

  editExperience(index: number): void {
    const item = this.draft().experiences[index];
    if (!item) return;

    this.experienceForm.set({ ...item });
    this.experienceFormIndex.set(index);
    this.goTo('experience-details');
  }

  updateExperienceForm(patch: Partial<ExperienceDraft>): void {
    this.experienceForm.update((form) => ({ ...form, ...patch }));
  }

  saveExperienceDetails(): void {
    const form = this.experienceForm();

    if (form.role.trim().length < 2) {
      this.setError('Escribí el puesto o el nombre del proyecto.');
      return;
    }
    if (form.organization.trim().length < 2) {
      this.setError('Escribí la empresa, institución o destinatario.');
      return;
    }
    if (!isMonth(form.startMonth)) {
      this.setError('Elegí el mes y año de inicio.');
      return;
    }
    if (!form.current && form.endMonth && form.endMonth < form.startMonth) {
      this.setError('La fecha de fin no puede ser anterior al inicio.');
      return;
    }

    this.goTo('experience-content');  }

  saveExperience(): void {
    const form = this.experienceForm();
    const tasks = splitLines(form.tasksText);
    const achievements = splitLines(form.achievementsText);

    if (tasks.length + achievements.length === 0) {
      this.setError('Contá al menos una tarea o un logro.');
      return;
    }

    const clean: ExperienceDraft = {
      ...form,
      role: form.role.trim(),
      organization: form.organization.trim(),
      location: form.location.trim(),
      current: form.current || !form.endMonth,
      endMonth: form.current ? '' : form.endMonth,
      tasksText: tasks.join('\n'),
      achievementsText: achievements.join('\n'),
      toolsText: splitTags(form.toolsText).join(', '),
    };

    let savedIndex = 0;
    this.draft.update((draft) => {
      const experiences = [...draft.experiences];
      const index = this.experienceFormIndex();
      if (index === null) {
        experiences.push(clean);
        savedIndex = experiences.length - 1;
      } else {
        experiences[index] = clean;
        savedIndex = index;
      }
      return { ...draft, experiences };
    });

    this.experienceFormIndex.set(savedIndex);
    this.goTo('experience-list');
  }

  removeExperience(index: number): void {
    this.draft.update((draft) => ({
      ...draft,
      experiences: draft.experiences.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  // Educación

  startNewEducation(): void {
    this.educationForm.set(emptyEducation());
    this.educationFormIndex.set(null);
    this.goTo('education-details');
  }

  editEducation(index: number): void {
    const item = this.draft().education[index];
    if (!item) return;

    this.educationForm.set({ ...item });
    this.educationFormIndex.set(index);
    this.goTo('education-details');
  }

  updateEducationForm(patch: Partial<EducationDraft>): void {
    this.educationForm.update((form) => ({ ...form, ...patch }));
  }

  saveEducation(): void {
    const form = this.educationForm();

    if (form.degree.trim().length < 2) {
      this.setError('Escribí el título o la carrera.');
      return;
    }
    if (form.institution.trim().length < 2) {
      this.setError('Escribí la institución.');
      return;
    }
    if (!isYear(form.startYear)) {
      this.setError('Indicá el año de inicio con cuatro dígitos.');
      return;
    }
    if (form.endYear && !isYear(form.endYear)) {
      this.setError('El año de fin debe tener cuatro dígitos.');
      return;
    }
    if (form.endYear && form.endYear < form.startYear) {
      this.setError('El año de fin no puede ser anterior al inicio.');
      return;
    }

    const clean: EducationDraft = {
      ...form,
      level: form.level.trim(),
      degree: form.degree.trim(),
      institution: form.institution.trim(),
      startYear: form.startYear.trim(),
      endYear: form.status === 'in-progress' ? '' : form.endYear.trim(),
    };

    let savedIndex = 0;
    this.draft.update((draft) => {
      const education = [...draft.education];
      const index = this.educationFormIndex();
      if (index === null) {
        education.push(clean);
        savedIndex = education.length - 1;
      } else {
        education[index] = clean;
        savedIndex = index;
      }
      return { ...draft, education };
    });

    this.educationFormIndex.set(savedIndex);
    this.goTo('education-list');
  }

  removeEducation(index: number): void {
    this.draft.update((draft) => ({
      ...draft,
      education: draft.education.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  // Habilidades e idiomas

  toggleSkill(skill: string): void {
    this.draft.update((draft) => ({
      ...draft,
      skills: draft.skills.includes(skill)
        ? draft.skills.filter((item) => item !== skill)
        : [...draft.skills, skill],
    }));
  }

  addCustomSkill(): void {
    const value = this.customSkill().trim();
    if (!value) return;

    if (value.length > 80) {
      this.setError('La habilidad no puede superar los 80 caracteres.');
      return;
    }

    this.draft.update((draft) =>
      draft.skills.includes(value) ? draft : { ...draft, skills: [...draft.skills, value] },
    );
    this.customSkill.set('');
    this.errorMessage.set(null);
  }

  removeSkill(skill: string): void {
    this.draft.update((draft) => ({
      ...draft,
      skills: draft.skills.filter((item) => item !== skill),
    }));
  }

  addLanguage(): void {
    this.draft.update((draft) => ({
      ...draft,
      languages: [...draft.languages, { name: '', level: 'Intermedio' }],
    }));
  }

  updateLanguage(index: number, field: 'name' | 'level', value: string): void {
    this.draft.update((draft) => ({
      ...draft,
      languages: draft.languages.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  removeLanguage(index: number): void {
    this.draft.update((draft) => ({
      ...draft,
      languages: draft.languages.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  // Generación y exportación

  generateCv(): void {
    if (this.isGenerating()) return;

    if (!this.validateBasics()) {
      this.goTo('basics');
      return;
    }

    const draft = this.draft();
    if (
      draft.experiences.length === 0 &&
      draft.education.length === 0 &&
      draft.skills.length < 2
    ) {
      this.setError(
        'Agregá al menos una experiencia, un proyecto, una formación o dos habilidades.',
      );
      this.goTo('skills');
      return;
    }

    const answers = this.buildAnswers();
    this.isGenerating.set(true);
    this.errorMessage.set(null);

    this.builderService.buildCv(answers).subscribe({
      next: (response) => {
        this.isGenerating.set(false);
        if (response.status === '1' && response.data) {
          this.adaptedCv.set(response.data.cv);
          this.usedAi.set(response.data.usedAi);
          this.goTo('review');
        } else {
          this.setError(response.msg || 'No se pudo generar el CV.');
        }
      },
      error: (error) => {
        this.isGenerating.set(false);
        this.setError(
          error?.error?.msg ||
            'No pudimos conectar con el servicio. Verificá tu conexión e intentá de nuevo.',
        );
      },
    });
  }

  buildAnswers(): BuilderAnswers {
    const draft = this.draft();

    const experiences: BuilderExperienceInput[] = draft.experiences.map((item) => ({
      kind: item.kind,
      role: item.role.trim(),
      organization: item.organization.trim(),
      location: item.location.trim(),
      startMonth: item.startMonth,
      endMonth: item.current ? '' : item.endMonth,
      current: item.current,
      tasks: splitLines(item.tasksText),
      achievements: splitLines(item.achievementsText),
      tools: splitTags(item.toolsText),
    }));

    const education: BuilderEducationInput[] = draft.education.map((item) => ({
      level: item.level,
      degree: item.degree.trim(),
      institution: item.institution.trim(),
      startYear: item.startYear,
      endYear: item.status === 'in-progress' ? '' : item.endYear,
      status: item.status,
    }));

    const languages: BuilderLanguageInput[] = draft.languages
      .map((item) => ({ name: item.name.trim(), level: item.level }))
      .filter((item) => item.name.length > 0);

    return {
      goal: draft.goal || 'update',
      experienceLevel: draft.experienceLevel || 'none',
      targetRole: draft.targetRole.trim() || 'Perfil profesional',
      jobDescription: draft.jobDescription.trim(),
      personalInfo: {
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        location: draft.location.trim(),
        linkedin: draft.linkedin.trim(),
        portfolio: draft.portfolio.trim(),
      },
      experiences,
      education,
      courses: splitLines(draft.coursesText),
      skills: draft.skills,
      languages,
      highlight: draft.highlight.trim(),
    };
  }

  updateSummary(value: string): void {
    this.adaptedCv.update((cv) =>
      cv ? { ...cv, professionalSummary: value } : null,
    );
  }

  contactParts(cv: AdaptedCv): string[] {
    return [
      cv.personalInfo.location,
      cv.personalInfo.phone,
      cv.personalInfo.email,
      cv.personalInfo.linkedin,
      cv.personalInfo.portfolio,
    ].filter((value): value is string => Boolean(value));
  }

  downloadPdf(): void {
    const cv = this.adaptedCv();
    if (!cv || this.isExportingPdf()) return;

    this.isExportingPdf.set(true);
    this.cvService.exportPdf(cv).subscribe({
      next: (blob) => {
        this.isExportingPdf.set(false);
        this.triggerDownload(blob, this.buildFileName(cv, 'pdf'));
      },
      error: () => {
        this.isExportingPdf.set(false);
        this.setError('Error al descargar el archivo PDF.');
      },
    });
  }

  downloadDocx(): void {
    const cv = this.adaptedCv();
    if (!cv || this.isExportingDocx()) return;

    this.isExportingDocx.set(true);
    this.cvService.exportDocx(cv).subscribe({
      next: (blob) => {
        this.isExportingDocx.set(false);
        this.triggerDownload(blob, this.buildFileName(cv, 'docx'));
      },
      error: () => {
        this.isExportingDocx.set(false);
        this.setError('Error al descargar el archivo DOCX.');
      },
    });
  }

  resetAll(): void {
    this.draft.set(emptyDraft());
    this.stage.set('goal');
    this.history.length = 0;
    this.adaptedCv.set(null);
    this.usedAi.set(true);
    this.restoredDraft.set(false);
    this.errorMessage.set(null);

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Sin almacenamiento disponible: el flujo sigue funcionando en memoria.
    }
  }

  private validateBasics(): boolean {
    const draft = this.draft();

    if (draft.fullName.trim().length < 3) {
      this.setError('Escribí tu nombre y apellido.');
      return false;
    }
    if (draft.targetRole.trim().length < 2) {
      this.setError('Escribí el puesto al que apuntás o elegí "Todavía no lo sé".');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      this.setError('Ingresá un email válido.');
      return false;
    }
    if (draft.phone.replace(/\D/g, '').length < 6) {
      this.setError('Ingresá un teléfono de contacto.');
      return false;
    }
    if (draft.location.trim().length < 2) {
      this.setError('Indicá tu ciudad y país.');
      return false;
    }

    return true;
  }

  private resumeStage(draft: BuilderDraft): BuilderStage {
    if (!draft.goal) return 'goal';
    if (!draft.experienceLevel) return 'level';

    const hasBasics =
      draft.fullName.trim().length >= 3 &&
      draft.targetRole.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim()) &&
      draft.phone.replace(/\D/g, '').length >= 6 &&
      draft.location.trim().length >= 2;

    return hasBasics ? 'experience-list' : 'basics';
  }

  private goTo(stage: BuilderStage): void {
    if (this.stage() !== stage) this.history.push(this.stage());
    this.stage.set(stage);
    this.errorMessage.set(null);
  }

  private setError(message: string): void {
    this.errorMessage.set(message);
  }

  private buildFileName(cv: AdaptedCv, extension: 'pdf' | 'docx'): string {
    const name =
      cv.personalInfo.fullName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'CV';

    return `${name}-CV.${extension}`;
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.URL.revokeObjectURL(url);
  }

  private persistDraft(draft: BuilderDraft): void {
    try {
      if (!hasDraftContent(draft)) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Modo privado o almacenamiento lleno: el borrador no se guarda.
    }
  }

  private loadDraft(): BuilderDraft | null {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;

      const parsed = JSON.parse(raw) as Partial<BuilderDraft>;
      const goals = GOAL_OPTIONS.map((option) => option.value);
      const levels = LEVEL_OPTIONS.map((option) => option.value);

      return {
        ...emptyDraft(),
        ...parsed,
        goal: goals.includes(parsed.goal as BuilderGoal) ? (parsed.goal as BuilderGoal) : '',
        experienceLevel: levels.includes(parsed.experienceLevel as BuilderExperienceLevel)
          ? (parsed.experienceLevel as BuilderExperienceLevel)
          : '',
        experiences: Array.isArray(parsed.experiences)
          ? parsed.experiences.map((item) => ({ ...emptyExperience(), ...item }))
          : [],
        education: Array.isArray(parsed.education)
          ? parsed.education.map((item) => ({ ...emptyEducation(), ...item }))
          : [],
        skills: Array.isArray(parsed.skills)
          ? parsed.skills.filter((item): item is string => typeof item === 'string')
          : [],
        languages: Array.isArray(parsed.languages)
          ? parsed.languages.map((item) => ({
              name: typeof item?.name === 'string' ? item.name : '',
              level: typeof item?.level === 'string' ? item.level : 'Intermedio',
            }))
          : [],
      };
    } catch {
      return null;
    }
  }
}
