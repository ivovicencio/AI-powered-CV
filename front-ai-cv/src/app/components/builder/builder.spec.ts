import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CvService } from '../../services/cv.service';
import { BuilderService } from '../../services/builder.service';
import { AdaptedCv } from '../../interfaces/cv.interface';
import { BuilderAnswers } from '../../interfaces/builder.interface';

import { Builder } from './builder';

const DRAFT_KEY = 'armadito:builder:v1';

const adaptedCvFixture: AdaptedCv = {
  personalInfo: {
    fullName: 'Alex Ejemplo',
    targetRoleTitle: 'Analista de datos',
    email: 'alex@example.com',
    phone: '299 555 0101',
    location: 'Neuquén, Argentina',
    linkedin: '',
    github: '',
    portfolio: '',
  },
  professionalSummary: 'Analista de datos con experiencia en reportes.',
  keySkills: [{ category: 'Habilidades', skills: ['Excel', 'SQL'] }],
  workExperience: [
    {
      role: 'Asistente de datos',
      company: 'Cooperativa Ejemplo',
      period: '03/2023 - 05/2025',
      location: 'Neuquén',
      achievements: ['Armó reportes semanales.'],
    },
  ],
  academicAndPersonalProjects: [],
  education: [
    {
      degree: 'Licenciatura en Ciencias de Datos',
      institution: 'Universidad Ejemplo',
      period: '2021 - 2025',
      status: 'Finalizado',
    },
  ],
  certificationsAndCourses: [],
  languages: ['Inglés (Intermedio)'],
};

describe('Builder', () => {
  let component: Builder;
  let fixture: ComponentFixture<Builder>;
  let builderService: { buildCv: ReturnType<typeof vi.fn> };
  let cvService: { exportPdf: ReturnType<typeof vi.fn>; exportDocx: ReturnType<typeof vi.fn> };

  const fillBasics = (): void => {
    component.setGoal('first-job');
    component.setLevel('junior');
    component.updateDraft({
      fullName: 'Alex Ejemplo',
      targetRole: 'Analista de datos',
      email: 'alex@example.com',
      phone: '299 555 0101',
      location: 'Neuquén, Argentina',
    });
  };

  beforeEach(async () => {
    localStorage.clear();
    vi.clearAllMocks();

    builderService = {
      buildCv: vi.fn(() =>
        of({ status: '1', msg: 'CV creado.', data: { cv: adaptedCvFixture, usedAi: true } }),
      ),
    };
    cvService = {
      exportPdf: vi.fn(() => of(new Blob(['pdf']))),
      exportDocx: vi.fn(() => of(new Blob(['docx']))),
    };

    await TestBed.configureTestingModule({
      imports: [Builder],
      providers: [
        { provide: BuilderService, useValue: builderService },
        { provide: CvService, useValue: cvService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Builder);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('starts with the goal question', () => {
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(component.stage()).toBe('goal');
    expect(text).toContain('¿Qué querés lograr con este CV?');
  });

  it('asks for the experience level after the goal', () => {
    component.setGoal('first-job');
    component.primaryAction();
    fixture.detectChanges();

    expect(component.stage()).toBe('level');
    expect(fixture.nativeElement.textContent).toContain('¿Cuánta experiencia laboral tenés?');
  });

  it('blocks the basics step when required contact data is missing', () => {
    component.setGoal('first-job');
    component.setLevel('junior');
    component.primaryAction();
    component.primaryAction();
    component.updateDraft({ fullName: 'Alex Ejemplo', targetRole: 'Analista' });

    component.primaryAction();

    expect(component.stage()).toBe('basics');
    expect(component.errorMessage()).toContain('email');
  });

  it('builds the answers contract from the draft', () => {
    fillBasics();
    component.updateDraft({
      skills: ['Excel', 'SQL'],
      coursesText: 'SQL intermedio\nExcel avanzado',
      languages: [{ name: 'Inglés', level: 'Intermedio' }],
      experiences: [
        {
          kind: 'formal',
          role: 'Asistente de datos',
          organization: 'Cooperativa Ejemplo',
          location: 'Neuquén',
          startMonth: '2023-03',
          endMonth: '',
          current: true,
          tasksText: 'Limpieza de bases de datos\nReportes semanales',
          achievementsText: 'Reduje el tiempo de reportes',
          toolsText: 'Excel, SQL',
        },
      ],
      education: [
        {
          level: 'Universitario',
          degree: 'Licenciatura en Ciencias de Datos',
          institution: 'Universidad Ejemplo',
          startYear: '2021',
          endYear: '2025',
          status: 'completed',
        },
      ],
    });

    const answers: BuilderAnswers = component.buildAnswers();

    expect(answers.targetRole).toBe('Analista de datos');
    expect(answers.experiences[0].current).toBe(true);
    expect(answers.experiences[0].endMonth).toBe('');
    expect(answers.experiences[0].tasks).toEqual([
      'Limpieza de bases de datos',
      'Reportes semanales',
    ]);
    expect(answers.experiences[0].tools).toEqual(['Excel', 'SQL']);
    expect(answers.courses).toEqual(['SQL intermedio', 'Excel avanzado']);
    expect(answers.education[0].status).toBe('completed');
  });

  it('generates the CV and shows the review with ATS checks', () => {
    fillBasics();
    component.updateDraft({
      skills: ['Excel', 'SQL'],
      experiences: [
        {
          kind: 'formal',
          role: 'Asistente de datos',
          organization: 'Cooperativa Ejemplo',
          location: 'Neuquén',
          startMonth: '2023-03',
          endMonth: '2025-05',
          current: false,
          tasksText: 'Reportes semanales',
          achievementsText: '',
          toolsText: 'Excel',
        },
      ],
      education: [
        {
          level: 'Universitario',
          degree: 'Licenciatura en Ciencias de Datos',
          institution: 'Universidad Ejemplo',
          startYear: '2021',
          endYear: '2025',
          status: 'completed',
        },
      ],
    });

    component.generateCv();
    fixture.detectChanges();

    expect(builderService.buildCv).toHaveBeenCalledTimes(1);
    expect(component.stage()).toBe('review');
    expect(component.adaptedCv()).toEqual(adaptedCvFixture);
    expect(component.usedAi()).toBe(true);
    expect(component.atsChecks().every((check) => check.ok)).toBe(true);
  });

  it('restores a saved draft from localStorage', async () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        goal: 'career-change',
        experienceLevel: 'experienced',
        fullName: 'Alex Ejemplo',
        targetRole: 'Analista',
        email: 'alex@example.com',
        phone: '299 555 0101',
        location: 'Neuquén',
        linkedin: '',
        portfolio: '',
        experiences: [],
        education: [],
        coursesText: '',
        skills: ['Excel'],
        languages: [],
        highlight: '',
        jobDescription: '',
      }),
    );

    const restoredFixture = TestBed.createComponent(Builder);
    const restored = restoredFixture.componentInstance;
    await restoredFixture.whenStable();
    restoredFixture.detectChanges();

    expect(restored.restoredDraft()).toBe(true);
    expect(restored.stage()).toBe('experience-list');
    expect(restored.draft().fullName).toBe('Alex Ejemplo');
    expect(restored.draft().skills).toEqual(['Excel']);
  });

  it('saves an education entry with four-digit years', () => {
    component.startNewEducation();
    component.updateEducationForm({
      level: 'Universitario',
      degree: 'Licenciatura en Ciencias de Datos',
      institution: 'Universidad Ejemplo',
      startYear: '2021',
      endYear: '2025',
      status: 'completed',
    });

    component.saveEducation();

    expect(component.stage()).toBe('education-list');
    expect(component.draft().education[0]).toMatchObject({
      degree: 'Licenciatura en Ciencias de Datos',
      startYear: '2021',
      endYear: '2025',
      status: 'completed',
    });
  });

  it('clears the saved draft when starting over', () => {
    fillBasics();
    fixture.detectChanges();

    expect(localStorage.getItem(DRAFT_KEY)).toContain('Alex Ejemplo');

    component.resetAll();

    expect(component.stage()).toBe('goal');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});
