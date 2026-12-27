// src/components/archive/DuplicateBadge.tsx
// Kennzeichnet einen Entwurf, der einer anderen Frage stark ähnelt.

import React from 'react';
import type { DuplicateOf } from '../../types/collectionExtension';

const DUPLICATE_LABELS: Record<DuplicateOf['kind'], string> = {
  existing: 'bereits in Sammlung',
  original: 'wie Originalfrage',
  draft: 'wie anderer Entwurf',
};

export const DuplicateBadge: React.FC<{ kind: DuplicateOf['kind'] }> = ({ kind }) => (
  <span className="draft-preview__duplicate-badge" role="status">
    Mögliches Duplikat ({DUPLICATE_LABELS[kind]})
  </span>
);
