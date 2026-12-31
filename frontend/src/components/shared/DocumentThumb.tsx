// Kleines Bild vor einem Listeneintrag: Prüfungsbogen für Fragen, Folie für Foliendecks.
interface DocumentThumbProps {
  kind: 'questions' | 'slides';
  courseColor?: number;
}

export function DocumentThumb({ kind, courseColor }: DocumentThumbProps) {
  const colorClass = courseColor ? ` course-color-${courseColor}` : '';
  return (
    <span className="document-thumb" aria-hidden="true">
      <span className={`document-thumb__page document-thumb__page--${kind}${colorClass}`}>
        <span />
        <span />
        <span />
      </span>
    </span>
  );
}
