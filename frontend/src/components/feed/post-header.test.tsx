import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PostHeader } from '@/components/feed/post-header';

vi.mock('next/image', () => ({
  default: (props: any) => {
    const { fill: _fill, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt="" {...rest} />;
  },
}));

function HeaderHarness({
  canEdit,
  canDelete,
}: {
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <PostHeader
      authorName="Test User"
      authorUsername="test.user"
      createdAt="2026-02-20T12:00:00.000Z"
      visibility="alumni"
      canEdit={canEdit}
      canDelete={canDelete}
      isMenuOpen={open}
      onMenuOpenChange={setOpen}
      onEdit={() => undefined}
      onDelete={() => undefined}
      onHide={() => undefined}
      onReport={() => undefined}
    />
  );
}

describe('PostHeader', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Edit/Delete for owner', () => {
    render(<HeaderHarness canEdit canDelete />);

    fireEvent.click(screen.getByLabelText('Post options'));

    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.getByText('Delete')).toBeTruthy();
    expect(screen.queryByText('Hide')).toBeNull();
    expect(screen.queryByText('Report')).toBeNull();
  });

  it('renders Hide/Report for non-owner', () => {
    render(<HeaderHarness canEdit={false} canDelete={false} />);

    fireEvent.click(screen.getByLabelText('Post options'));

    expect(screen.getByText('Hide')).toBeTruthy();
    expect(screen.getByText('Report')).toBeTruthy();
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('renders Delete/Hide/Report for admin non-owner', () => {
    render(<HeaderHarness canEdit={false} canDelete />);

    fireEvent.click(screen.getByLabelText('Post options'));

    expect(screen.getByText('Delete')).toBeTruthy();
    expect(screen.getByText('Hide')).toBeTruthy();
    expect(screen.getByText('Report')).toBeTruthy();
    expect(screen.queryByText('Edit')).toBeNull();
  });
});
