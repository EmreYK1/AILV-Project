import { useCallback, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { QuestionsList } from '../../components/generate';
import type { GeneratedQuestion } from '../../types/generatedQuestion';

const renderedCards = vi.hoisted(() => [] as string[]);

vi.mock('../../components/generate/FactCheckBadge', () => ({
  FactCheckBadge: ({ questionId }: { questionId: string }) => {
    renderedCards.push(questionId);
    return null;
  },
}));

const QUESTIONS: GeneratedQuestion[] = ['1', '2', '3'].map((id) => ({
  id, question: `Frage ${id}`, type: 'SHORT_ANSWER', difficulty: 'easy', answer: 'SQL',
}));

function EditableList() {
  const [questions, setQuestions] = useState(QUESTIONS);
  const handleChange = useCallback((updated: GeneratedQuestion) => {
    setQuestions((previous) => previous.map((question) => (question.id === updated.id ? updated : question)));
  }, []);
  return <QuestionsList questions={questions} onQuestionChange={handleChange} />;
}

beforeEach(() => {
  renderedCards.length = 0;
});

it('zeichnet beim Tippen nur die bearbeitete Karte neu', () => {
  render(<EditableList />);
  renderedCards.length = 0;

  fireEvent.change(screen.getByDisplayValue('Frage 2'), { target: { value: 'Frage 2 neu' } });

  expect(screen.getByDisplayValue('Frage 2 neu')).toBeInTheDocument();
  expect(new Set(renderedCards)).toEqual(new Set(['2']));
});
