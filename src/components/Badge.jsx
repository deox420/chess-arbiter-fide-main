import { cn } from '@/lib/cn';

const TONE = {
  neutral: 'bg-surface-2 text-text border-border',
  primary: 'bg-primary-soft text-primary border-primary/20',
  success: 'bg-success-soft text-success border-success/20',
  warning: 'bg-warning-soft text-warning border-warning/20',
  danger:  'bg-danger-soft text-danger border-danger/20',
  info:    'bg-info-soft text-info border-info/20',
};

export function Badge({ tone = 'neutral', className, children }) {
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full border', TONE[tone], className)}>
      {children}
    </span>
  );
}
