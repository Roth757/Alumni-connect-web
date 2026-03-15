import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  patch: vi.fn(),
  delete: vi.fn(),
  post: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  default: apiMock,
}));

import {
  deletePost,
  hidePost,
  reportPost,
  unhidePost,
  updatePost,
} from '@/lib/feed';

describe('feed post action endpoints', () => {
  beforeEach(() => {
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
    apiMock.post.mockReset();
  });

  it('calls PATCH /posts/{id}/ for edit', async () => {
    apiMock.patch.mockResolvedValue({ data: { id: 42, text: 'Updated' } });

    await updatePost(42, { content: 'Updated' });

    expect(apiMock.patch).toHaveBeenCalledWith('/posts/42/', {
      content: 'Updated',
    });
  });

  it('calls DELETE /posts/{id}/ for delete', async () => {
    apiMock.delete.mockResolvedValue({ data: {} });

    await deletePost(42);

    expect(apiMock.delete).toHaveBeenCalledWith('/posts/42/');
  });

  it('calls hide and undo-hide endpoints', async () => {
    apiMock.post.mockResolvedValue({ data: { hidden: true } });
    apiMock.delete.mockResolvedValue({ data: {} });

    await hidePost(42);
    await unhidePost(42);

    expect(apiMock.post).toHaveBeenCalledWith('/posts/42/hide/');
    expect(apiMock.delete).toHaveBeenCalledWith('/posts/42/hide/');
  });

  it('calls POST /posts/{id}/report/ for report submit', async () => {
    apiMock.post.mockResolvedValue({ data: { id: 1 } });

    await reportPost(42, { reason: 'spam', details: 'Repeated ads' });

    expect(apiMock.post).toHaveBeenCalledWith('/posts/42/report/', {
      reason: 'spam',
      details: 'Repeated ads',
    });
  });
});
