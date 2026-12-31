import { Link } from 'react-router-dom';
import { ChevronRight, FilePlus2, Presentation } from 'lucide-react';
import { MAX_SLIDE_COUNT, MIN_SLIDE_COUNT } from '../../constants/formConstants';

export function StartActions() {
  return (
    <div className="home-actions">
      <Link to="/generate" className="home-action home-action--primary">
        <FilePlus2 aria-hidden="true" />
        <span>
          <span className="home-action-title">Fragen generieren</span>
          <span className="home-action-description">
            Single Choice, Multiple Response, Kurzantwort, Wahr/Falsch
          </span>
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>
      <Link to="/slides/generate" className="home-action">
        <Presentation aria-hidden="true" />
        <span>
          <span className="home-action-title">Folien generieren</span>
          <span className="home-action-description">
            {MIN_SLIDE_COUNT} bis {MAX_SLIDE_COUNT} Folien, als PowerPoint exportierbar
          </span>
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>
    </div>
  );
}
