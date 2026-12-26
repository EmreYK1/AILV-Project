// Daten der Startseite: zuletzt gespeicherte Fragen und Folien sowie die eigenen LVs.
import { useEffect, useState } from 'react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { listCourses } from '../../services/coursesApi';
import { getArchiveTopics } from '../../services/questionsApi';
import { listDecks } from '../../services/slidesApi';
import type { ArchiveTopic } from '../../types/api';
import type { Course } from '../../types/courses';
import type { DeckListItem } from '../../types/slides';
import { buildArchiveCollectionUrl } from '../../utils/archiveUrl';
import { sortCoursesByName } from '../courses/useCourses';

const RECENT_ENTRY_COUNT = 5;

export interface RecentEntry {
  id: string;
  kind: 'questions' | 'slides';
  title: string;
  count: number;
  savedAt: string;
  url: string;
  courseIds: string[];
}

function mergeRecentEntries(topics: ArchiveTopic[], decks: DeckListItem[]): RecentEntry[] {
  const questionEntries = topics.map((topic): RecentEntry => ({
    id: topic.request_id,
    kind: 'questions',
    title: topic.topic,
    count: topic.question_count,
    savedAt: topic.finalized_at,
    url: buildArchiveCollectionUrl(topic.request_id),
    courseIds: [],
  }));
  const slideEntries = decks.map((deck): RecentEntry => ({
    id: deck.id,
    kind: 'slides',
    title: deck.name,
    count: deck.slide_count,
    savedAt: deck.created_at ?? '',
    url: `/slides/archive/${deck.id}`,
    courseIds: deck.course_ids ?? [],
  }));

  return [...questionEntries, ...slideEntries]
    .sort((a, b) => (Date.parse(b.savedAt) || 0) - (Date.parse(a.savedAt) || 0))
    .slice(0, RECENT_ENTRY_COUNT);
}

export function useHomeOverview() {
  const [recentEntries, setRecentEntries] = useState<RecentEntry[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadOverview(): Promise<void> {
      try {
        const [archive, slides, loadedCourses] = await Promise.all([
          getArchiveTopics(),
          listDecks(),
          listCourses(),
        ]);
        if (cancelled) return;
        setRecentEntries(mergeRecentEntries(archive.topics, slides.decks));
        setCourses(sortCoursesByName(loadedCourses));
      } catch (err) {
        if (!cancelled) setError(getUserFriendlyMessage(err));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadOverview();
    return () => {
      cancelled = true;
    };
  }, []);

  return { recentEntries, courses, isLoading, error };
}
