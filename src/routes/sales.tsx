import { createFileRoute } from "@tanstack/react-router";
import { ChatSectionPage } from "@/components/ommarce/chat";

export const Route = createFileRoute("/sales")({
  head: () => ({
    meta: [
      { title: "Sales — Ommarce" },
      {
        name: "description",
        content: "Review recorded sales and track payment and item collection separately in Ommarce.",
      },
      { property: "og:title", content: "Sales — Ommarce" },
      {
        property: "og:description",
        content: "Review recorded sales and track payment and item collection separately in Ommarce.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <ChatSectionPage section="sales" />,
});
