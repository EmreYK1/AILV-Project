import { describe, expect, it } from 'vitest';
import type { SlidesFormValues } from '../../hooks/slides/useSlidesGenerateForm';
import { toSlidesPromptPreviewRequest } from '../../services/promptsApi';

const FORM_VALUES: SlidesFormValues = {
  topic: 'Datenbanken',
  slideCount: '8',
  language: 'de',
  contentMode: 'bullets',
  contextText: '',
  uploadContext: '',
  courseIds: [],
  provider: 'openai',
  model: '',
};

describe('toSlidesPromptPreviewRequest', () => {
  it.each(['bullets', 'freetext'] as const)('sendet den gewählten Inhaltsmodus %s mit', (contentMode) => {
    expect(toSlidesPromptPreviewRequest({ ...FORM_VALUES, contentMode })).toEqual({
      topic: 'Datenbanken',
      language: 'de',
      request_type: 'slides',
      slide_count: 8,
      content_mode: contentMode,
    });
  });
});
