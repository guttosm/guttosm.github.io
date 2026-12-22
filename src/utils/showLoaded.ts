import type { SyntheticEvent } from 'react';

/** For an image's onLoad: marks it, so that it can fade in (base.css) instead of popping up when it arrives. */
export const showLoaded = ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
  currentTarget.dataset.loaded = '';
};
