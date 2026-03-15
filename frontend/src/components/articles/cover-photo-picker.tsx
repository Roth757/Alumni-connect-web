'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { normalizeImageSrc } from '@/lib/image-src';
import { cn } from '@/lib/utils';

type CoverPhotoPickerProps = {
  coverImageUrl?: string | null;
  isUploading?: boolean;
  onUpload: (_file: File | null) => void;
  onRemove: () => void;
  readOnly?: boolean;
};

export function CoverPhotoPicker({
  coverImageUrl,
  isUploading = false,
  onUpload,
  onRemove,
  readOnly = false,
}: CoverPhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSelect = () => {
    if (readOnly) {
      return;
    }
    inputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      return;
    }
    onUpload(file);
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLElement>) => {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    const file = event.dataTransfer.files?.[0] || null;
    if (file) {
      onUpload(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {!coverImageUrl ? (
        <button
          type="button"
          onClick={handleSelect}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
          disabled={isUploading || readOnly}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/40 px-6 py-10 text-sm text-muted-foreground transition',
            !readOnly && 'hover:border-primary-300 hover:bg-primary-50/40'
          )}
        >
          <ImagePlus className="h-6 w-6" />
          <span className="text-sm font-semibold text-foreground">
            {isUploading ? 'Uploading...' : 'Add a cover photo'}
          </span>
          <span className="text-xs text-muted-foreground">
            Drag and drop or click to upload
          </span>
        </button>
      ) : (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-2xl bg-muted">
            <div className="relative aspect-[16/9]">
              <Image
                src={normalizeImageSrc(coverImageUrl)}
                alt="Cover image"
                fill
                sizes="(max-width: 768px) 100vw, 720px"
                className="object-cover"
              />
            </div>
            {!readOnly ? (
              <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSelect}
                  disabled={isUploading}
                  className="rounded-full bg-white/85 text-slate-700 hover:bg-white"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Change
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRemove}
                  className="rounded-full bg-white/80 text-slate-700 hover:bg-white"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
