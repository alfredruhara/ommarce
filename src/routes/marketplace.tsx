import { createFileRoute } from "@tanstack/react-router";
import { MarketplacePage } from "@/components/ommarce/marketplace";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Marketplace — Ommarce" },
      {
        name: "description",
        content:
          "Discover everyday favourites from independent businesses on Ommarce Marketplace.",
      },
      { property: "og:title", content: "Marketplace — Ommarce" },
      {
        property: "og:description",
        content: "Good finds. Closer to home. Explore Ommarce Marketplace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MarketplacePage,
});
