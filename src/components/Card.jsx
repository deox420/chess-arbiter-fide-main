import { cn } from '@/lib/cn';

export function Card({ className, children, as: As = 'div', ...rest }) {
  return (
    <As
      className={cn('bg-surface border border-border rounded-xl p-6', className)}
      {...rest}
    >
      {children}
    </As>
  );
}

export function CardHeader({ className, children, title, subtitle, action }) {
  if (title || subtitle || action) {
    return (
      <div className={cn('flex items-start justify-between gap-4 mb-4', className)}>
        <div>
          {title && <h2 className="text-xl text-text">{title}</h2>}
          {subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    );
  }
  return <div className={cn('mb-4', className)}>{children}</div>;
}
