'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import { Eye, EyeOff } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ArticleComposerModal } from '@/components/articles/article-composer-modal';
import { CoverPhotoPicker } from '@/components/articles/cover-photo-picker';
import { ArticleTitleInput } from '@/components/articles/article-title-input';
import { RichTextEditor } from '@/components/articles/rich-text-editor';
import { extractTextFromTiptap } from '@/lib/article';
import {
  createArticle,
  fetchPostDetail,
  publishArticle,
  updateArticleDraft,
  uploadMedia,
} from '@/lib/feed';

const defaultContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [],
    },
  ],
};

type ArticleEditorShellProps = {
  postId?: number;
};

export function ArticleEditorShell({ postId }: ArticleEditorShellProps) {
  const router = useRouter();
  const [articleId, setArticleId] = useState<number | null>(postId ?? null);
  const [title, setTitle] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'alumni' | 'private'>(
    'alumni'
  );
  const [content, setContent] = useState<JSONContent>(defaultContent);
  const [isLoading, setIsLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [validationErrors, setValidationErrors] = useState<{
    title?: string;
    content?: string;
  }>({});
  const [isPreview, setIsPreview] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasHydratedEditor, setHasHydratedEditor] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const initialSnapshot = useRef<string>('');
  const pendingActionRef = useRef<(() => void) | null>(null);
  const allowNavigationRef = useRef(false);
  const currentUrlRef = useRef('');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2],
        },
      }),
      Underline,
      LinkExtension.configure({
        openOnClick: false,
        protocols: ['http', 'https'],
      }),
    ],
    content,
    editorProps: {
      attributes: {
        class: 'min-h-[320px] outline-none text-base text-foreground',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor }) => {
      setContent(editor.getJSON());
    },
  });

  const hasContent = useMemo(
    () => extractTextFromTiptap(content).trim().length > 0,
    [content]
  );

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        content,
        coverImageUrl,
        visibility,
      }),
    [title, content, coverImageUrl, visibility]
  );

  const setSnapshotFromValues = useCallback(
    (
      nextTitle: string,
      nextContent: JSONContent,
      nextCover: string | null,
      nextVisibility: typeof visibility
    ) => {
      initialSnapshot.current = JSON.stringify({
        title: nextTitle,
        content: nextContent,
        coverImageUrl: nextCover,
        visibility: nextVisibility,
      });
    },
    []
  );

  const resetComposerState = useCallback(() => {
    const nextTitle = '';
    const nextContent = defaultContent;
    const nextCover = null;
    const nextVisibility: typeof visibility = 'alumni';
    setTitle(nextTitle);
    setContent(nextContent);
    setCoverImageUrl(nextCover);
    setVisibility(nextVisibility);
    setIsPreview(false);
    setSnapshotFromValues(nextTitle, nextContent, nextCover, nextVisibility);
    setIsDirty(false);
  }, [setSnapshotFromValues]);

  const loadArticle = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    setIsReady(false);
    try {
      if (postId) {
        const post = await fetchPostDetail(postId);
        if (post.type !== 'article') {
          setErrorMessage('This item is not an article.');
          return;
        }
        if (post.status !== 'draft') {
          setErrorMessage('Only draft articles can be edited.');
          return;
        }
        setArticleId(post.id);
        const nextTitle = post.article_title || '';
        const nextContent = (post.article_content as JSONContent) || defaultContent;
        const nextCover = post.cover_image_url || null;
        const nextVisibility = post.visibility;
        setTitle(nextTitle);
        setCoverImageUrl(nextCover);
        setVisibility(nextVisibility);
        setContent(nextContent);
        setSnapshotFromValues(nextTitle, nextContent, nextCover, nextVisibility);
      } else {
        resetComposerState();
      }
      setIsReady(true);
    } catch (error) {
      setErrorMessage('Unable to load the article editor.');
    } finally {
      setIsLoading(false);
    }
  }, [postId, resetComposerState, setSnapshotFromValues]);

  useEffect(() => {
    currentUrlRef.current = window.location.href;
    loadArticle();
  }, [loadArticle]);

  useEffect(() => {
    setHasHydratedEditor(false);
  }, [postId]);

  useEffect(() => {
    if (editor && !hasHydratedEditor && isReady) {
      editor.commands.setContent(content || defaultContent);
      setHasHydratedEditor(true);
    }
  }, [editor, hasHydratedEditor, isReady, content]);

  useEffect(() => {
    if (validationErrors.content && hasContent) {
      setValidationErrors((prev) => ({ ...prev, content: undefined }));
    }
  }, [validationErrors.content, hasContent]);

  useEffect(() => {
    if (editor) {
      editor.setEditable(!isPreview);
    }
  }, [editor, isPreview]);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    setIsDirty(currentSnapshot !== initialSnapshot.current);
  }, [currentSnapshot, isReady]);

  const requestExit = useCallback(
    (action: () => void) => {
      if (!isDirty) {
        action();
        return;
      }
      pendingActionRef.current = action;
      setIsConfirmOpen(true);
    },
    [isDirty]
  );

  const handleDiscard = useCallback(() => {
    setIsConfirmOpen(false);
    resetComposerState();
    allowNavigationRef.current = true;
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      pending();
    }
  }, [resetComposerState]);

  const handleKeepEditing = useCallback(() => {
    setIsConfirmOpen(false);
    pendingActionRef.current = null;
  }, []);

  const handleClose = useCallback(() => {
    requestExit(() => router.back());
  }, [requestExit, router]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirmOpen) {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, isConfirmOpen]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) {
        return;
      }
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    const handlePopState = () => {
      if (!isDirty || allowNavigationRef.current) {
        allowNavigationRef.current = false;
        return;
      }
      const currentUrl = currentUrlRef.current || window.location.href;
      window.history.pushState(null, '', currentUrl);
      requestExit(() => {
        allowNavigationRef.current = true;
        window.history.back();
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isDirty, requestExit]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (!isDirty) {
        return;
      }
      if (event.defaultPrevented || event.button !== 0) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const link = target?.closest('a');
      if (!link) {
        return;
      }
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#')) {
        return;
      }
      if (link.target && link.target !== '_self') {
        return;
      }
      if (link.hasAttribute('download')) {
        return;
      }
      const url = new URL(href, window.location.href);
      event.preventDefault();
      if (url.origin !== window.location.origin) {
        requestExit(() => window.location.assign(url.toString()));
        return;
      }
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      requestExit(() => router.push(nextHref));
    };
    document.addEventListener('click', handleDocumentClick, true);
    return () => document.removeEventListener('click', handleDocumentClick, true);
  }, [isDirty, requestExit, router]);

  const handlePublish = useCallback(async () => {
    const nextErrors: typeof validationErrors = {};
    if (!title.trim()) {
      nextErrors.title = 'Title is required.';
    }
    if (!hasContent) {
      nextErrors.content = 'Article content is required.';
    }
    setValidationErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setIsPublishing(true);
    setErrorMessage('');
    try {
      if (articleId) {
        await updateArticleDraft(articleId, {
          article_title: title,
          article_content: content,
          cover_image_url: coverImageUrl,
          visibility,
        });
        const published = await publishArticle(articleId);
        setIsDirty(false);
        router.push(`/posts/${published.id}`);
        return;
      }
      const created = await createArticle({
        article_title: title,
        article_content: content,
        cover_image_url: coverImageUrl,
        visibility,
      });
      setIsDirty(false);
      router.push(`/posts/${created.id}`);
    } catch (error) {
      setErrorMessage('Unable to publish the article.');
    } finally {
      setIsPublishing(false);
    }
  }, [
    articleId,
    title,
    hasContent,
    content,
    coverImageUrl,
    visibility,
    router,
  ]);

  const handleCoverUpload = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }
    setIsUploading(true);
    setErrorMessage('');
    try {
      const result = await uploadMedia(file);
      setCoverImageUrl(result.url);
    } catch (error) {
      setErrorMessage('Unable to upload the cover image.');
    } finally {
      setIsUploading(false);
    }
  }, []);

  const isBlocked = isLoading || !isReady;
  const canPublish = title.trim().length > 0 && hasContent;

  return (
    <>
      <ArticleComposerModal
        headerLeft={
          <span className="text-sm font-semibold">
            {postId ? 'Edit article' : 'Write article'}
          </span>
        }
        onClose={handleClose}
        onBackdropClick={handleClose}
        actionLeft={
          <select
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as typeof visibility)
            }
            disabled={isBlocked}
            className="h-9 rounded-full border border-border bg-white px-3 text-xs font-semibold text-foreground"
          >
            <option value="public">Public</option>
            <option value="alumni">Alumni</option>
            <option value="private">Private</option>
          </select>
        }
        actionRight={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPreview(false)}
              className={`text-xs ${!isPreview ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
              disabled={isBlocked}
            >
              <EyeOff className="mr-2 h-4 w-4" />
              Write
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPreview(true)}
              className={`text-xs ${isPreview ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
              disabled={isBlocked}
            >
              <Eye className="mr-2 h-4 w-4" />
              Preview
            </Button>
            <Button
              size="sm"
              onClick={handlePublish}
              disabled={!canPublish || isPublishing || isUploading || isBlocked}
              className="text-xs"
            >
              {isPublishing ? 'Publishing...' : 'Publish'}
            </Button>
          </>
        }
      >
        {isLoading ? (
          <div className="space-y-4">
            <div className="h-10 w-full rounded-xl bg-muted" />
            <div className="h-64 w-full rounded-xl bg-muted" />
            <div className="h-64 w-full rounded-xl bg-muted" />
          </div>
        ) : (
          <div className="space-y-6">
            <CoverPhotoPicker
              coverImageUrl={coverImageUrl}
              isUploading={isUploading}
              onUpload={handleCoverUpload}
              onRemove={() => setCoverImageUrl(null)}
              readOnly={isPreview}
            />

            <ArticleTitleInput
              value={title}
              onChange={(next) => {
                setTitle(next);
                if (validationErrors.title) {
                  setValidationErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              error={validationErrors.title}
              readOnly={isPreview}
            />

            <RichTextEditor
              editor={editor}
              isPreview={isPreview}
              error={validationErrors.content}
            />

            {errorMessage ? (
              <AlertBanner variant="error" title="Article editor">
                {errorMessage}
              </AlertBanner>
            ) : null}
          </div>
        )}
      </ArticleComposerModal>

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
