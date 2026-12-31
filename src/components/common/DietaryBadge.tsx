import type { DietaryType } from '@/types';
import { cn } from '@/utils/cn';

export function DietaryBadge({
  type,
  showLabel = false,
}: {
  type: DietaryType;
  showLabel?: boolean;
}) {
  const isVeg = type === 'veg' || type === 'vegan';
  const isEgg = type === 'egg';
  const label =
    type === 'vegan'
      ? 'Vegan'
      : type === 'veg'
        ? 'Vegetarian'
        : type === 'egg'
          ? 'Egg'
          : 'Non-Vegetarian';

  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span
        className={cn(
          'inline-flex h-4 w-4 items-center justify-center rounded-[3px] border',
          isVeg
            ? 'border-emerald-700'
            : isEgg
              ? 'border-amber-600'
              : 'border-red-700'
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            isVeg ? 'bg-emerald-700' : isEgg ? 'bg-amber-600' : 'bg-red-700'
          )}
        />
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-[#57534E]">{label}</span>
      )}
    </span>
  );
}
