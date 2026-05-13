import { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Tiny info tooltip. Click or focus to toggle. */
export function Tip({ children, label = 'Explain', className }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className={cn('relative inline-block', className)}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={id}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center justify-center text-muted hover:text-text"
      >
        <HelpCircle size={14} />
      </button>
      {open && (
        <span
          role="tooltip"
          id={id}
          className="absolute z-10 left-1/2 -translate-x-1/2 mt-2 w-64 p-3 text-xs leading-relaxed bg-surface border border-border rounded-lg shadow-sm text-text"
        >
          {children}
        </span>
      )}
    </span>
  );
}
