export const getFrameClassName = (slideType: string): string =>
  slideType === 'title' || slideType === 'closing'
    ? `slides-preview__frame--${slideType}`
    : 'slides-preview__frame--content';
