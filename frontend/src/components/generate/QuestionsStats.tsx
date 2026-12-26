// src/components/generate/QuestionsStats.tsx
// Zeigt, wie viele Fragen welchen Typs erstellt wurden.

import React from 'react';
import type { GeneratedQuestion } from '../../types/generatedQuestion';
import { getQuestionTypeLabel } from '../../constants/formConstants';

interface QuestionsStatsProps {
  questions: GeneratedQuestion[];
}

export const QuestionsStats: React.FC<QuestionsStatsProps> = ({ questions }) => {
  if (questions.length === 0) return null;

  // Typen zählen
  const typeCount: Record<string, number> = {};

  for (const q of questions) {
    typeCount[q.type] = (typeCount[q.type] || 0) + 1;
  }

  const total = questions.length;

  return (
    <div className="questions-stats">
      <span className="questions-stats__total">
        <strong>{total}</strong> {total === 1 ? 'Frage' : 'Fragen'}
      </span>
      {Object.entries(typeCount).map(([type, count]) => (
        <span key={type}>{count} × {getQuestionTypeLabel(type)}</span>
      ))}
    </div>
  );
};
