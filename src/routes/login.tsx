import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/ommarce/login";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — Ommarce" },
      { name: "description", content: "Log in to your Ommarce workspace." },
      { property: "og:title", content: "Login — Ommarce" },
      { property: "og:description", content: "Log in to your Ommarce workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});
