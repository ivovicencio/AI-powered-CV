import { getStrictResponseFormat, GroqResponseFormat } from './ai-output.schema';

const stringArray = {
    type: 'array',
    items: { type: 'string' }
};

const objectSchema = (
    properties: Record<string, unknown>,
    required: string[]
): Record<string, unknown> => ({
    type: 'object',
    properties,
    required,
    additionalProperties: false
});

const bulletGroup = objectSchema(
    {
        index: { type: 'integer' },
        bullets: stringArray
    },
    ['index', 'bullets']
);

const builderPolishSchema = objectSchema(
    {
        professionalSummary: { type: 'string' },
        workAchievements: {
            type: 'array',
            items: bulletGroup
        },
        projectHighlights: {
            type: 'array',
            items: bulletGroup
        }
    },
    ['professionalSummary', 'workAchievements', 'projectHighlights']
);

export const getBuilderResponseFormat = (model: string): GroqResponseFormat =>
    getStrictResponseFormat(model, 'builder_cv_polish', builderPolishSchema);
