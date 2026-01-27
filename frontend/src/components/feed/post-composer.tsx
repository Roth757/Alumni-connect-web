import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Image as ImageIcon, PenSquare, Video, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { PostMediaGrid } from '@/components/feed/post-media-grid';
import { uploadMedia } from '@/lib/feed';

type PostComposerProps = {
  onCreatePost: (payload: {
    text?: string;
    visibility?: 'public' | 'alumni' | 'private';
    media?: Array<{
      type: 'image' | 'video';
      url: string;
      width?: number | null;
      height?: number | null;
    }>;
  }) => Promise<{ ok: boolean; error?: string }>;
};

export function PostComposer({ onCreatePost }: PostComposerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'alumni' | 'private'>(
    'alumni'
  );
  const [media, setMedia] = useState<
    Array<{
      id: string;
      type: 'image' | 'video';
      url: string;
    }>
  >([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [link, setLink] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setText('');
    setVisibility('alumni');
    setMedia([]);
    setErrorMessage('');
    setLink('');
  };

  const handleClose = () => {
    setIsOpen(false);
    resetForm();
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    setErrorMessage('');
    const selected = Array.from(files);
    const remainingSlots = Math.max(6 - media.length, 0);
    const nextFiles = selected.slice(0, remainingSlots);
    if (nextFiles.length < selected.length) {
      setErrorMessage('You can attach up to 6 media files.');
    }
    if (nextFiles.length === 0) {
      return;
    }

    setIsUploading(true);
    try {
      const uploads = await Promise.all(
        nextFiles.map(async (file) => {
          const result = await uploadMedia(file);
          return {
            id: `${file.name}-${Date.now()}`,
            type: file.type.startsWith('video') ? 'video' : 'image',
            url: result.url,
          };
        })
      );
      setMedia((prev) => [...prev, ...uploads]);
    } catch (error) {
      setErrorMessage('Unable to upload media. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const openWithPicker = () => {
    setIsOpen(true);
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    if (!text.trim() && !link.trim() && media.length === 0) {
      setErrorMessage('Add text or at least one media file.');
      return;
    }
    setIsSubmitting(true);
    const nextText = [text.trim(), link.trim()].filter(Boolean).join('\n');
    const result = await onCreatePost({
      text: nextText,
      visibility,
      media: media.map((item) => ({
        type: item.type,
        url: item.url,
      })),
    });
    setIsSubmitting(false);
    if (result.ok) {
      handleClose();
    } else if (result.error) {
      setErrorMessage(result.error);
    }
  };

  return (
    <>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 overflow-hidden rounded-full border border-border bg-card">
              <Image
                src="/images/aupp-logo.png"
                alt="Profile"
                width={48}
                height={48}
                className="h-full w-full object-cover"
              />
            </div>
            <button
              type="button"
              className="flex-1 rounded-full border border-border px-4 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-slate-400"
              onClick={() => setIsOpen(true)}
            >
              Start a post
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              className="gap-2 text-muted-foreground"
              onClick={openWithPicker}
            >
              <Video className="h-4 w-4 text-emerald-600" />
              Video
            </Button>
            <Button
              variant="ghost"
              className="gap-2 text-muted-foreground"
              onClick={openWithPicker}
            >
              <ImageIcon className="h-4 w-4 text-sky-600" />
              Photo
            </Button>
            <Link
              href="/articles/new"
              className={cn(
                buttonVariants({ variant: 'ghost' }),
                'gap-2 text-muted-foreground'
              )}
            >
              <PenSquare className="h-4 w-4 text-orange-600" />
              Write article
            </Link>
          </div>
        </CardContent>
      </Card>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-lg font-semibold text-foreground">
                Create a post
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 pt-4">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Share an update with the alumni community..."
                className="min-h-[140px] w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-primary-500"
                maxLength={3000}
              />
              <Input
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="Optional link"
                type="url"
              />

              {media.length > 0 ? <PostMediaGrid media={media} /> : null}

              <div className="flex flex-wrap items-center gap-3">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  disabled={isUploading}
                  onChange={(event) => handleFiles(event.target.files)}
                />
                <select
                  value={visibility}
                  onChange={(event) =>
                    setVisibility(event.target.value as typeof visibility)
                  }
                  className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
                >
                  <option value="public">Public</option>
                  <option value="alumni">Alumni</option>
                  <option value="private">Private</option>
                </select>
              </div>

              {errorMessage ? (
                <p className="text-sm text-red-500">{errorMessage}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || isUploading}
              >
                {isSubmitting || isUploading ? 'Posting...' : 'Post'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
