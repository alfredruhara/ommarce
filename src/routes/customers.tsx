import { createFileRoute } from '@tanstack/react-router';
import { ChatSectionPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/customers')({
 head: () => ({ meta: [
  { title: 'Customers — Ommarce' },
  { name: 'description', content: 'View customer purchases, payments, and outstanding balances in Ommarce.' },
  { property: 'og:title', content: 'Customers — Ommarce' },
  { property: 'og:description', content: 'View customer purchases, payments, and outstanding balances in Ommarce.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
  component: () => <ChatSectionPage section="customers" />,
});
