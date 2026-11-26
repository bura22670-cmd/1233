import { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export function CoverArt({ src, alt, className = '', iconSize = 24 }: CoverArtProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-[#23262E] via-[#181A20] to-[#111216] text-[#9A9CA3] ${className}`}
      >
        <Disc3 size={iconSize} strokeWidth={1.5} className="opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#181A20] ${className}`}
    />
  );
}
