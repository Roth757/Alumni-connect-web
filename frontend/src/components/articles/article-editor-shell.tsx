'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import { Eye, EyeOff, FileText } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { ArticleComposerModal } from '@/components/articles/article-composer-modal';
import { CoverPhotoPicker } from '@/components/articles/cover-photo-picker';
import { ArticleTitleInput } from '@/components/articles/article-title-input';
import { RichTextEditor } from '@/components/articles/rich-text-editor';
import { DraftsDrawer } from '@/components/articles/drafts-drawer';
import { DraftStatusPill, type DraftStatus } from '@/components/articles/draft-status-pill';
import { extractTextFromTiptap } from '@/lib/article';
import {
  createArticleDraft,
  deletePost,
  fetchDraftArticles,
  fetchPostDetail,
  publishArticle,
  updateArticleDraft,
  uploadMedia,
  type SocialPost,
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
  const [drafts, setDrafts] = useState<SocialPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [validationErrors, setValidationErrors] = useState<{
    title?: string;
    content?: string;
  }>({});
  const [isPreview, setIsPreview] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasHydratedEditor, setHasHydratedEditor] = useState(false);
  const [isDrawerCollapsed, setIsDrawerCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedSnapshot = useRef<string>('');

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

  const hasUnsavedChanges = useMemo(() => {
    if (!isReady) {
      return false;
    }
    return currentSnapshot !== lastSavedSnapshot.current;
  }, [currentSnapshot, isReady]);

  const loadDrafts = useCallback(async () => {
    try {
      const results = await fetchDraftArticles();
      setDrafts(results);
    } catch (error) {
      setDrafts([]);
    }
  }, []);

  const setSnapshotFromValues = useCallback(
    (nextTitle: string, nextContent: JSONContent, nextCover: string | null, nextVisibility: typeof visibility) => {
      lastSavedSnapshot.current = JSON.stringify({
        title: nextTitle,
        content: nextContent,
        coverImageUrl: nextCover,
        visibility: nextVisibility,
      });
    },
    []
  );

  const loadArticle = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    setSaveError('');
    setIsReady(false);
    try {
      if (postId) {
        const post = await fetchPostDetail(postId);
        if (post.type !== 'article') {
          setErrorMessage('This item is not an article.');
        } else {
          if (post.status !== 'draft') {
            setErrorMessage('Only draft articles can be edited.');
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
        }
      } else {
        const draft = await createArticleDraft({});
        setArticleId(draft.id);
        const nextTitle = draft.article_title || '';
        const nextContent = (draft.article_content as JSONContent) || defaultContent;
        const nextCover = draft.cover_image_url || null;
        const nextVisibility = draft.visibility;
        setTitle(nextTitle);
        setCoverImageUrl(nextCover);
        setVisibility(nextVisibility);
        setContent(nextContent);
        setSnapshotFromValues(nextTitle, nextContent, nextCover, nextVisibility);
      }
      await loadDrafts();
      setIsReady(true);
    } catch (error) {
      setErrorMessage('Unable to load the article editor.');
    } finally {
      setIsLoading(false);
    }
  }, [postId, loadDrafts, setSnapshotFromValues]);

  useEffect(() => {
    loadArticle();
    return () => {
      if (autosaveTimer.current) {
        clearTimeout(autosaveTimer.current);
      }
    };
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

  const handleSaveDraft = useCallback(async () => {
    if (!articleId) {
      return;
    }
    setIsSaving(true);
    setSaveError('');
    setErrorMessage('');
    try {
      await updateArticleDraft(articleId, {
        article_title: title,
        article_content: content,
        cover_image_url: coverImageUrl,
        visibility,
      });
      setSnapshotFromValues(title, content, coverImageUrl, visibility);
      await loadDrafts();
    } catch (error) {
      setSaveError('Unable to save your draft.');
    } finally {
      setIsSaving(false);
    }
  }, [articleId, title, content, coverImageUrl, visibility, loadDrafts, setSnapshotFromValues]);

  useEffect(() => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
    }
    if (!isReady || !articleId || !hasUnsavedChanges) {
      return;
    }
    autosaveTimer.current = setTimeout(() => {
      handleSaveDraft();
    }, 1000);
  }, [hasUnsavedChanges, isReady, articleId, handleSaveDraft]);

  const handlePublish = useCallback(async () => {
    if (!articleId) {
      return;
    }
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
      await updateArticleDraft(articleId, {
        article_title: title,
        article_content: content,
        cover_image_url: coverImageUrl,
        visibility,
      });
      const published = await publishArticle(articleId);
      router.push(`/posts/${published.id}`);
    } catch (error) {
      setErrorMessage('Unable to publish the article.');
    } finally {
      setIsPublishing(false);
    }
  }, [articleId, title, hasContent, content, coverImageUrl, visibility, router]);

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

  const handleRenameDraft = useCallback(
    async (draft: SocialPost) => {
      const nextTitle = window.prompt('Rename draft', draft.article_title || '');
      if (nextTitle === null) {
        return;
      }
      try {
        await updateArticleDraft(draft.id, { article_title: nextTitle });
        if (draft.id === articleId) {
          setTitle(nextTitle);
        }
        await loadDrafts();
      } catch (error) {
        setErrorMessage('Unable to rename the draft.');
      }
    },
    [articleId, loadDrafts]
  );

  const handleDeleteDraft = useCallback(
    async (draft: SocialPost) => {
      const confirmed = window.confirm('Delete this draft? This cannot be undone.');
      if (!confirmed) {
        return;
      }
      try {
        await deletePost(draft.id);
        await loadDrafts();
        if (draft.id === articleId) {
          router.back();
        }
      } catch (error) {
        setErrorMessage('Unable to delete the draft.');
      }
    },
    [articleId, loadDrafts, router]
  );

  const handleClose = useCallback(() => {
    if (hasUnsavedChanges || isSaving) {
      const confirmed = window.confirm('Discard changes?');
      if (!confirmed) {
        return;
      }
    }
    router.back();
  }, [hasUnsavedChanges, isSaving, router]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handleSaveDraft();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSaveDraft, handleClose]);

  const isBlocked = isLoading || !isReady;
  const draftStatus: DraftStatus = saveError
    ? 'error'
    : isSaving || !isReady
      ? 'saving'
      : hasUnsavedChanges
        ? 'unsaved'
        : 'saved';

  const canPublish = title.trim().length > 0 && hasContent;

  return (
    <ArticleComposerModal
      headerLeft={
        <span className="text-sm font-semibold">
          {postId ? 'Edit article' : 'Write article'}
        </span>
      }
      headerCenter={
        <DraftStatusPill
          status={draftStatus}
          onRetry={saveError ? handleSaveDraft : undefined}
          message={saveError ? saveError : undefined}
        />
      }
      onClose={handleClose}
      actionLeft={
        <>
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
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="text-xs text-muted-foreground lg:hidden"
            disabled={isBlocked}
          >
            <FileText className="mr-2 h-4 w-4" />
            Drafts
          </Button>
        </>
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
            variant="ghost"
            size="sm"
            onClick={handleSaveDraft}
            disabled={isSaving || isBlocked}
            className="text-xs"
          >
            {isSaving ? 'Saving…' : 'Save draft'}
          </Button>
          <Button
            size="sm"
            onClick={handlePublish}
            disabled={!canPublish || isSaving || isPublishing || isUploading || isBlocked}
            className="text-xs"
          >
            {isPublishing ? 'Publishing…' : 'Publish'}
          </Button>
        </>
      }
      drawer={
        <DraftsDrawer
          drafts={drafts}
          activeDraftId={articleId}
          collapsed={isDrawerCollapsed}
          onToggleCollapse={() => setIsDrawerCollapsed((prev) => !prev)}
          onRename={handleRenameDraft}
          onDelete={handleDeleteDraft}
        />
      }
      mobileDrawer={
        <DraftsDrawer
          drafts={drafts}
          activeDraftId={articleId}
          onRename={handleRenameDraft}
          onDelete={handleDeleteDraft}
          showCloseButton
          onClose={() => setIsMobileDrawerOpen(false)}
        />
      }
      isMobileDrawerOpen={isMobileDrawerOpen}
      onMobileDrawerClose={() => setIsMobileDrawerOpen(false)}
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
  );
}
