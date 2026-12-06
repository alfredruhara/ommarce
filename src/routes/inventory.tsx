import { createFileRoute } from '@tanstack/react-router';
import { ChatSectionPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/inventory')({
 head: () => ({ meta: [
  { title: 'Inventory — Ommarce' },
  { name: 'description', content: 'Manage products, stock levels, and inventory movements in Ommarce.' },
  { property: 'og:title', content: 'Inventory — Ommarce' },
  { property: 'og:description', content: 'Manage products, stock levels, and inventory movements in Ommarce.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
  component: () => <ChatSectionPage section="inventory" />,
});
