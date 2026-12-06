import { createFileRoute } from '@tanstack/react-router';
import { ThreadPage } from '@/components/ommarce/chat';
export const Route = createFileRoute('/chat/$threadId')({
 head: () => ({meta:[
  {title:'Conversation — Ommarce'},
  {name:'description',content:'A conversation about Ommarce inventory and sales records.'},
  {property:'og:title',content:'Conversation — Ommarce'},
  {property:'og:description',content:'A conversation about Ommarce inventory and sales records.'},
  {property:'og:type',content:'website'},
  {name:'twitter:card',content:'summary_large_image'},
 ]}),
 component: () => <ThreadPage threadId={Route.useParams().threadId}/>,
});