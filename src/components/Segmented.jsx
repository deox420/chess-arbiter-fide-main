import { cn } from '@/lib/cn';

/**
 * Accessible radio-group styled as a segmented control. Used for the
 * pairings result selector (1-0 / ½-½ / 0-1).
 */
export function Segmented({ value, onChange, options, ariaLabel, size = 'md', className }) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center bg-surface-2 border border-border rounded-md p-0.5',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'min-w-[44px] text-center rounded-sm transition-colors',
              size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              active
                ? 'bg-surface text-text shadow-sm font-medium'
                : 'text-muted hover:text-text'
            )}
            title={opt.title || opt.label}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
