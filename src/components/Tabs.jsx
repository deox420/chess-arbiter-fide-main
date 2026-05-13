import { cn } from '@/lib/cn';

export function Tabs({ value, onChange, items, className }) {
  return (
    <div role="tablist" className={cn('flex flex-wrap gap-1 border-b border-border', className)}>
      {items.map((it) => {
        const active = value === it.value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(it.value)}
            className={cn(
              'px-3 py-2 text-sm rounded-t-md -mb-px border-b-2 transition-colors',
              active
                ? 'border-primary text-text font-medium'
                : 'border-transparent text-muted hover:text-text'
            )}
          >
            {it.label}
            {it.count != null && (
              <span className="ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs rounded-full bg-surface-2 text-muted">
                {it.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
