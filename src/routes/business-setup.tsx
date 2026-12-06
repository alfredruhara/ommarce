import { createFileRoute } from "@tanstack/react-router";
import { BusinessSetupPage } from "@/components/ommarce/business-setup";
import { isBusinessCurrency, type BusinessCurrency } from "@/lib/business-currencies";

type BusinessSetupSearch = {
  action?: "create-business";
  step?: "plan";
  currency?: BusinessCurrency;
};

export const Route = createFileRoute("/business-setup")({
  validateSearch: (search: Record<string, unknown>): BusinessSetupSearch => ({
    action: search["action"] === "create-business" ? "create-business" : undefined,
    step: search["step"] === "plan" ? "plan" : undefined,
    currency: isBusinessCurrency(search["currency"]) ? search["currency"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Set up your business — Ommarce" },
      { name: "description", content: "Add the basic details for your business on Ommarce." },
      { property: "og:title", content: "Set up your business — Ommarce" },
      { property: "og:description", content: "Add the basic details for your business on Ommarce." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BusinessSetupPage,
});
