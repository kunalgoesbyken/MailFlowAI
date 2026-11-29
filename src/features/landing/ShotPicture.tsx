import { shotOf, shotSrc, type ShotId } from './shots';

const PHONE_MEDIA = '(max-width: 40rem)';
const DARK_MEDIA = '(prefers-color-scheme: dark)';

type ShotPictureProps = { desktop: ShotId; phone?: ShotId; priority?: boolean };

export function ShotPicture({ desktop, phone, priority = false }: ShotPictureProps) {
  const { alt, crop } = shotOf(desktop);
  return (
    <picture>
      {phone && <source media={`${PHONE_MEDIA} and ${DARK_MEDIA}`} srcSet={shotSrc(phone, 'dark')} />}
      {phone && <source media={PHONE_MEDIA} srcSet={shotSrc(phone, 'light')} />}
      <source media={DARK_MEDIA} srcSet={shotSrc(desktop, 'dark')} />
      <img
        src={shotSrc(desktop, 'light')}
        alt={alt}
        width={crop.width}
        height={crop.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'low'}
        decoding="async"
      />
    </picture>
  );
}
