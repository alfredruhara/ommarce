import { createFileRoute } from "@tanstack/react-router";
import { SignupPage } from "@/components/ommarce/signup";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create account — Ommarce" },
      { name: "description", content: "Create an Ommarce account." },
      { property: "og:title", content: "Create account — Ommarce" },
      { property: "og:description", content: "Create an Ommarce account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});
