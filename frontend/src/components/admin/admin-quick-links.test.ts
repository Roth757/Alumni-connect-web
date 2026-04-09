import { describe, expect, it } from 'vitest';
import { getAdminQuickLinkStates } from '@/components/admin/admin-quick-links';

describe('admin quick links route matching', () => {
  it('marks only the deepest matching link active for nested user routes', () => {
    const links = getAdminQuickLinkStates('/admin/users/approvals');
    const userManagement = links.find((link) => link.href === '/admin/users');
    const approvalQueue = links.find(
      (link) => link.href === '/admin/users/approvals'
    );

    expect(userManagement).toMatchObject({
      isActive: false,
      isSectionOpen: true,
    });
    expect(approvalQueue).toMatchObject({
      isActive: true,
      isSectionOpen: false,
    });
    expect(links.filter((link) => link.isActive)).toHaveLength(1);
  });

  it('keeps parent sections active for unmatched detail routes', () => {
    const links = getAdminQuickLinkStates('/admin/users/42');
    const userManagement = links.find((link) => link.href === '/admin/users');

    expect(userManagement).toMatchObject({
      isActive: true,
      isSectionOpen: false,
    });
    expect(links.filter((link) => link.isActive)).toHaveLength(1);
  });

  it('keeps flagged content active and moderation contextual on flagged detail pages', () => {
    const links = getAdminQuickLinkStates('/admin/moderation/flagged/123');
    const moderation = links.find((link) => link.href === '/admin/moderation');
    const flaggedContent = links.find(
      (link) => link.href === '/admin/moderation/flagged'
    );

    expect(moderation).toMatchObject({
      isActive: false,
      isSectionOpen: true,
    });
    expect(flaggedContent).toMatchObject({
      isActive: true,
      isSectionOpen: false,
    });
    expect(links.filter((link) => link.isActive)).toHaveLength(1);
  });

  it('normalizes trailing slashes before matching', () => {
    const links = getAdminQuickLinkStates('/admin/users/approvals/');
    const approvalQueue = links.find(
      (link) => link.href === '/admin/users/approvals'
    );

    expect(approvalQueue).toMatchObject({
      isActive: true,
      isSectionOpen: false,
    });
    expect(links.filter((link) => link.isActive)).toHaveLength(1);
  });
});
