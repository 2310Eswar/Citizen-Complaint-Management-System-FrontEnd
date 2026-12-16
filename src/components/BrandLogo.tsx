import React from 'react';

export interface BrandLogoProps {
  className?: string;
  alt?: string;
  decorative?: boolean;
}

/**
 * Official CivicCare puzzle-shield cityscape emblem logo.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'h-9 w-9 sm:h-10 sm:w-10',
  alt = '',
  decorative = true,
}) => (
  <img
    src="/assets/civiccare-logo.png"
    alt={alt}
    aria-hidden={decorative || undefined}
    className={`shrink-0 select-none object-contain ${className}`}
    decoding="async"
  />
);

export default BrandLogo;
