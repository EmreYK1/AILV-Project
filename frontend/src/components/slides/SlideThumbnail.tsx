import { useSlideFit } from '../../hooks/slides/useSlideFit';
import type { SlideDraft } from '../../types/slides';

interface SlideThumbnailProps {
  slide: SlideDraft;
  frameClassName: string;
}

// Verkleinerte Folie für die Folienleiste; nur <span>, weil sie in einem Button liegt.
export function SlideThumbnail({ slide, frameClassName }: SlideThumbnailProps) {
  const frameRef = useSlideFit<HTMLSpanElement>(slide);

  return (
    <span className="slides-preview__thumb" aria-hidden="true">
      <span ref={frameRef} className={`slides-preview__frame ${frameClassName}`}>
        <span className="slides-preview__content">
          <span className="slides-preview__title">{slide.title}</span>
          {typeof slide.body_text === 'string' ? (
            <span className="slides-preview__body-text">{slide.body_text}</span>
          ) : (
            <span className="slides-preview__bullets">
              {slide.bullets.map((bullet, index) => (
                <span className="slides-preview__bullet" key={index}>
                  <span className="slides-preview__bullet-marker" />
                  <span>{bullet}</span>
                </span>
              ))}
            </span>
          )}
          {slide.examples.map((example, index) => (
            <span className="slides-preview__example" key={index}>
              <span className="slides-preview__example-label">Bsp.</span>
              <span>{example}</span>
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
