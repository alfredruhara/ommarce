import { createFileRoute } from '@tanstack/react-router';
import { ChatSectionPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/payments')({
 head: () => ({ meta: [
  { title: 'Payments & Debts — Ommarce' },
  { name: 'description', content: 'Record payments and manage outstanding customer balances in Ommarce.' },
  { property: 'og:title', content: 'Payments & Debts — Ommarce' },
  { property: 'og:description', content: 'Record payments and manage outstanding customer balances in Ommarce.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
  component: () => <ChatSectionPage section="payments" />,
});
