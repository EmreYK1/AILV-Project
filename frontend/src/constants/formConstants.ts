import type { GenerateRequestFormValues, QuestionType } from '../types/generate';

// Dieselben Grenzen wie im Backend (generate_models.py, slides_models.py, routes_upload.py).
export const MAX_QUESTION_COUNT = 300;
export const MIN_SLIDE_COUNT = 5;
export const MAX_SLIDE_COUNT = 50;
export const MAX_CONTEXT_TEXT_LENGTH = 50_000;
export const MAX_PDF_SIZE_MB = 20;

// Verfügbare Fragetypen für das Formular
export const QUESTION_TYPE_OPTIONS: QuestionType[] = [
  'SCQ',
  'MCQ',
  'SHORT_ANSWER',
  'TRUE_FALSE',
];

// Zeigt den deutschen Namen für einen Fragetyp an
export const getQuestionTypeLabel = (type: QuestionType | string): string => {
  switch (type) {
    case 'SCQ':
      return 'Single Choice';
    case 'MCQ':
      return 'Multiple Response';
    case 'SHORT_ANSWER':
      return 'Kurzantwort';
    case 'TRUE_FALSE':
      return 'Wahr/Falsch';
    default:
      return type;
  }
};

// Voreingestellte Werte für das Formular
export const DEFAULT_FORM_VALUES: GenerateRequestFormValues = {
  topic: '',
  language: 'de',
  count: 5,
  types: ['SCQ'],
  difficultyDistribution: {
    easy: 40,
    medium: 40,
    hard: 20,
  },
  contextText: undefined,
  uploadContext: undefined,
  course_ids: [],
};
