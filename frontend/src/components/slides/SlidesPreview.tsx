import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { SlideDraft } from '../../types/slides';
import { useSlideFit } from '../../hooks/slides/useSlideFit';
import { SlideThumbnail } from './SlideThumbnail';

interface SlidesPreviewProps {
  slides: SlideDraft[];
  isEditing?: boolean;
  onSlideChange?: (index: number, updatedSlide: SlideDraft) => void;
}

const getFrameClassName = (slideType: string): string =>
  slideType === 'title' || slideType === 'closing'
    ? `slides-preview__frame--${slideType}`
    : 'slides-preview__frame--content';

export const SlidesPreview: React.FC<SlidesPreviewProps> = ({ slides, isEditing, onSlideChange }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  useEffect(
    function keepActiveThumbVisible() {
      const thumb = activeThumbRef.current;
      const filmstrip = thumb?.parentElement;
      if (!thumb || !filmstrip) return;
      // Kein scrollIntoView: das würde am Handy auch den Dialog verschieben.
      filmstrip.scrollTop = thumb.offsetTop - (filmstrip.clientHeight - thumb.offsetHeight) / 2;
      filmstrip.scrollLeft = thumb.offsetLeft - (filmstrip.clientWidth - thumb.offsetWidth) / 2;
    },
    [currentIndex]
  );

  useEffect(() => {
    if (slides.length === 0) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      // Deaktivieren der Tastatur-Navigation, wenn man tippt
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (event.key === 'ArrowLeft') {
        setCurrentIndex((index) => Math.max(index - 1, 0));
      }

      if (event.key === 'ArrowRight') {
        setCurrentIndex((index) => Math.min(index + 1, slides.length - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [slides.length]);

  const currentSlide = slides[currentIndex];
  const frameRef = useSlideFit<HTMLDivElement>(currentSlide, isEditing);

  if (slides.length === 0) {
    return null;
  }

  const isFirstSlide = currentIndex === 0;
  const isLastSlide = currentIndex === slides.length - 1;
  const isFreetext = typeof currentSlide.body_text === 'string';

  const handleTitleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onSlideChange?.(currentIndex, { ...currentSlide, title: e.target.value });
  };

  const handleBodyTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onSlideChange?.(currentIndex, { ...currentSlide, body_text: e.target.value });
  };

  const handleBulletChange = (idx: number, value: string) => {
    const newBullets = [...currentSlide.bullets];
    newBullets[idx] = value;
    onSlideChange?.(currentIndex, { ...currentSlide, bullets: newBullets });
  };

  const handleAddBullet = () => {
    const newBullets = [...currentSlide.bullets, 'Neuer Punkt'];
    onSlideChange?.(currentIndex, { ...currentSlide, bullets: newBullets });
  };

  const handleRemoveBullet = (idx: number) => {
    const newBullets = currentSlide.bullets.filter((_, i) => i !== idx);
    onSlideChange?.(currentIndex, { ...currentSlide, bullets: newBullets });
  };

  const handleExampleChange = (idx: number, value: string) => {
    const newExamples = [...(currentSlide.examples ?? [])];
    newExamples[idx] = value;
    onSlideChange?.(currentIndex, { ...currentSlide, examples: newExamples });
  };

  const handleRemoveExample = (idx: number) => {
    const newExamples = (currentSlide.examples ?? []).filter((_, i) => i !== idx);
    onSlideChange?.(currentIndex, { ...currentSlide, examples: newExamples });
  };

  return (
    <section className="slides-preview" aria-label="Folien-Vorschau">
      <div className="slides-preview__stage">
      <div
        key={currentIndex}
        ref={frameRef}
        className={`slides-preview__frame ${getFrameClassName(currentSlide.slide_type)} ${isEditing ? 'slides-preview__frame--editable' : ''}`}
        role="group"
        aria-roledescription="Folie"
        aria-label={`Folie ${currentIndex + 1} von ${slides.length}: ${currentSlide.title}`}
      >
        <div className="slides-preview__content">
          {isEditing ? (
            <textarea
              className="slides-preview__title slides-preview__input slides-preview__input--title"
              aria-label="Folientitel"
              value={currentSlide.title}
              onChange={handleTitleChange}
              rows={2}
            />
          ) : (
            <h2 className="slides-preview__title">{currentSlide.title}</h2>
          )}

          {isFreetext && (
            isEditing ? (
              <textarea
                className="slides-preview__input slides-preview__input--body"
                aria-label="Freitext"
                value={currentSlide.body_text ?? ''}
                onChange={handleBodyTextChange}
                rows={8}
              />
            ) : (
              <p className="slides-preview__body-text">{currentSlide.body_text}</p>
            )
          )}

          {!isFreetext && (
          <ul className="slides-preview__bullets">
            {currentSlide.bullets.map((bullet, idx) => (
              <li 
                className="slides-preview__bullet" 
                key={idx} 
              >
                <span className="slides-preview__bullet-marker" aria-hidden="true" />
                {isEditing ? (
                  <div className="slides-preview__bullet-edit-group">
                    <textarea
                      className="slides-preview__input slides-preview__input--bullet"
                      aria-label={`Punkt ${idx + 1}`}
                      value={bullet}
                      onChange={(e) => handleBulletChange(idx, e.target.value)}
                      rows={2}
                    />
                    <button 
                      type="button" 
                      className="icon-button icon-button--danger"
                      onClick={() => handleRemoveBullet(idx)}
                      title="Punkt löschen"
                      aria-label="Punkt löschen"
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <span>{bullet}</span>
                )}
              </li>
            ))}
            
            {isEditing && currentSlide.slide_type !== 'title' && (
              <li className="slides-preview__bullet slides-preview__bullet--add">
                <button 
                  type="button" 
                  className="slides-preview__add-btn"
                  onClick={handleAddBullet}
                >
                  <Plus size={18} aria-hidden="true" />
                  Punkt hinzufügen
                </button>
              </li>
            )}
          </ul>
          )}

          {(currentSlide.examples ?? []).length > 0 && (
            <ul className="slides-preview__examples" aria-label="Beispiele">
              {(currentSlide.examples ?? []).map((example, idx) => (
                <li className="slides-preview__example" key={idx}>
                  <span className="slides-preview__example-label" aria-hidden="true">Bsp.</span>
                  {isEditing ? (
                    <div className="slides-preview__bullet-edit-group">
                      <textarea
                        className="slides-preview__input slides-preview__input--bullet"
                        aria-label={`Beispiel ${idx + 1}`}
                        value={example}
                        onChange={(e) => handleExampleChange(idx, e.target.value)}
                        rows={2}
                      />
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        onClick={() => handleRemoveExample(idx)}
                        title="Beispiel löschen"
                        aria-label="Beispiel löschen"
                      >
                        <X aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <span>{example}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        
        <div className="slides-preview__footer" aria-hidden="true">
          <span className="slides-preview__footer-brand">AI-LV Assistant</span>
          <span className="slides-preview__footer-number">{String(currentIndex + 1).padStart(2, '0')}</span>
        </div>
      </div>

      <div className="slides-preview__nav">
        <button
          className="secondary-button"
          type="button"
          disabled={isFirstSlide}
          onClick={() => setCurrentIndex(currentIndex - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          Zurück
        </button>
        <p className="slides-preview__counter">
          Folie {currentIndex + 1} von {slides.length}
        </p>
        <button
          className="secondary-button"
          type="button"
          disabled={isLastSlide}
          onClick={() => setCurrentIndex(currentIndex + 1)}
        >
          Weiter
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      </div>

      <nav className="slides-preview__filmstrip" aria-label="Folienübersicht">
        {slides.map((slide, index) => (
          <button
            key={slide.position}
            ref={index === currentIndex ? activeThumbRef : undefined}
            type="button"
            className="slides-preview__thumb-button"
            onClick={() => setCurrentIndex(index)}
            aria-label={`Zu Folie ${index + 1} springen`}
            aria-current={index === currentIndex ? 'true' : undefined}
          >
            <span className="slides-preview__thumb-number" aria-hidden="true">{index + 1}</span>
            <SlideThumbnail slide={slide} frameClassName={getFrameClassName(slide.slide_type)} />
          </button>
        ))}
      </nav>
    </section>
  );
};
