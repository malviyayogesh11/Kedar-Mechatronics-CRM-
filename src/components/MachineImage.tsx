import { useState } from 'react';
import { Cog } from 'lucide-react';
import type { MachineImageKey } from '../types/models';
import { resolveMachineImage } from '../lib/format';

interface MachineImageProps {
  imageKey: MachineImageKey;
  imageUrl?: string;
  alt: string;
  className?: string;
}

export function MachineImage({ imageKey, imageUrl, alt, className = '' }: MachineImageProps) {
  const [failed, setFailed] = useState(false);
  const src = resolveMachineImage(imageKey, imageUrl);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Cog className="w-10 h-10 mb-2 text-slate-400" strokeWidth={1.5} />
        <span className="text-xs font-medium text-center text-slate-600 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
