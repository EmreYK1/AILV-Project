import { describe, it, expect } from 'vitest';
import { calculateQuestionDiff, moveChoice } from '../../utils/questionUtils';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

describe('questionUtils', () => {
  it('sollte nur geänderte Felder zurückgeben', () => {
    const original: GeneratedQuestion[] = [{
      id: 'uuid-1',
      question: 'Originale Frage',
      type: 'SHORT_ANSWER',
      difficulty: 'easy'
    }]; //

    const current: GeneratedQuestion[] = [{
      ...original[0],
      question: 'Geänderte Frage'
    }];

    const result = calculateQuestionDiff(current, original); //
    
    expect(result[0].generated_question_id).toBe('uuid-1'); //
    expect(result[0].stem).toBe('Geänderte Frage'); //
    expect(result[0].difficulty).toBeUndefined(); // Feld wurde nicht geändert
  });

  it('sendet eine geleerte Begründung als leeren Text', () => {
    const original: GeneratedQuestion = {
      id: 'uuid-1', question: 'Frage', type: 'SHORT_ANSWER', difficulty: 'easy', rationale: 'Alte Begründung',
    };

    const [result] = calculateQuestionDiff([{ ...original, rationale: '' }], [original]);

    expect(result).toEqual({ generated_question_id: 'uuid-1', rationale: '' });
  });
});

describe('moveChoice', () => {
  const base = { id: 'q', question: 'F', difficulty: 'easy' as const, choices: ['Yamchu', 'Tenshinhan', 'Goku', 'Chiaotzu'] };

  it('nimmt mehrere richtige Antworten beim Verschieben mit', () => {
    const moved = moveChoice({ ...base, type: 'MCQ', correct_indices: [1, 2] }, 1, 0);

    expect(moved.choices).toEqual(['Tenshinhan', 'Yamchu', 'Goku', 'Chiaotzu']);
    expect(moved.correct_indices).toEqual([0, 2]);
  });

  it('nimmt die richtige Antwort mit, auch wenn eine andere an ihr vorbeizieht', () => {
    const question: GeneratedQuestion = { ...base, type: 'SCQ', correct_index: 2 };

    expect(moveChoice(question, 0, 3)).toMatchObject({
      choices: ['Tenshinhan', 'Goku', 'Chiaotzu', 'Yamchu'], correct_index: 1,
    });
    expect(moveChoice(question, 2, 0).correct_index).toBe(0);
  });
});
