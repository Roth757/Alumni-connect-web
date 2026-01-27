type PostStatsProps = {
  likeCount: number;
  commentCount: number;
  shareCount: number;
};

export function PostStats({ likeCount, commentCount, shareCount }: PostStatsProps) {
  return (
    <div className="flex items-center justify-between text-xs text-muted-foreground">
      <span>{likeCount} likes</span>
      <span>
        {commentCount} comments · {shareCount} shares
      </span>
    </div>
  );
}
