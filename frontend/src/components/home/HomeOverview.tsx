// Startseite nach dem Login: neu beginnen oder an Gespeichertem weiterarbeiten.
import { Link } from 'react-router-dom';
import { useHomeOverview, type RecentEntry } from '../../hooks/home/useHomeOverview';
import { buildArchiveCourseUrl } from '../../utils/archiveUrl';
import { getCourseColors } from '../../utils/courseColor';
import { formatDateToGerman } from '../../utils/dateUtils';
import { CourseDot, DocumentThumb, ErrorBanner } from '../shared';
import { StartActions } from './StartActions';

function formatEntryCount({ kind, count }: RecentEntry): string {
  if (kind === 'questions') return `${count} ${count === 1 ? 'Frage' : 'Fragen'}`;
  return `${count} ${count === 1 ? 'Folie' : 'Folien'}`;
}

export function HomeOverview() {
  const { recentEntries, courses, isLoading, error } = useHomeOverview();
  const courseColors = getCourseColors(courses);

  return (
    <div className="page">
      <h1 className="page-title">Was möchten Sie vorbereiten?</h1>
      <StartActions />
      <ErrorBanner message={error} />

      {isLoading && (
        <div className="archive-loading-state" role="status">
          <span className="archive-loading-spinner" aria-hidden="true" />
          <p>Übersicht wird geladen …</p>
        </div>
      )}

      {!isLoading && !error && (
        <div className="home-overview">
          <section className="home-section" aria-labelledby="home-recent-title">
            <h2 id="home-recent-title" className="home-section-title">Zuletzt gespeichert</h2>
            {recentEntries.length === 0 ? (
              <p className="archive-group-empty">
                Hier erscheinen Ihre Fragen und Folien, sobald Sie den ersten Entwurf speichern.
              </p>
            ) : (
              <ul className="home-list">
                {recentEntries.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`}>
                    <Link to={entry.url} className="home-list-item">
                      <DocumentThumb kind={entry.kind} courseColor={courseColors.get(entry.courseIds[0])} />
                      <span className="home-list-text">
                        <span className="home-list-title">{entry.title}</span>
                        <span className="home-list-meta">
                          <span>{formatEntryCount(entry)}</span>
                          {entry.savedAt && <span>{formatDateToGerman(entry.savedAt)}</span>}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="home-section" aria-labelledby="home-courses-title">
            <div className="home-section-head">
              <h2 id="home-courses-title" className="home-section-title">Lehrveranstaltungen</h2>
              <Link to="/courses">Verwalten</Link>
            </div>
            {courses.length === 0 ? (
              <p className="archive-group-empty">
                Legen Sie Lehrveranstaltungen an, um Fragen und Folien zu ordnen.
              </p>
            ) : (
              <ul className="home-list">
                {courses.map((course) => (
                  <li key={course.id}>
                    <Link to={buildArchiveCourseUrl(course.id)} className="home-list-item">
                      <CourseDot color={courseColors.get(course.id)} />
                      <span className="home-list-title">{course.name}</span>
                      <span className="home-list-count">
                        {course.question_count} {course.question_count === 1 ? 'Frage' : 'Fragen'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
