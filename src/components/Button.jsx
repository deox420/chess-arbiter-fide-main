import { cn } from '@/lib/cn';

const VARIANTS = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover border border-transparent font-semibold',
  secondary: 'bg-surface text-text border border-border hover:bg-surface-2',
  ghost: 'bg-transparent text-text hover:bg-surface-2 border border-transparent',
  danger: 'bg-danger text-white hover:bg-danger/90 border border-transparent',
  link: 'bg-transparent text-primary hover:underline border border-transparent px-0 py-0',
};
const SIZES = {
  sm: 'px-3 py-1.5 text-sm rounded',
  md: 'px-4 py-2 text-sm rounded',
  lg: 'px-5 py-2.5 text-base rounded-lg',
};

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', children, ...rest }) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:pointer-events-none',
        VARIANTS[variant],
        size === 'link' ? '' : SIZES[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
