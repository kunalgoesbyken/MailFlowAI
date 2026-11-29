import { SHOTS, shotSrc, type ShotName } from './content';

const PHONE_MEDIA = '(max-width: 40rem)';

export function Shot({ name, priority = false }: { name: ShotName; priority?: boolean }) {
  const { alt, desktop, phone } = SHOTS[name];
  return (
    <picture>
      <source media={PHONE_MEDIA} srcSet={shotSrc(name, true)} width={phone.width} height={phone.height} />
      <img
        src={shotSrc(name, false)}
        alt={alt}
        width={desktop.width}
        height={desktop.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </picture>
  );
}
