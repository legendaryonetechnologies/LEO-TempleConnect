import React, { useState } from 'react';
import { BRAND } from '../lib/constants';
import { cn } from '../lib/utils';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className, size = 'md' }) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-7 w-7 text-xs' : size === 'lg' ? 'h-11 w-11 text-base' : 'h-9 w-9 text-sm';

  if (failed) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-lg bg-[#6B1D2C] font-serif font-bold tracking-tight text-[#FFF8ED] ring-1 ring-[#D97706]/50',
          dims,
          className
        )}
        aria-label={BRAND.company}
      >
        LO
      </div>
    );
  }

  return (
    <img
      src={BRAND.logoUrl}
      alt={BRAND.company}
      onError={() => setFailed(true)}
      className={cn('shrink-0 rounded-lg object-contain bg-white/95 p-0.5 ring-1 ring-[#D97706]/30', dims, className)}
    />
  );
};
