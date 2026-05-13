import { cn } from '@/lib/cn';

/**
 * <Logo /> — the chess knight mark.
 *   variant="mark"   → standalone silhouette (default)
 *   variant="circle" → mark inside a thin circular border
 * The PNG is pure black on transparent. CSS auto-inverts under .dark.
 */
export default function Logo({ variant = 'mark', size = 32, className, alt = 'ChessArbiter', forceInvert = false, ...rest }) {
  const src = variant === 'circle' ? '/brand/logo-circle.png' : '/brand/logo.png';
  return (
    <span className={cn('logo-mark', className)} data-invert={forceInvert || undefined} {...rest}>
      <img src={src} alt={alt} width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} />
    </span>
  );
}
