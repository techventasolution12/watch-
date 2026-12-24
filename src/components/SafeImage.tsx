import { useEffect, useState } from 'react';
import { Watch } from 'lucide-react';
import { buildCloudinarySrcSet, optimizeCloudinaryImageUrl } from '../utils/mediaOptimize';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  maxWidth?: number;
  sizes?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-[#F2F1EE]',
  loading = 'lazy',
  fetchPriority = 'auto',
  maxWidth = 900,
  sizes,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const trimmed = src.trim();
  const optimizedSrc = trimmed ? optimizeCloudinaryImageUrl(trimmed, maxWidth) : '';
  const srcSet = trimmed
    ? buildCloudinarySrcSet(trimmed, maxWidth <= 320 ? [160, 320] : [480, 800, 1200])
    : undefined;

  // Reset failure/load state whenever src changes so newly updated URLs render immediately.
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [optimizedSrc]);

  const showFallback = !optimizedSrc || failed;

  return (
    <div className={containerClassName}>
      {!showFallback ? (
        <img
          src={optimizedSrc}
          srcSet={srcSet}
          sizes={srcSet ? sizes || '(max-width: 768px) 100vw, 60vw' : undefined}
          alt={alt}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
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
