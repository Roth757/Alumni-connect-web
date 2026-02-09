import { NewsComment, formatName } from '@/lib/feed';
import { Button } from '@/components/ui/button';
import { ProfileLink } from '@/components/profile/profile-link';

type CommentSectionProps = {
  comments: NewsComment[];
  draft: string;
  isSubmitting: boolean;
  onDraftChange: (_value: string) => void;
  onSubmit: () => void;
};

export function CommentSection({
  comments,
  draft,
  isSubmitting,
  onDraftChange,
  onSubmit,
}: CommentSectionProps) {
  return (
    <div className="space-y-3 border-t border-gray-200 pt-4">
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Be the first to comment.</p>
      ) : (
        comments.map((comment) => (
          <div key={comment.id} className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              <ProfileLink
                username={comment.author_detail.user.username}
                className="font-medium text-foreground"
                title={formatName(comment.author_detail)}
              >
                {formatName(comment.author_detail)}
              </ProfileLink>
            </p>
            <p>{comment.body}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(comment.created_at).toLocaleString()}
            </p>
          </div>
        ))
      )}
      <div className="space-y-2">
        <textarea
          className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Add a comment"
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
        />
        <Button
          size="sm"
          className="bg-primary-800 hover:bg-primary-900"
          onClick={onSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Posting...' : 'Post comment'}
        </Button>
      </div>
    </div>
  );
}
