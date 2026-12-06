import { createFileRoute } from '@tanstack/react-router';
import { Settings } from '@/components/ommarce/admin';
export const Route = createFileRoute('/settings')({
 head: () => ({ meta: [
  { title: 'Settings — Ommarce' },
  { name: 'description', content: 'Manage Ommarce workspace preferences and inventory settings.' },
  { property: 'og:title', content: 'Settings — Ommarce' },
  { property: 'og:description', content: 'Manage Ommarce workspace preferences and inventory settings.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary_large_image' },
 ] }),
 component: Settings,
});
