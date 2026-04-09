import { redirect } from 'next/navigation';

export default function EventsPage() {
  redirect('/news?style=event');
}
