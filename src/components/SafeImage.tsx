import { useEffect, useRef, useState } from 'react';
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
  fitMode?: 'cover' | 'contain' | 'smart';
  aspectHint?: number;
  noContainPadding?: boolean;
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
  fitMode = 'cover',
  aspectHint = 4 / 3,
  noContainPadding = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [useContain, setUseContain] = useState(fitMode === 'contain');
  const imgRef = useRef<HTMLImageElement | null>(null);

  const trimmed = src.trim();
  const optimizedSrc = trimmed ? optimizeCloudinaryImageUrl(trimmed, maxWidth) : '';
  const srcSet = trimmed
    ? buildCloudinarySrcSet(trimmed, maxWidth <= 320 ? [160, 320] : [480, 800, 1200])
    : undefined;

  const evaluateFit = (el: HTMLImageElement | null) => {
    if (fitMode === 'contain') {
      setUseContain(true);
      return;
    }
    if (fitMode === 'cover' || !el || !el.naturalWidth || !el.naturalHeight) {
      setUseContain(false);
      return;
    }
    const naturalRatio = el.naturalWidth / el.naturalHeight;
    const containerRatio =
      el.parentElement && el.parentElement.clientWidth > 0 && el.parentElement.clientHeight > 0
        ? el.parentElement.clientWidth / el.parentElement.clientHeight
        : aspectHint;
    const mismatch = Math.max(naturalRatio / containerRatio, containerRatio / naturalRatio);
    setUseContain(mismatch > 1.28);
  };

  // Reset failure/load state whenever src changes, and immediately show cached images.
  useEffect(() => {
    setFailed(false);
    setUseContain(fitMode === 'contain');
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        evaluateFit(el);
        setLoaded(true);
      } else {
        setFailed(true);
      }
      return;
    }
    setLoaded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optimizedSrc, fitMode]);

  const showFallback = !optimizedSrc || failed;
  const effectiveClass = useContain
    ? `${className.replace(/\bobject-cover\b/g, '').trim()} object-contain${noContainPadding ? '' : ' p-1.5'}`
    : className;

  return (
    <div className={containerClassName}>
      {!showFallback ? (
        <img
          key={optimizedSrc}
          ref={imgRef}
          src={optimizedSrc}
          srcSet={srcSet}
          sizes={srcSet ? sizes || '(max-width: 768px) 100vw, 60vw' : undefined}
          alt={alt}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            evaluateFit(e.currentTarget);
            setLoaded(true);
          }}
          onError={() => setFailed(true)}
          className={`${effectiveClass} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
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
