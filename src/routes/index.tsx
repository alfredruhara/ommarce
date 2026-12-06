import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/ommarce/login";

type HomeSearch = { action?: "login" };

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    action: search["action"] === "login" ? "login" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Ommarce — Home" },
      { name: "description", content: "Your business workspace for products, sales, customers, and inventory." },
      { property: "og:title", content: "Ommarce — Home" },
      { property: "og:description", content: "Your business workspace for products, sales, customers, and inventory." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});
