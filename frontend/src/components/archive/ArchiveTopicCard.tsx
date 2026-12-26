// src/components/ArchiveTopicCard.tsx
// Zeile eines gespeicherten Themas im Fragen-Archiv.

import React from 'react';
import { Trash2 } from 'lucide-react';
import type { ArchiveTopic } from '../../types/api';
import { getQuestionTypeLabel } from '../../constants/formConstants';
import { DocumentThumb } from '../shared';

interface ArchiveTopicCardProps {
  topic: ArchiveTopic;
  onSelect: (requestId: string) => void;
  formatDate: (dateString: string) => string;
  onDeleteClick?: (requestId: string) => void;
  deleteDisabled?: boolean;
}

export const ArchiveTopicCard: React.FC<ArchiveTopicCardProps> = ({
  topic,
  onSelect,
  formatDate,
  onDeleteClick,
  deleteDisabled = false,
}) => (
  <div className="archive-topic-card">
    <button
      type="button"
      className="archive-topic-open"
      aria-label={`Thema ${topic.topic} öffnen`}
      onClick={() => onSelect(topic.request_id)}
    />
    <DocumentThumb kind="questions" />
    <div className="archive-topic-content">
      <h2 className="archive-topic-title">{topic.topic}</h2>
      <div className="archive-topic-meta">
        <span>{topic.question_count} {topic.question_count === 1 ? 'Frage' : 'Fragen'}</span>
        <span>{topic.language.toUpperCase()}</span>
        {topic.types && topic.types.length > 0 && (
          <span>{topic.types.map(getQuestionTypeLabel).join(', ')}</span>
        )}
      </div>
    </div>
    <span className="archive-topic-date">{formatDate(topic.finalized_at)}</span>
    {onDeleteClick && (
      <button
        type="button"
        className="icon-button icon-button--danger"
        aria-label={`Thema ${topic.topic} löschen`}
        title="Löschen"
        disabled={deleteDisabled}
        onClick={() => onDeleteClick(topic.request_id)}
      >
        <Trash2 aria-hidden="true" />
      </button>
    )}
  </div>
);
