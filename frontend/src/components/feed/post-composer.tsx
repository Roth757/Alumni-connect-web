import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import Image from 'next/image';
import { Image as ImageIcon, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PostMediaGrid } from '@/components/feed/post-media-grid';
import { uploadMedia } from '@/lib/feed';
import { getAvatarSrc } from '@/lib/identity';

type PostComposerProps = {
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
  displayName?: string | null;
  actions?: ReactNode;
  onCreatePost: (_payload: {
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

export function PostComposer({
  onCreatePost,
  avatarUrl,
  avatarVersion,
  displayName,
  actions,
}: PostComposerProps) {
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const initialSnapshot = useRef<string>('');

  const resetForm = () => {
    setText('');
    setVisibility('alumni');
    setMedia([]);
    setErrorMessage('');
  };

  const handleClose = () => {
    if (isDirty) {
      setIsConfirmOpen(true);
      return;
    }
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
            type: (file.type.startsWith('video') ? 'video' : 'image') as 'image' | 'video',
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
    if (!isOpen) {
      handleOpen();
    }
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    if (!text.trim() && media.length === 0) {
      setErrorMessage('Add text or at least one media file.');
      return;
    }
    setIsSubmitting(true);
    const result = await onCreatePost({
      text: text.trim(),
      visibility,
      media: media.map((item) => ({
        type: item.type,
        url: item.url,
      })),
    });
    setIsSubmitting(false);
    if (result.ok) {
      setIsOpen(false);
      resetForm();
    } else if (result.error) {
      setErrorMessage(result.error);
    }
  };

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        text,
        visibility,
        media: media.map((item) => item.url),
      }),
    [text, visibility, media]
  );

  const isDirty = useMemo(() => {
    if (!isOpen) {
      return false;
    }
    return currentSnapshot !== initialSnapshot.current;
  }, [currentSnapshot, isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
    initialSnapshot.current = JSON.stringify({
      text,
      visibility,
      media: media.map((item) => item.url),
    });
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleDiscard = () => {
    setIsConfirmOpen(false);
    setIsOpen(false);
    resetForm();
  };

  const handleKeepEditing = () => {
    setIsConfirmOpen(false);
  };

  const handleTextareaChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    const textarea = event.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  };

  useEffect(() => {
    if (!isOpen || !textareaRef.current) {
      return;
    }
    const textarea = textareaRef.current;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [isOpen, text]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirmOpen) {
        event.preventDefault();
        if (isDirty) {
          setIsConfirmOpen(true);
          return;
        }
        setIsOpen(false);
        setText('');
        setVisibility('alumni');
        setMedia([]);
        setErrorMessage('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmOpen, isDirty, isOpen]);

  return (
    <>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="h-12 w-12 overflow-hidden rounded-full border border-border bg-card">
              <Image
                src={getAvatarSrc(avatarUrl, avatarVersion)}
                alt="Profile"
                width={48}
                height={48}
                className="h-full w-full object-cover"
              />
            </div>
            <button
              type="button"
              className="w-full rounded-full border border-border px-4 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-slate-400 sm:flex-1"
              onClick={handleOpen}
            >
              Start a post
            </button>
            {actions ? (
              <div className="flex items-center gap-2 sm:shrink-0">
                {actions}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleClose();
            }
          }}
        >
          <div className="w-full max-w-[560px] rounded-2xl bg-white shadow-2xl ring-1 ring-black/10">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
              <h2 className="text-lg font-semibold text-foreground">Create post</h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 overflow-hidden rounded-full bg-muted">
                    <Image
                      src={getAvatarSrc(avatarUrl, avatarVersion)}
                      alt="Profile"
                      width={48}
                      height={48}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {displayName || 'Alumni'}
                    </p>
                  </div>
                </div>
                <select
                  value={visibility}
                  onChange={(event) =>
                    setVisibility(event.target.value as typeof visibility)
                  }
                  className="h-8 rounded-full border border-border bg-white px-3 text-xs font-semibold text-foreground"
                >
                  <option value="public">Public</option>
                  <option value="alumni">Alumni</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <textarea
                value={text}
                onChange={handleTextareaChange}
                placeholder={`Whats on your mind, ${displayName || 'there'}?`}
                ref={textareaRef}
                className="min-h-[140px] w-full resize-none rounded-xl border border-transparent bg-transparent px-0 py-2 text-base text-foreground outline-none focus:border-transparent"
                maxLength={3000}
              />

              {media.length > 0 ? <PostMediaGrid media={media} /> : null}

              {errorMessage ? (
                <p className="text-sm text-red-500">{errorMessage}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-between border-t border-border/60 px-5 py-3">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  disabled={isUploading}
                  onChange={(event) => handleFiles(event.target.files)}
                  className="hidden"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={openWithPicker}
                  title="Photo/video"
                  disabled={isUploading}
                >
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
              <Button
                onClick={handleSubmit}
                disabled={
                  isSubmitting ||
                  isUploading ||
                  (!text.trim() && media.length === 0)
                }
              >
                {isSubmitting || isUploading ? 'Posting...' : 'Post'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={isConfirmOpen}
        title="Discard changes?"
        description="You have unsent changes. If you leave, they will be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onCancel={handleKeepEditing}
        onConfirm={handleDiscard}
      />
    </>
  );
}
