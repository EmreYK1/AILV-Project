import { useSlideFit } from '../../hooks/slides/useSlideFit';
import type { SlideDraft } from '../../types/slides';
import { SlideContent } from './SlideContent';

interface SlideThumbnailProps {
  slide: SlideDraft;
  frameClassName: string;
}

export function SlideThumbnail({ slide, frameClassName }: SlideThumbnailProps) {
  const frameRef = useSlideFit<HTMLDivElement>(slide);

  return (
    <div className="slides-preview__thumb" aria-hidden="true">
      <div ref={frameRef} className={`slides-preview__frame ${frameClassName}`}>
        <SlideContent slide={slide} />
      </div>
    </div>
  );
}
