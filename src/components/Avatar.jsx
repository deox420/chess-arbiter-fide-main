import { cn } from '@/lib/cn';

/** Round avatar — initials on a tinted background, deterministic by hash. */
export function Avatar({ name = '', surname = '', size = 32, className, withdrawn = false }) {
  const initials = ((surname || ' ')[0] + (name || ' ')[0]).toUpperCase().trim();
  // Stable hue from name+surname
  const seed = (name + surname).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const tints = ['bg-primary-soft text-primary', 'bg-info-soft text-info', 'bg-warning-soft text-warning', 'bg-success-soft text-success'];
  const tint = tints[seed % tints.length];
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.4)) }}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium select-none',
        tint,
        withdrawn && 'opacity-50',
        className
      )}
    >
      {initials || '··'}
    </span>
  );
}
