import { createFileRoute } from '@tanstack/react-router';
import { ChatSectionPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/distribution')({
 head: () => ({ meta: [
  { title: 'Distribution Points — Ommarce' },
  { name: 'description', content: 'Monitor official stores and coordinate stock transfers in Ommarce.' },
  { property: 'og:title', content: 'Distribution Points — Ommarce' },
  { property: 'og:description', content: 'Monitor official stores and coordinate stock transfers in Ommarce.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
  component: () => <ChatSectionPage section="distribution" />,
});
