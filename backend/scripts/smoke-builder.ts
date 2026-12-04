import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { BuilderAnswers } from '../src/interfaces/builder.interface';
import { assembleCv, builderService } from '../src/services/builder.service';
import { cvGeneratorService } from '../src/services/cv-generator.service';
import { parseBuilderAnswers } from '../src/utils/validate-builder';

const answers: BuilderAnswers = {
    goal: 'first-job',
    experienceLevel: 'junior',
    targetRole: 'Analista de datos',
    jobDescription: '',
    personalInfo: {
        fullName: 'Alex Ejemplo',
        email: 'alex@example.com',
        phone: '299 555 0101',
        location: 'Neuquén, Argentina',
        linkedin: 'https://www.linkedin.com/in/alex-ejemplo',
        portfolio: ''
    },
    experiences: [
        {
            kind: 'formal',
            role: 'Asistente de datos',
            organization: 'Cooperativa Ejemplo',
            location: 'Neuquén',
            startMonth: '2023-03',
            endMonth: '2025-05',
            current: false,
            tasks: ['Limpieza de bases de datos', 'Armado de reportes semanales'],
            achievements: ['Reduje un 30% el tiempo de preparación de reportes'],
            tools: ['Excel', 'SQL']
        },
        {
            kind: 'academic',
            role: 'Tablero de indicadores',
            organization: 'Universidad Ejemplo',
            location: '',
            startMonth: '2024-08',
            endMonth: '2024-12',
            current: false,
            tasks: ['Análisis de datos abiertos de transporte'],
            achievements: ['Presenté el tablero ante un jurado académico'],
            tools: ['Power BI']
        },
        {
            kind: 'informal',
            role: 'Vendedor',
            organization: 'Feria Local',
            location: 'Neuquén',
            startMonth: '2021-01',
            endMonth: '2022-12',
            current: false,
            tasks: ['Atención al público', 'Manejo de caja'],
            achievements: [],
            tools: ['Manejo de caja']
        }
    ],
    education: [
        {
            level: 'Universitario',
            degree: 'Licenciatura en Ciencias de Datos',
            institution: 'Universidad Ejemplo',
            startYear: '2021',
            endYear: '2025',
            status: 'completed'
        }
    ],
    courses: ['SQL intermedio'],
    skills: ['Análisis de datos', 'Python'],
    languages: [{ name: 'Inglés', level: 'Intermedio' }],
    highlight: 'Busco mi primer rol full-time en datos.'
};

const main = async (): Promise<void> => {
    const parsed = parseBuilderAnswers(answers);
    assert.ok(parsed, 'El payload válido debería pasar la validación.');
    assert.equal(parsed.experiences.length, 3);
    assert.equal(parsed.education[0].status, 'completed');

    const withoutEmail = parseBuilderAnswers({
        ...answers,
        personalInfo: { ...answers.personalInfo, email: '' }
    });
    assert.equal(withoutEmail, null, 'Sin email la validación debe fallar.');

    const withSensitiveData = parseBuilderAnswers({
        ...answers,
        personalInfo: { ...answers.personalInfo, photo: 'foto.jpg', age: '30' }
    });
    assert.ok(withSensitiveData, 'Los campos extra no deberían romper la validación.');
    assert.equal('photo' in withSensitiveData.personalInfo, false);
    assert.equal('age' in withSensitiveData.personalInfo, false);

    const cv = assembleCv(answers);

    assert.equal(cv.personalInfo.fullName, 'Alex Ejemplo');
    assert.equal(cv.personalInfo.targetRoleTitle, 'Analista de datos');
    assert.equal(cv.workExperience[0].company, 'Cooperativa Ejemplo');
    assert.equal(cv.workExperience[0].period, '03/2023 - 05/2025');
    assert.equal(cv.workExperience[1].company, 'Feria Local');
    assert.equal(cv.workExperience[1].achievements[0], 'Atención al público');
    assert.equal(cv.academicAndPersonalProjects[0].type, 'Académico');
    assert.equal(cv.academicAndPersonalProjects[0].toolsAndMethods[0], 'Power BI');
    assert.equal(cv.education[0].status, 'Finalizado');
    assert.ok(cv.keySkills[0].skills.includes('SQL'));
    assert.ok(cv.keySkills[0].skills.includes('Python'));
    assert.ok(cv.professionalSummary.includes('Analista de datos'));

    const [docx, pdf] = await Promise.all([
        cvGeneratorService.generateDocx(cv),
        cvGeneratorService.generatePdf(cv)
    ]);

    assert.equal(docx.subarray(0, 2).toString(), 'PK');
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');

    const docxText = (await mammoth.extractRawText({ buffer: docx })).value;
    const pdfParser = new PDFParse({ data: pdf });
    const pdfText = (await pdfParser.getText()).text;
    await pdfParser.destroy();

    const expected = [
        'Alex Ejemplo',
        'Analista de datos',
        'Cooperativa Ejemplo',
        'Experiencia laboral',
        'Educación',
        'Habilidades',
        'Idiomas'
    ];

    const docxLower = docxText.toLocaleLowerCase('es');
    const pdfLower = pdfText.toLocaleLowerCase('es');

    for (const value of expected) {
        const needle = value.toLocaleLowerCase('es');
        assert.ok(docxLower.includes(needle), `El DOCX no contiene "${value}".`);
        assert.ok(pdfLower.includes(needle), `El PDF no contiene "${value}".`);
    }

    // Sin credenciales de IA el constructor debe seguir entregando el CV determinístico.
    const originalKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;

    const fallback = await builderService.buildCv(answers);

    if (originalKey) process.env.GROQ_API_KEY = originalKey;

    assert.equal(fallback.usedAi, false, 'Sin API key no debe marcar uso de IA.');
    assert.equal(fallback.cv.workExperience[0].company, 'Cooperativa Ejemplo');
    assert.ok(fallback.cv.professionalSummary.includes('Analista de datos'));

    console.log('Constructor: ensamblado determinístico, round-trip PDF/DOCX y fallback sin IA OK.');
};

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
