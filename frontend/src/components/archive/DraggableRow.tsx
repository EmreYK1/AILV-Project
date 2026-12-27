// src/components/archive/DraggableRow.tsx
// Zeile in einem Archiv, die sich auf eine Lehrveranstaltung im Filter ziehen lässt.

import React from 'react';
import { GripVertical } from 'lucide-react';

interface DraggableRowProps {
  name: string;
  onDragStart?: () => void; // ohne Angabe lässt sich die Zeile nicht ziehen
  onDragEnd?: () => void;
  children: React.ReactNode;
}

export const DraggableRow: React.FC<DraggableRowProps> = ({ name, onDragStart, onDragEnd, children }) => {
  function handleDragStart(event: React.DragEvent<HTMLDivElement>): void {
    // Sonst zeigt der Browser nur die unsichtbare Klickfläche und zieht ihren Link.
    event.dataTransfer.setDragImage(event.currentTarget, 24, 24);
    event.dataTransfer.setData('text/plain', name);
    onDragStart?.();
  }

  if (!onDragStart) return <div className="archive-topic-card">{children}</div>;

  return (
    <div className="archive-topic-card" draggable onDragStart={handleDragStart} onDragEnd={onDragEnd}>
      <span className="archive-topic-grip" title="Auf eine Lehrveranstaltung ziehen">
        <GripVertical aria-hidden="true" />
      </span>
      {children}
    </div>
  );
};
