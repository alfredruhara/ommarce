import { createFileRoute } from "@tanstack/react-router";
import { Users } from "@/components/ommarce/admin";
export const Route = createFileRoute("/users")({
  head: () => ({
    meta: [
      { title: "Users & Access — Ommarce" },
      { name: "description", content: "Manage user accounts in Ommarce." },
      { property: "og:title", content: "Users & Access — Ommarce" },
      { property: "og:description", content: "Manage user accounts in Ommarce." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Users,
});
