import React from 'react';
import { Star } from 'lucide-react';
import { cn } from '../../lib/utils';

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
  className?: string;
}

const sizes = { sm: 'w-3.5 h-3.5', md: 'w-5 h-5', lg: 'w-7 h-7' };

export function StarRating({ value, onChange, size = 'md', showValue, className }: StarRatingProps) {
  const [hover, setHover] = React.useState(0);
  const interactive = !!onChange;
  const display = hover || value;

  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      {[1, 2, 3, 4, 5].map(star => {
        const filled = display >= star;
        const half = !filled && display >= star - 0.5;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => onChange?.(star)}
            onMouseEnter={() => interactive && setHover(star)}
            onMouseLeave={() => interactive && setHover(0)}
            className={cn(
              'transition-colors',
              interactive ? 'cursor-pointer' : 'cursor-default',
              interactive && 'hover:scale-110'
            )}
            aria-label={`${star} из 5`}
          >
            <Star
              className={cn(
                sizes[size],
                filled || half ? 'text-[#d4a853] fill-[#d4a853]' : 'text-[#cbd5e1] fill-transparent'
              )}
            />
          </button>
        );
      })}
      {showValue && value > 0 && (
        <span className="ml-1 text-sm font-bold text-[#0f1729]">{value.toFixed(1)}</span>
      )}
    </div>
  );
}
