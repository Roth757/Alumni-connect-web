'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

const ArticleEditorShell = dynamic(
  () =>
    import('@/components/articles/article-editor-shell').then(
      (mod) => mod.ArticleEditorShell
    ),
  { ssr: false, loading: () => <div className="animate-pulse rounded-lg bg-muted h-96" /> }
);

export default function EditArticlePage() {
  const params = useParams();
  const id = Number(params?.id);

  return (
    <AppShell title="Edit article">
      <DashboardLayout>
        {Number.isNaN(id) ? (
          <p className="text-sm text-muted-foreground">Invalid article id.</p>
        ) : (
          <ArticleEditorShell postId={id} />
        )}
      </DashboardLayout>
    </AppShell>
  );
}
