// src/components/slides/SlidesDeckCard.tsx
// Zeile eines gespeicherten Foliendecks im Folien-Archiv.

import React from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import type { DeckListItem } from '../../types/slides';
import { DraggableRow } from '../archive/DraggableRow';
import { DocumentThumb } from '../shared';

interface SlidesDeckCardProps {
  deck: DeckListItem;
  formatDate: (dateString: string) => string;
  onDeleteClick?: (deckId: string) => void;
  deleteDisabled?: boolean;
  onRenameClick?: (deckId: string, title: string) => void;
  onDragStart?: (deckId: string) => void;
  onDragEnd?: () => void;
  courseNames?: string[];
  courseColor?: number;
}

export const SlidesDeckCard: React.FC<SlidesDeckCardProps> = ({
  deck,
  formatDate,
  onDeleteClick,
  deleteDisabled = false,
  onRenameClick,
  onDragStart,
  onDragEnd,
  courseNames = [],
  courseColor,
}) => (
  <DraggableRow
    name={deck.name}
    onDragStart={onDragStart && (() => onDragStart(deck.id))}
    onDragEnd={onDragEnd}
  >
    <Link
      to={`/slides/archive/${deck.id}`}
      className="archive-topic-open"
      aria-label={`Foliendeck ${deck.name} ansehen`}
    />
    <DocumentThumb kind="slides" courseColor={courseColor} />
    <div className="archive-topic-content">
      <h2 className="archive-topic-title">{deck.name}</h2>
      <div className="archive-topic-meta">
        <span>{deck.slide_count} {deck.slide_count === 1 ? 'Folie' : 'Folien'}</span>
        <span>{courseNames.length > 0 ? courseNames.join(', ') : 'Allgemein'}</span>
      </div>
    </div>
    {deck.created_at && <span className="archive-topic-date">{formatDate(deck.created_at)}</span>}
    {onRenameClick && (
      <button
        type="button"
        className="icon-button"
        aria-label={`Deck ${deck.name} umbenennen`}
        title="Titel ändern"
        onClick={() => onRenameClick(deck.id, deck.name)}
      >
        <Pencil aria-hidden="true" />
      </button>
    )}
    {onDeleteClick && (
      <button
        type="button"
        className="icon-button icon-button--danger"
        aria-label={`Deck ${deck.name} löschen`}
        title="Löschen"
        disabled={deleteDisabled}
        onClick={() => onDeleteClick(deck.id)}
      >
        <Trash2 aria-hidden="true" />
      </button>
    )}
  </DraggableRow>
);
