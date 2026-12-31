// src/utils/archiveUrl.ts
// Links ins Archiv: mit vorausgewählter Lehrveranstaltung oder direkt zu einer Sammlung.
// Erzeugen und Lesen der Query-Parameter stehen hier zusammen, damit beide Seiten übereinstimmen.

export const ARCHIVE_COURSE_PARAM = 'course';
const ARCHIVE_COLLECTION_PARAM = 'collection';

export function buildArchiveCourseUrl(courseId: string): string {
  const params = new URLSearchParams({ [ARCHIVE_COURSE_PARAM]: courseId });
  return `/archive?${params.toString()}`;
}

export function readArchiveCourseIds(searchParams: URLSearchParams): string[] {
  return searchParams.getAll(ARCHIVE_COURSE_PARAM).filter(Boolean);
}

export function buildArchiveCollectionUrl(requestId: string): string {
  const params = new URLSearchParams({ [ARCHIVE_COLLECTION_PARAM]: requestId });
  return `/archive?${params.toString()}`;
}

export function readArchiveCollectionId(searchParams: URLSearchParams): string | null {
  return searchParams.get(ARCHIVE_COLLECTION_PARAM);
}
