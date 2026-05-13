import Logo from './Logo.jsx';
import { cn } from '@/lib/cn';

export function EmptyState({ title, body, action, className }) {
  return (
    <div className={cn('relative overflow-hidden text-center py-12 px-6', className)}>
      <div aria-hidden className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.07]">
        <Logo size={220} />
      </div>
      <div className="relative">
        <h3 className="text-lg font-medium text-text">{title}</h3>
        {body && <p className="text-sm text-muted mt-1 max-w-md mx-auto">{body}</p>}
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}
