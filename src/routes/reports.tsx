import { createFileRoute } from '@tanstack/react-router';
import { ChatSectionPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/reports')({
 head: () => ({ meta: [
  { title: 'Reports — Ommarce' },
  { name: 'description', content: 'Review sales, revenue, inventory, payments, and distribution performance in Ommarce.' },
  { property: 'og:title', content: 'Reports — Ommarce' },
  { property: 'og:description', content: 'Review sales, revenue, inventory, payments, and distribution performance in Ommarce.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
  component: () => <ChatSectionPage section="reports" />,
});
