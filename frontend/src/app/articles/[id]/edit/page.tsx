'use client';

import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ArticleEditorShell } from '@/components/articles/article-editor-shell';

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
