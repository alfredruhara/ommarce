import { createFileRoute } from "@tanstack/react-router";
import { ChatSectionPage } from "@/components/ommarce/chat";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Workspace — Ommarce" },
      { name: "description", content: "Your Ommarce workspace for inventory, sales, and customers." },
      { property: "og:title", content: "Workspace — Ommarce" },
      { property: "og:description", content: "Your Ommarce workspace for inventory, sales, and customers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <ChatSectionPage section="overview" />,
});
