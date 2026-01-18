import Link from 'next/link';
import { Calendar, MessagesSquare, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const quickActions = [
  {
    label: 'Find alumni',
    href: '/directory',
    icon: Users,
    variant: 'default' as const,
  },
  {
    label: 'Open messages',
    href: '/messages',
    icon: MessagesSquare,
    variant: 'outline' as const,
  },
  {
    label: 'Upcoming events',
    href: '/events',
    icon: Calendar,
    variant: 'outline' as const,
  },
];

const recentActivity = [
  {
    title: 'New connection request from Lina T.',
    time: '2 hours ago',
  },
  {
    title: 'Mentorship match confirmed with Somchai R.',
    time: 'Yesterday',
  },
  {
    title: 'You commented on the alumni spotlight post.',
    time: '3 days ago',
  },
];

const upcomingEvents = [
  {
    title: 'AUPP Alumni Networking Night',
    date: 'Oct 12, 6:30 PM',
  },
  {
    title: 'Tech & Innovation Virtual Meetup',
    date: 'Oct 22, 4:00 PM',
  },
  {
    title: 'Career Growth Workshop',
    date: 'Nov 5, 10:00 AM',
  },
];

export default function DashboardPage() {
  return (
    <AppShell title="Dashboard">
      <div className="container mx-auto space-y-8 px-4">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-[0.28em] text-primary-600">
                Overview
              </span>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                Welcome back
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Catch up on connections, explore new opportunities, and stay
                close to the AUPP alumni community.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                const isPrimary = action.variant === 'default';
                return (
                  <Link key={action.label} href={action.href}>
                    <Button
                      variant={action.variant}
                      className={
                        isPrimary
                          ? 'bg-primary-800 text-white hover:bg-primary-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }
                    >
                      <Icon className="mr-2 h-4 w-4" />
                      {action.label}
                    </Button>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card className="border-slate-200/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-900">
                Recent activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4 text-sm text-slate-600">
                {recentActivity.map((item) => (
                  <li key={item.title} className="flex items-start justify-between">
                    <span className="max-w-xs text-slate-700">{item.title}</span>
                    <span className="text-xs text-slate-400">{item.time}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-900">
                Upcoming events
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4 text-sm text-slate-600">
                {upcomingEvents.map((event) => (
                  <li key={event.title} className="flex flex-col gap-1">
                    <span className="font-medium text-slate-800">
                      {event.title}
                    </span>
                    <span className="text-xs text-slate-500">{event.date}</span>
                  </li>
                ))}
              </ul>
              <Link href="/events">
                <Button
                  variant="outline"
                  className="mt-4 border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  View all events
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
