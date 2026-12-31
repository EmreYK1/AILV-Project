// Farbpunkt einer Lehrveranstaltung. Der Name steht immer daneben.
export function CourseDot({ color }: { color?: number }) {
  return <span className={`course-dot${color ? ` course-color-${color}` : ''}`} aria-hidden="true" />;
}
