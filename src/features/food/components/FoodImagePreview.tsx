import { useEffect, useState } from 'react';
import { ImageOff, Utensils } from 'lucide-react';
import { cn } from '@/utils/cn';

interface FoodImagePreviewProps {
  src?: string;
  alt: string;
  className?: string;
}

export function FoodImagePreview({ src, alt, className }: FoodImagePreviewProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !src.trim() || failed) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D6D3D1] bg-[#FAF8F5] text-[#78716C]',
          className
        )}
      >
        {failed ? <ImageOff className="h-5 w-5" /> : <Utensils className="h-5 w-5" />}
        <span className="mt-1 text-[10px]">
          {failed ? 'Invalid image URL' : 'No image URL'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={cn('rounded-lg border border-[#E7E5E4] object-cover bg-[#FAF8F5]', className)}
    />
  );
}
