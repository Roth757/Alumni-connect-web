import Image from 'next/image';
import { Image as ImageIcon, PenSquare, Video } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function PostComposer() {
  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 overflow-hidden rounded-full border border-border bg-card">
            <Image
              src="/images/aupp-logo.png"
              alt="Profile"
              width={48}
              height={48}
              className="h-full w-full object-cover"
            />
          </div>
          {/* TODO: Wire this to the create post flow when available. */}
          <button
            type="button"
            className="flex-1 rounded-full border border-border px-4 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-slate-400"
          >
            Start a post
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="gap-2 text-muted-foreground">
            <Video className="h-4 w-4 text-emerald-600" />
            Video
          </Button>
          <Button variant="ghost" className="gap-2 text-muted-foreground">
            <ImageIcon className="h-4 w-4 text-sky-600" />
            Photo
          </Button>
          <Button variant="ghost" className="gap-2 text-muted-foreground">
            <PenSquare className="h-4 w-4 text-orange-600" />
            Write article
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
