'use client';

import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ArticleEditorShell } from '@/components/articles/article-editor-shell';

export default function NewArticlePage() {
  return (
    <AppShell title="Write article">
      <DashboardLayout>
        <ArticleEditorShell />
      </DashboardLayout>
    </AppShell>
  );
}
