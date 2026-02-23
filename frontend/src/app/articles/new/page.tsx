'use client';

import dynamic from 'next/dynamic';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

const ArticleEditorShell = dynamic(
  () =>
    import('@/components/articles/article-editor-shell').then(
      (mod) => mod.ArticleEditorShell
    ),
  { ssr: false, loading: () => <div className="animate-pulse rounded-lg bg-muted h-96" /> }
);

export default function NewArticlePage() {
  return (
    <AppShell title="Write article">
      <DashboardLayout>
        <ArticleEditorShell />
      </DashboardLayout>
    </AppShell>
  );
}
