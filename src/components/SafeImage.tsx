import { useEffect, useState } from 'react';
import { Watch } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-[#F2F1EE]',
  loading = 'lazy',
  fetchPriority = 'auto',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  // Reset failure state whenever src changes so newly updated URLs retry rendering immediately.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmed = src.trim();
  const showFallback = !trimmed || failed;

  return (
    <div className={containerClassName}>
      {!showFallback ? (
        <img
          src={trimmed}
          alt={alt}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={className}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#1A1A18] px-6 text-center text-[#D8D4CC]"
        >
          <Watch className="h-8 w-8 stroke-[1.25] opacity-70" aria-hidden="true" />
          <span className="max-w-[22ch] text-xs tracking-wide opacity-80">{alt}</span>
        </div>
      )}
    </div>
  );
}
