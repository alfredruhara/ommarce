import { useAccess } from "@/lib/access-context";
import { useAuth } from "@/lib/auth-context";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AppWindow,
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  Bell,
  Boxes,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CreditCard,
  Filter,
  Home,
  Lightbulb,
  MapPin,
  MessageCircle,
  MessageSquare,
  Minus,
  PackageCheck,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  TrendingUp,
  Trash2,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStickToBottomContext } from "use-stick-to-bottom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Conversation, ConversationContent } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { useOmmarce } from "@/lib/ommarce-context";
import { useOmmarceChat, type ChatSection, type OmmarceThread } from "@/lib/ommarce-chat-context";
import { BROWSE_MODE_ENABLED, useViewMode, type ViewMode } from "@/lib/view-mode-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { readBrandedPreference } from "@/lib/branding-storage";
import {
  collectionStatus,
  money,
  paymentStatus,
  productStockValue,
  productMetaLabel,
  customerAccountBalance,
  saleBalance,
  saleIsActive,
  transferBalance,
  transferPaymentLabel,
  transferRouteLabel,
  productCategories,
  defaultBranchName,
  userDisplayName,
  type Customer,
  type Product,
} from "@/lib/ommarce-data";
import { cn } from "@/lib/utils";
import { uploadProductImages } from "@/lib/cloudinary";
import { ChatComposer } from "./chat-composer";
import {
  DateFilter,
  allDates,
  formatRecordDate,
  isToday,
  matchesDateFilter,
  recordDate,
  type DateFilterValue,
} from "./date-filter";
import { StockHistoryButton } from "./stock-history";
import { Dashboard } from "./dashboard";
import {
  ImagePreviewDialog,
  ImageThumbnail,
  Inventory,
  ProductImagePicker,
  type ProductImageDraft,
} from "./inventory";
import { Sales } from "./sales";
import { Customers, Payments, Distribution } from "./operations";
import { Reports } from "./admin";
import { Dialog, Field, MoneyValue, PageHeader, QuantityStepper, Select } from "./shared";

export const chatSections: Record<
  ChatSection,
  {
    label: string;
    suggestions: string[];
    Icon: ComponentType<{ className?: string }>;
    path: string;
  }
> = {
  overview: {
    label: "Overview",
    suggestions: [
      "How is business today?",
      "What needs attention?",
      "Show recent sales",
      "What is outstanding?",
    ],
    Icon: MessageCircle,
    path: "/app",
  },
  inventory: {
    label: "Inventory",
    suggestions: [
      "What needs restocking?",
      "Which products are out of stock?",
      "Show recent stock movements",
      "Show stock by branch",
    ],
    Icon: Boxes,
    path: "/inventory",
  },
  sales: {
    label: "Sales",
    suggestions: [
      "Show recent sales",
      "Which sales are unpaid?",
      "What has not been collected?",
      "Show sales by branch",
    ],
    Icon: ShoppingBag,
    path: "/sales",
  },
  customers: {
    label: "Customers",
    suggestions: [
      "Who owes us money?",
      "Show recent customer activity",
      "Show customer purchases",
      "How many customers do we have?",
    ],
    Icon: UsersRound,
    path: "/customers",
  },
  payments: {
    label: "Payments & Debts",
    suggestions: [
      "What is outstanding?",
      "Show recent payments",
      "Which sales are partially paid?",
      "Which customers have balances?",
    ],
    Icon: WalletCards,
    path: "/payments",
  },
  distribution: {
    label: "Branches",
    suggestions: [
      "Show stock by branch",
      "Which transfers are pending?",
      "How is my branch doing?",
      "Show recent transfers",
    ],
    Icon: MapPin,
    path: "/distribution",
  },
  reports: {
    label: "Reports",
    suggestions: [
      "How much revenue was collected?",
      "What is our stock value?",
      "What is outstanding?",
      "Show sales by branch",
    ],
    Icon: ChartNoAxesCombined,
    path: "/reports",
  },
};

const createActions: Partial<Record<ChatSection, string>> = {
  inventory: "Add inventory",
  sales: "Add Record",
  customers: "Add customer",
  distribution: "New branch",
};
type BrowseRecordPageProps = {
  startWith?: "create" | undefined;
  createSignal?: number;
  transferSignal?: number;
};
const recordPages: Record<ChatSection, ComponentType<BrowseRecordPageProps>> = {
  overview: Dashboard,
  inventory: Inventory,
  sales: Sales,
  customers: Customers,
  payments: Payments,
  distribution: Distribution,
  reports: Reports,
};
const relatedBrowseSections: Record<ChatSection, ChatSection[]> = {
  overview: ["inventory", "sales", "customers", "payments", "distribution", "reports"],
  inventory: [],
  sales: ["payments"],
  customers: ["payments"],
  payments: ["sales", "customers"],
  distribution: ["inventory", "reports"],
  reports: ["sales", "inventory", "distribution"],
};
type QuickAction = "payment" | "sale" | "transfer" | "stock";
type StockAction = "receive" | "adjust" | "out-of-stock";
type StockDirection = "add" | "remove";
type QuickActionSeed = { saleId?: string; productId?: string };
const transferPaymentMethods = [
  "Not paid",
  "Cash",
  "Mobile Money",
  "Bank Transfer",
  "Card",
  "Other",
];
function transferDateLabel(value?: string) {
  if (!value) return "Not scheduled";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" });
}
type InventoryWorkspaceContext =
  | { kind: "locations" }
  | { kind: "products"; location?: string }
  | { kind: "location"; location: string }
  | { kind: "product"; productId: string; from: "products" | "location"; location?: string }
  | { kind: "customers" }
  | { kind: "customer"; customerId: string };
type ComposerAction = {
  label: string;
  Icon: ComponentType<{ className?: string }>;
  kind: "view" | "create" | "section" | "focus" | "quick";
  section?: ChatSection;
  quick?: QuickAction;
  seed?: QuickActionSeed;
  compact?: boolean;
};
const composerActions: Record<ChatSection, ComposerAction[]> = {
  overview: [
    { label: "Reports", Icon: ChartNoAxesCombined, kind: "section", section: "reports" },
    { label: "Payment", Icon: WalletCards, kind: "quick", quick: "payment" },
    { label: "Branches", Icon: MapPin, kind: "section", section: "distribution" },
    { label: "Search", Icon: Search, kind: "focus" },
  ],
  inventory: [
    { label: "Products", Icon: Boxes, kind: "view" },
    { label: "Stock", Icon: PackageCheck, kind: "quick", quick: "stock" },
    { label: "Search", Icon: Search, kind: "focus", compact: true },
  ],
  sales: [
    { label: "Customers", Icon: UsersRound, kind: "section", section: "customers" },
    { label: "Reports", Icon: ChartNoAxesCombined, kind: "section", section: "reports" },
  ],
  customers: [
    { label: "Management", Icon: UsersRound, kind: "view" },
    { label: "Payment", Icon: WalletCards, kind: "quick", quick: "payment" },
    { label: "New customer", Icon: Plus, kind: "create", compact: true },
    { label: "Search", Icon: Search, kind: "focus", compact: true },
  ],
  payments: [
    { label: "Payment", Icon: WalletCards, kind: "view" },
    { label: "Report", Icon: ChartNoAxesCombined, kind: "section", section: "reports" },
    { label: "Search", Icon: Search, kind: "focus" },
  ],
  distribution: [
    { label: "New branch", Icon: Plus, kind: "create" },
    { label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" },
    { label: "Search", Icon: Search, kind: "focus" },
  ],
  reports: [
    { label: "Report", Icon: ChartNoAxesCombined, kind: "view" },
    { label: "Sales", Icon: ShoppingBag, kind: "section", section: "sales" },
    { label: "Search", Icon: Search, kind: "focus" },
  ],
};
const overviewMobileComposerActions: ComposerAction[] = [
  { label: "Reports", Icon: ChartNoAxesCombined, kind: "section", section: "reports" },
  { label: "Search", Icon: Search, kind: "focus", compact: true },
];
const chatHeaderActions: Partial<Record<ChatSection, ComposerAction>> = {
  overview: { label: "New sale", Icon: Plus, kind: "quick", quick: "sale" },
  inventory: { label: "New", Icon: Plus, kind: "create" },
  sales: { label: "Record sale", Icon: Plus, kind: "quick", quick: "sale" },
  customers: { label: "New", Icon: Plus, kind: "create" },
  payments: { label: "Payment", Icon: Plus, kind: "quick", quick: "payment" },
  distribution: { label: "Branch", Icon: Plus, kind: "create" },
};
const makeMessage = (role: "user" | "assistant", text: string) => ({
  id: crypto.randomUUID(),
  role,
  parts: [{ type: "text" as const, text }],
});

export function ChatSectionPage({ section }: { section: ChatSection }) {
  const { threads, createThread } = useOmmarceChat();
  const { mode, setMode } = useViewMode();
  const active = threads.find((t) => t.section === section);
  const RecordPage = recordPages[section];
  return (
    <>
      {mode === "app" ? (
        <>
          <BrowseWorkspace section={section} RecordPage={RecordPage} />
          <ModeSwitcher mode={mode} onModeChange={setMode} />
        </>
      ) : (
        <ChatWorkspace
          section={section}
          thread={active}
          onStart={() => createThread(section)}
          mode={mode}
          onModeChange={setMode}
        />
      )}
    </>
  );
}

export function ThreadPage({ threadId }: { threadId: string }) {
  const { threads, createThread } = useOmmarceChat();
  const { mode, setMode } = useViewMode();
  const thread = threads.find((t) => t.id === threadId);
  if (!thread)
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center text-center">
        <MessageCircle className="mb-5 h-9 w-9 text-muted-foreground" />
        <h1 className="text-xl font-semibold">This conversation is no longer here</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Conversations are kept only while this page stays open.
        </p>
        <Button asChild className="mt-6">
          <Link to="/app">Go to overview</Link>
        </Button>
      </div>
    );
  const RecordPage = recordPages[thread.section];
  return (
    <>
      {mode === "app" ? (
        <>
          <BrowseWorkspace section={thread.section} RecordPage={RecordPage} />
          <ModeSwitcher mode={mode} onModeChange={setMode} />
        </>
      ) : (
        <ChatWorkspace
          section={thread.section}
          thread={thread}
          onStart={() => createThread(thread.section)}
          mode={mode}
          onModeChange={setMode}
        />
      )}
    </>
  );
}

function BasicSales({ loading = false }: { loading?: boolean }) {
  const { sales } = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const scopedSales = sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  if (loading) return <ChatTableSkeleton title="Loading sales" rows={5} />;
  return (
    <section className="mt-4 space-y-3">
      <h2 className="text-sm font-semibold">Sales</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr>
              {["Date", "Product", "Customer", "Branch", "Total", "Collection"].map((label) => (
                <th className="px-2 py-2 text-muted-foreground" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scopedSales.map((sale) => (
              <tr key={sale.id}>
                <td className="px-2 py-2">{formatRecordDate(sale.createdAt)}</td>
                <td className="max-w-[220px] px-2">
                  {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                </td>
                <td className="px-2">{sale.customer}</td>
                <td className="px-2">{sale.location}</td>
                <td className="px-2">{money(sale.total)}</td>
                <td className="px-2">{sale.fulfillment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BrowseWorkspace({
  section,
  RecordPage,
}: {
  section: ChatSection;
  RecordPage: ComponentType<BrowseRecordPageProps>;
}) {
  const { role: browseRole, canOpen: browseCanOpen } = useAccess();
  const [createSignal, setCreateSignal] = useState(0);
  const [transferSignal, setTransferSignal] = useState(0);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const navigate = useNavigate();
  const info = chatSections[section];
  const openDirectCreate = () => {
    if (section === "overview") {
      try {
        window.sessionStorage.setItem("ommarce.browse-create-sale", "1");
      } catch {
        // Session storage can be unavailable in private or restricted contexts.
      }
      void navigate({ to: "/sales" });
      return;
    }
    setCreateSignal((current) => current + 1);
  };
  const openCreateSheet = () => setCreateSheetOpen(true);
  const recordSaleAction =
    section === "sales" && browseRole !== "Admin" ? (
      <Button
        type="button"
        onClick={() => setCreateSignal((current) => current + 1)}
        className="h-9 gap-1.5 rounded-full px-4 text-xs font-semibold"
      >
        <Plus className="size-4" />
        Record sale
      </Button>
    ) : undefined;
  const runCreateAction = (action: BrowseCreateAction) => {
    setCreateSheetOpen(false);
    try {
      window.sessionStorage.setItem(action.storageKey, "1");
    } catch {
      // Session storage can be unavailable in private or restricted previews.
    }
    if (action.target === section) {
      setCreateSignal((current) => current + 1);
      return;
    }
    void navigate({ to: action.path as never });
  };

  return (
    <div className="ommarce-browse-workspace pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 sm:pt-6 md:pb-24 md:pt-0">
      <div className={cn("mx-auto w-full", section === "customers" ? "max-w-6xl md:max-w-none" : "max-w-6xl")}>
        <PageHeader
          title={info.label}
          action={recordSaleAction}
          mobileAction={recordSaleAction}
        />
        <div className="mb-6 space-y-4">
          <div className="hidden flex-wrap items-end justify-between gap-4 md:flex">
            <div>
              <h1 className="mt-1 text-2xl font-semibold">{info.label}</h1>
            </div>
            <div id="page-actions" className="flex min-h-9 items-center gap-2" />
            {section === "inventory" && (
              <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={openDirectCreate}
                  className="h-11 w-[184px] justify-between gap-2 rounded-xl px-3 text-sm font-medium"
                >
                  <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
                    <Boxes className="size-4 shrink-0" />
                    New product
                  </span>
                  <Plus className="size-4 shrink-0 text-muted-foreground" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setTransferSignal((current) => current + 1)}
                  className="h-11 w-[184px] justify-between gap-2 rounded-xl px-3 text-sm font-medium"
                >
                  <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
                    <PackageCheck className="size-4 shrink-0" />
                    Transfer stock
                  </span>
                  <ArrowRightLeft className="size-4 shrink-0 text-muted-foreground" />
                </Button>
              </div>
            )}
          </div>
          <nav
            className="hidden gap-5 overflow-x-auto border-0 bg-transparent py-1 font-[Poppins] md:flex"
            aria-label="Browse sections"
          >
            {relatedBrowseSections[section]
              .filter((item) => browseCanOpen(chatSections[item].path))
              .map((item) => {
                const itemInfo = chatSections[item];
                const Icon = itemInfo.Icon;
                return (
                  <Link
                    key={item}
                    to={itemInfo.path as never}
                    aria-current={section === item ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-2 rounded-none px-0 text-xs font-normal transition-colors",
                      section === item
                        ? "text-primary"
                        : "text-muted-foreground hover:text-primary",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {itemInfo.label}
                  </Link>
                );
              })}
          </nav>
        </div>
        {browseRole === "Admin" && (section === "sales" || section === "overview") ? (
          <BasicSales />
        ) : (
          <RecordPage key={section} createSignal={createSignal} transferSignal={transferSignal} />
        )}
      </div>
      <BrowseMobileNavigation section={section} onCreate={openCreateSheet} />
      {createSheetOpen && (
        <BrowseCreateSheet
          section={section}
          onClose={() => setCreateSheetOpen(false)}
          onSelect={runCreateAction}
        />
      )}
    </div>
  );
}

const browseMobileNavigation: Record<
  ChatSection,
  { label: string; path: string; Icon: ComponentType<{ className?: string }> }[]
> = {
  overview: [
    { label: "Home", path: "/app", Icon: Home },
    { label: "Inventory", path: "/inventory", Icon: Boxes },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
  ],
  inventory: [
    { label: "Products", path: "/inventory", Icon: Boxes },
    { label: "Branches", path: "/distribution", Icon: MapPin },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
  ],
  sales: [
    { label: "Payments", path: "/payments", Icon: WalletCards },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Reports", path: "/reports", Icon: ChartNoAxesCombined },
  ],
  customers: [
    { label: "Payments", path: "/payments", Icon: WalletCards },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
    { label: "Inventory", path: "/inventory", Icon: Boxes },
  ],
  payments: [
    { label: "Payments", path: "/payments", Icon: WalletCards },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
    { label: "Reports", path: "/reports", Icon: ChartNoAxesCombined },
  ],
  distribution: [
    { label: "Products", path: "/inventory", Icon: Boxes },
    { label: "Branches", path: "/distribution", Icon: MapPin },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
  ],
  reports: [
    { label: "Payments", path: "/payments", Icon: WalletCards },
    { label: "Sales", path: "/sales", Icon: ShoppingBag },
    { label: "Customers", path: "/customers", Icon: UsersRound },
    { label: "Reports", path: "/reports", Icon: ChartNoAxesCombined },
  ],
};

type BrowseCreateAction = {
  label: string;
  detail: string;
  path: string;
  target: ChatSection;
  storageKey: string;
  Icon: ComponentType<{ className?: string }>;
};

const browseCreateActions: Record<ChatSection, BrowseCreateAction[]> = {
  overview: [
    {
      label: "Record sale",
      detail: "Create a new customer sale",
      path: "/sales",
      target: "sales",
      storageKey: "ommarce.browse-create-sale",
      Icon: ShoppingBag,
    },
    {
      label: "Add product",
      detail: "Add an item to inventory",
      path: "/inventory",
      target: "inventory",
      storageKey: "ommarce.browse-create-product",
      Icon: Boxes,
    },
    {
      label: "Transfer stock",
      detail: "Move stock between branches",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-transfer",
      Icon: ArrowRightLeft,
    },
    {
      label: "Record payment",
      detail: "Apply a payment to a sale",
      path: "/payments",
      target: "payments",
      storageKey: "ommarce.browse-create-payment",
      Icon: WalletCards,
    },
  ],
  inventory: [
    {
      label: "Add product",
      detail: "Add an item to inventory",
      path: "/inventory",
      target: "inventory",
      storageKey: "ommarce.browse-create-product",
      Icon: Boxes,
    },
    {
      label: "Transfer stock",
      detail: "Move stock between branches",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-transfer",
      Icon: ArrowRightLeft,
    },
    {
      label: "New branch",
      detail: "Create another operating branch",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-branch",
      Icon: Store,
    },
  ],
  sales: [
    {
      label: "Record sale",
      detail: "Create a new customer sale",
      path: "/sales",
      target: "sales",
      storageKey: "ommarce.browse-create-sale",
      Icon: ShoppingBag,
    },
    {
      label: "Record payment",
      detail: "Apply a payment to a sale",
      path: "/payments",
      target: "payments",
      storageKey: "ommarce.browse-create-payment",
      Icon: WalletCards,
    },
    {
      label: "Transfer stock",
      detail: "Move stock between branches",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-transfer",
      Icon: ArrowRightLeft,
    },
  ],
  customers: [
    {
      label: "Add customer",
      detail: "Create a customer account",
      path: "/customers",
      target: "customers",
      storageKey: "ommarce.browse-create-customer",
      Icon: UsersRound,
    },
    {
      label: "Record sale",
      detail: "Create a new customer sale",
      path: "/sales",
      target: "sales",
      storageKey: "ommarce.browse-create-sale",
      Icon: ShoppingBag,
    },
    {
      label: "Record payment",
      detail: "Apply a payment to a sale",
      path: "/payments",
      target: "payments",
      storageKey: "ommarce.browse-create-payment",
      Icon: WalletCards,
    },
  ],
  payments: [
    {
      label: "Record payment",
      detail: "Apply a payment to a sale",
      path: "/payments",
      target: "payments",
      storageKey: "ommarce.browse-create-payment",
      Icon: WalletCards,
    },
    {
      label: "Record sale",
      detail: "Create a new customer sale",
      path: "/sales",
      target: "sales",
      storageKey: "ommarce.browse-create-sale",
      Icon: ShoppingBag,
    },
  ],
  distribution: [
    {
      label: "Transfer stock",
      detail: "Move stock between branches",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-transfer",
      Icon: ArrowRightLeft,
    },
    {
      label: "New branch",
      detail: "Create another operating branch",
      path: "/distribution",
      target: "distribution",
      storageKey: "ommarce.browse-create-branch",
      Icon: Store,
    },
  ],
  reports: [
    {
      label: "Record sale",
      detail: "Create a new customer sale",
      path: "/sales",
      target: "sales",
      storageKey: "ommarce.browse-create-sale",
      Icon: ShoppingBag,
    },
    {
      label: "Record payment",
      detail: "Apply a payment to a sale",
      path: "/payments",
      target: "payments",
      storageKey: "ommarce.browse-create-payment",
      Icon: WalletCards,
    },
  ],
};

function BrowseCreateSheet({
  section,
  onClose,
  onSelect,
}: {
  section: ChatSection;
  onClose: () => void;
  onSelect: (action: BrowseCreateAction) => void;
}) {
  return (
    <Dialog
      title="Create"
      description={`What would you like to do in ${chatSections[section].label.toLowerCase()}?`}
      onClose={onClose}
      autoHeight
    >
      <div className="space-y-2">
        {browseCreateActions[section].map((action) => {
          const Icon = action.Icon;
          return (
            <button
              key={action.storageKey}
              type="button"
              onClick={() => onSelect(action)}
              className="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{action.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{action.detail}</span>
              </span>
              <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}

function BrowseMobileNavigation({
  section,
  onCreate,
}: {
  section: ChatSection;
  onCreate: () => void;
}) {
  const createLabel =
    section === "inventory" ? "product" : section === "customers" ? "customer" : "sale";
  const items = browseMobileNavigation[section];
  return (
    <div className="ommarce-browse-mobile-navigation pointer-events-none fixed inset-x-0 bottom-0 z-40 w-full md:hidden">
      <div className="relative w-full bg-background pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          aria-label={`Create ${createLabel}`}
          title={`Create ${createLabel}`}
          onClick={onCreate}
          className="pointer-events-auto absolute right-5 top-0 grid size-12 -translate-y-[calc(100%+20px)] place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_rgb(15_23_42/18%)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Plus className="size-5" />
        </button>
        <nav
          aria-label="Browse navigation"
          className="pointer-events-auto grid h-[76px] w-full grid-cols-4 items-center border-t border-border/70 bg-background px-0 pb-1 pt-1"
        >
          {items.map(({ label, path, Icon }) => {
            const active = chatSections[section].path === path;
            return (
              <Link
                key={path}
                to={path as never}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full min-w-0 flex-col items-center justify-center gap-1 border-r border-border/60 px-1 py-1 text-[10px] leading-none transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  active ? "font-semibold" : "font-normal",
                )}
              >
                <Icon className={cn("size-[18px]", active && "stroke-[2.2]")} />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

type SaleStep = "branch" | "kind" | "form";
type SaleKind = "single" | "bulk";
type InlineWorkspace = {
  id: string;
  section: ChatSection;
  mode: "view" | "create" | "transfer" | "stock" | "sale";
  afterMessageId?: string;
  context?: InventoryWorkspaceContext;
  returnContext?: InventoryWorkspaceContext;
  transferStep?: "choose" | "form";
  createStep?: "choose" | "form";
  stockStep?: "overview" | "form";
  stockAction?: StockAction;
  stockProductId?: string;
  saleProductId?: string;
  saleLocation?: string;
  saleStep?: SaleStep;
};
type SearchResult = {
  query: string;
  scope?: "products";
  products: OmmarceData["products"];
  customers: OmmarceData["customers"];
  sales: OmmarceData["sales"];
  payments: OmmarceData["payments"];
  transfers: OmmarceData["transfers"];
};
type SearchReply = SearchResult & {
  messageId: string;
  Icon: ComponentType<{ className?: string }>;
};
type RichReplyKind =
  | "customer"
  | "product"
  | "locations"
  | "inventory"
  | "movements"
  | "transfers"
  | "outstanding"
  | "sales"
  | "payments"
  | "customers"
  | "report";
type PendingRichReply = {
  kind: RichReplyKind;
  title: string;
  summary: string;
  Icon: ComponentType<{ className?: string }>;
  entity?: string;
  location?: string;
  filter?: "low" | "out" | "unpaid" | "today" | "uncollected" | "all";
};
type RichReply = PendingRichReply & { messageId: string };
type RecordKind = "product" | "customer" | "sale" | "payment" | "transfer";
type RecordPreview = { kind: RecordKind; id: string };
type TableLoadMore = { visible: number; total: number; onLoadMore: () => void };
const tableBatchSize = 4;

function ChatSkeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <Skeleton className={cn("bg-muted/80", className)} style={style} />;
}

function ChatMetricSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("mt-5 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex min-w-0 items-center gap-2.5">
          <ChatSkeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <ChatSkeleton className="h-3 w-20 max-w-full" />
            <ChatSkeleton className="h-4 w-14 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatChartSkeleton({ className }: { className?: string }) {
  return (
    <section className={cn("mt-4 rounded-[22px] p-1", className)} aria-label="Loading chart">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <ChatSkeleton className="h-4 w-24" />
          <ChatSkeleton className="h-3 w-52 max-w-[60vw]" />
        </div>
        <ChatSkeleton className="h-3 w-24" />
      </div>
      <div className="mt-3 flex h-40 items-end gap-2 border-b border-border/45 px-1 pb-1">
        {[42, 68, 52, 86, 62, 76].map((height, index) => (
          <ChatSkeleton
            key={index}
            className="flex-1 rounded-t-md rounded-b-none"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
    </section>
  );
}

function ChatRowsSkeleton({ rows = 5, columns = 6 }: { rows?: number; columns?: number }) {
  const gridColumns =
    columns === 3
      ? "grid-cols-3"
      : columns === 4
        ? "grid-cols-4"
        : columns === 7
          ? "grid-cols-7"
          : "grid-cols-6";
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60">
      <div className={cn("grid gap-3 border-b border-border/60 px-3 py-3", gridColumns)}>
        {Array.from({ length: columns }, (_, index) => (
          <ChatSkeleton key={index} className="h-3 w-14 max-w-full" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className={cn(
            "grid gap-3 border-b border-border/45 px-3 py-3 last:border-0",
            gridColumns,
          )}
        >
          {Array.from({ length: columns }, (_, column) => (
            <ChatSkeleton
              key={column}
              className={cn("h-3 max-w-full", column === 0 ? "w-20" : "w-14")}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function ChatTableSkeleton({
  title = "Loading records…",
  rows = 5,
}: {
  title?: string;
  rows?: number;
}) {
  return (
    <section className="mt-4 space-y-3" aria-label={title}>
      <ChatSkeleton className="h-4 w-16" />
      <ChatRowsSkeleton rows={rows} />
    </section>
  );
}

function ChatProductListSkeleton() {
  return (
    <div
      className="grid max-h-[360px] gap-2 overflow-hidden pr-1 sm:grid-cols-2"
      aria-label="Loading products"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 p-3"
        >
          <ChatSkeleton className="size-9 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <ChatSkeleton className="h-3.5 w-28 max-w-full" />
            <ChatSkeleton className="h-3 w-36 max-w-full" />
            <ChatSkeleton className="h-3 w-20 max-w-full" />
          </div>
          <div className="shrink-0 space-y-1.5">
            <ChatSkeleton className="ml-auto h-3 w-12" />
            <ChatSkeleton className="ml-auto h-3 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatInlineWorkspaceSkeleton({ workspace }: { workspace: InlineWorkspace }) {
  const isView = workspace.mode === "view";
  return (
    <div className="space-y-5" aria-label="Loading workspace data">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <ChatSkeleton className="h-4 w-32" />
          <ChatSkeleton className="h-3 w-56 max-w-[65vw]" />
        </div>
        <ChatSkeleton className="h-8 w-24 rounded-full" />
      </div>
      {isView ? (
        <>
          <ChatMetricSkeleton count={4} />
          <ChatChartSkeleton className="mt-0" />
          <ChatRowsSkeleton rows={4} columns={4} />
        </>
      ) : (
        <div className="space-y-4 rounded-2xl border border-border/60 p-4">
          {Array.from({ length: workspace.mode === "sale" ? 5 : 4 }, (_, index) => (
            <div key={index} className="space-y-2">
              <ChatSkeleton className="h-3 w-28" />
              <ChatSkeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <ChatSkeleton className="h-10 w-20 rounded-full" />
            <ChatSkeleton className="h-10 w-28 rounded-full" />
          </div>
        </div>
      )}
    </div>
  );
}

function ChatRecordSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading record">
      <div className="flex items-center gap-3">
        <ChatSkeleton className="size-10 rounded-xl" />
        <div className="flex-1 space-y-1.5">
          <ChatSkeleton className="h-4 w-36" />
          <ChatSkeleton className="h-3 w-52 max-w-full" />
        </div>
      </div>
      <div className="rounded-xl border border-border/60">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 border-b border-border/45 px-3 py-3 last:border-0"
          >
            <ChatSkeleton className="h-3 w-28" />
            <ChatSkeleton className="h-3 w-32 max-w-[45%]" />
          </div>
        ))}
      </div>
      <ChatRowsSkeleton rows={3} columns={4} />
    </div>
  );
}

function ChatWorkspace({
  section,
  thread,
  onStart,
  mode,
  onModeChange,
}: {
  section: ChatSection;
  thread: OmmarceThread | undefined;
  onStart: () => string;
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}) {
  const { addMessage, deleteThread } = useOmmarceChat();
  const store = useOmmarce();
  const { user } = useAuth();
  const chatDataLoading = store.workspaceLoading;
  const { role: accessRole, canOpen: canOpenAccess } = useAccess();
  const { selectedLocation } = useWorkspacePreferences();
  const branchRecords = store.branches;
  const branchNames = branchRecords.map((branch) => branch.name);
  const scopedChatData = useMemo(() => {
    const activeSales = store.sales.filter(saleIsActive);
    const sectionSales = section === "sales" ? store.sales : activeSales;
    if (selectedLocation === "All locations") return { ...store, sales: sectionSales };
    const sales = sectionSales.filter((sale) => sale.location === selectedLocation);
    const transfers = store.transfers.filter(
      (transfer) => transfer.from === selectedLocation || transfer.to === selectedLocation,
    );
    const customers = store.customers.filter((customer) => customer.location === selectedLocation);
    const payments = store.payments.filter((payment) => {
      const sale = store.sales.find((item) => item.id === payment.saleId);
      const transfer = store.transfers.find((item) => item.id === payment.transferId);
      return (
        sale?.location === selectedLocation ||
        transfer?.from === selectedLocation ||
        transfer?.to === selectedLocation ||
        (!payment.saleId &&
          !payment.transferId &&
          customers.some((customer) => customer.name === payment.customer))
      );
    });
    return {
      ...store,
      products: store.products.filter((product) => product.location === selectedLocation),
      sales,
      payments,
      transfers,
      customers,
      movements: store.movements.filter((movement) => movement.location === selectedLocation),
    };
  }, [section, selectedLocation, store]);
  const navigate = useNavigate();
  const info = chatSections[section];
  const Icon = info.Icon;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const responseVersion = useRef(0);
  const [replying, setReplying] = useState(false);
  const [inlineWorkspaces, setInlineWorkspaces] = useState<InlineWorkspace[]>([]);
  const [salesViewOpen, setSalesViewOpen] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [searchProductsOnly, setSearchProductsOnly] = useState(false);
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [searchReplies, setSearchReplies] = useState<SearchReply[]>([]);
  const [richReplies, setRichReplies] = useState<RichReply[]>([]);
  const [recordPreview, setRecordPreview] = useState<RecordPreview | null>(null);
  const [quickAction, setQuickAction] = useState<QuickAction | null>(null);
  const [quickActionSeed, setQuickActionSeed] = useState<QuickActionSeed>({});
  const [createPointOpen, setCreatePointOpen] = useState(false);
  const defaultWorkspaceContext = (target: ChatSection): InventoryWorkspaceContext | undefined =>
    target === "inventory"
      ? { kind: "products" }
      : target === "customers"
        ? { kind: "customers" }
        : target === "distribution"
          ? { kind: "locations" }
          : undefined;
  const openInline = (
    target: ChatSection,
    mode: "view" | "create" | "transfer" | "stock" = "view",
  ) => {
    if (!canOpenAccess(chatSections[target].path)) {
      store.notify("Your role cannot open this section");
      return;
    }
    setSalesViewOpen(false);
    if (target === "sales") {
      if (section !== "sales") navigate({ to: "/sales" });
      return;
    }
    setSearchMode(false);
    setSearchProductsOnly(false);
    setInlineWorkspaces((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        section: target,
        mode,
        context: mode === "view" ? defaultWorkspaceContext(target) : undefined,
        transferStep: mode === "transfer" ? "choose" : undefined,
        createStep: mode === "create" ? "choose" : undefined,
        stockStep: mode === "stock" ? "overview" : undefined,
        stockAction: mode === "stock" ? "receive" : undefined,
        afterMessageId: thread?.messages.at(-1)?.id,
      },
    ]);
  };
  const closeInline = (id: string) =>
    setInlineWorkspaces((current) => current.filter((workspace) => workspace.id !== id));
  const updateWorkspaceContext = (id: string, context: InventoryWorkspaceContext) =>
    setInlineWorkspaces((current) =>
      current.map((workspace) =>
        workspace.id === id
          ? { ...workspace, mode: "view", context, returnContext: undefined }
          : workspace,
      ),
    );
  const updateTransferStep = (id: string, transferStep: "choose" | "form") =>
    setInlineWorkspaces((current) =>
      current.map((workspace) =>
        workspace.id === id ? { ...workspace, transferStep } : workspace,
      ),
    );
  const updateCreateStep = (id: string, createStep: "choose" | "form") =>
    setInlineWorkspaces((current) =>
      current.map((workspace) => (workspace.id === id ? { ...workspace, createStep } : workspace)),
    );
  const updateStockStep = (
    id: string,
    stockStep: "overview" | "form",
    stockAction: StockAction = "receive",
  ) =>
    setInlineWorkspaces((current) =>
      current.map((workspace) =>
        workspace.id === id ? { ...workspace, stockStep, stockAction } : workspace,
      ),
    );
  const updateSaleStep = (id: string, saleStep: SaleStep) =>
    setInlineWorkspaces((current) =>
      current.map((workspace) => (workspace.id === id ? { ...workspace, saleStep } : workspace)),
    );
  const openSaleInline = (seed: QuickActionSeed = {}) => {
    if (accessRole === "Admin") {
      store.notify("Admins have read-only sales access");
      return;
    }
    setSalesViewOpen(false);
    setQuickAction(null);
    setQuickActionSeed({});
    setRecordPreview(null);
    setSearchMode(false);
    setSearchProductsOnly(false);
    const productLocation = seed.productId
      ? store.products.find((product) => product.id === seed.productId)?.location
      : undefined;
    const saleLocation =
      productLocation ?? (selectedLocation === "All locations" ? undefined : selectedLocation);
    setInlineWorkspaces((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        section: "sales",
        mode: "sale",
        saleStep: saleLocation ? "kind" : "branch",
        saleProductId: seed.productId,
        saleLocation,
        afterMessageId: thread?.messages.at(-1)?.id,
      },
    ]);
  };
  const openStockInline = (
    seed: QuickActionSeed = {},
    stockAction: StockAction = "receive",
    targetSection?: ChatSection,
  ) => {
    setQuickAction(null);
    setQuickActionSeed({});
    setRecordPreview(null);
    setSearchMode(false);
    setSearchProductsOnly(false);
    setInlineWorkspaces((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        section: targetSection ?? currentWorkspace?.section ?? section,
        mode: "stock",
        stockStep: "overview",
        stockAction,
        stockProductId: seed.productId,
        afterMessageId: thread?.messages.at(-1)?.id,
      },
    ]);
  };
  const openPointsWorkspace = (id: string) =>
    setInlineWorkspaces((current) =>
      current.map((workspace) =>
        workspace.id === id
          ? {
              ...workspace,
              section: "distribution",
              mode: "view",
              context: { kind: "locations" },
              stockStep: undefined,
              stockAction: undefined,
            }
          : workspace,
      ),
    );
  const openQuickAction = (action: QuickAction, seed: QuickActionSeed = {}) => {
    if (accessRole === "Admin" && !["stock", "transfer", "product"].includes(action)) {
      store.notify("Your role cannot perform this action");
      return;
    }
    if (action === "stock") {
      openStockInline(seed);
      return;
    }
    setQuickActionSeed(seed);
    setQuickAction(action);
  };
  const closeQuickAction = () => {
    setQuickAction(null);
    setQuickActionSeed({});
  };
  const closeAllDialogs = () => {
    setRecordPreview(null);
    closeQuickAction();
  };
  const startSearch = () => {
    const targetSection = currentWorkspace?.section ?? section;
    setProductSearchOpen(false);
    setSearchProductsOnly(targetSection === "inventory");
    setSearchMode(true);
  };
  const cancelSearch = () => {
    setSearchMode(false);
    setSearchProductsOnly(false);
  };
  const addDistributionPoint = (name: string) => {
    const normalized = name.trim();
    if (!normalized) return false;
    if (branchRecords.some((branch) => branch.name.toLowerCase() === normalized.toLowerCase())) {
      store.notify("That branch already exists");
      return false;
    }
    store.setBranches((current) => [
      ...current,
      { id: `BR-${Date.now()}`, name: normalized, active: true, imageUrls: [] },
    ]);
    return true;
  };
  const clearCurrentView = () => {
    responseVersion.current += 1;
    setInlineWorkspaces([]);
    setSalesViewOpen(false);
    setSearchMode(false);
    setSearchProductsOnly(false);
    setProductSearchOpen(false);
    setSearchReplies([]);
    setRichReplies([]);
    setRecordPreview(null);
    closeQuickAction();
    setReplying(false);
    if (thread) {
      deleteThread(thread.id);
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/chat/"))
        navigate({ to: info.path as never });
    }
  };
  useEffect(() => {
    if (mode !== "chat" || section !== "sales") return;
    try {
      if (readBrandedPreference(window.sessionStorage, "ommarce.sales.search-request") === "1") {
        window.sessionStorage.removeItem("ommarce.sales.search-request");
        startSearch();
      }
    } catch {
      // Session storage can be unavailable in private or restricted contexts.
    }
  }, [mode, section]);
  useEffect(() => {
    if (mode !== "chat" || section !== "sales") return;
    try {
      if (readBrandedPreference(window.sessionStorage, "ommarce.sales.record-request") === "1") {
        window.sessionStorage.removeItem("ommarce.sales.record-request");
        openSaleInline();
      }
    } catch {
      // Session storage can be unavailable in private or restricted contexts.
    }
  }, [mode, section]);
  const submit = (text: string, stayOnPage = false) => {
    const question = text.trim();
    if (!question) return;
    const isSearch = searchMode;
    const requestVersion = ++responseVersion.current;
    const id = thread?.id ?? onStart();
    addMessage(id, makeMessage("user", isSearch ? `Search: ${question}` : question));
    setReplying(true);
    const results = isSearch
      ? searchOmmarce(question, scopedChatData, searchProductsOnly ? "products" : undefined)
      : undefined;
    const richReply = results ? undefined : buildRichReply(question, section, scopedChatData);
    const answer = results
      ? searchAnswer(results)
      : (richReply?.summary ?? answerQuestion(question, section, scopedChatData));
    const response = makeMessage("assistant", answer);
    setSearchMode(false);
    setSearchProductsOnly(false);
    window.setTimeout(() => {
      if (requestVersion !== responseVersion.current) return;
      addMessage(id, response);
      if (results)
        setSearchReplies((current) => [
          ...current,
          { ...results, messageId: response.id, Icon: Search },
        ]);
      if (richReply)
        setRichReplies((current) => [...current, { ...richReply, messageId: response.id }]);
      setReplying(false);
    }, 450);
    if (!thread && !stayOnPage && !isSearch && !inlineWorkspaces.length)
      navigate({ to: "/chat/$threadId", params: { threadId: id } });
  };
  const currentWorkspace = inlineWorkspaces.at(-1);
  const currentWorkspaceContext =
    currentWorkspace?.mode === "view"
      ? (currentWorkspace.context ?? defaultWorkspaceContext(currentWorkspace.section))
      : undefined;
  const backFromWorkspace = (id: string) =>
    setInlineWorkspaces((current) => {
      const index = current.findIndex((workspace) => workspace.id === id);
      if (index < 0) return current;
      const workspace = current[index];
      if (!workspace) return current;
      if (workspace.mode === "transfer") return current.filter((item) => item.id !== id);
      if (workspace.mode === "create" && workspace.returnContext) {
        const next = [...current];
        next[index] = {
          ...workspace,
          mode: "view",
          context: workspace.returnContext,
          returnContext: undefined,
        };
        return next;
      }
      if (workspace.mode === "create") return current.filter((item) => item.id !== id);
      const context = workspace.context ?? defaultWorkspaceContext(workspace.section);
      if (context?.kind === "product") {
        const nextContext: InventoryWorkspaceContext =
          context.from === "location" && context.location
            ? { kind: "location", location: context.location }
            : { kind: "products" };
        const next = [...current];
        next[index] = { ...workspace, context: nextContext };
        return next;
      }
      if (context?.kind === "customer") {
        const next = [...current];
        next[index] = { ...workspace, context: { kind: "customers" } };
        return next;
      }
      if (context?.kind === "location") {
        const next = [...current];
        next[index] = { ...workspace, context: { kind: "locations" } };
        return next;
      }
      return current.filter((item) => item.id !== id);
    });
  const handleComposerAction = (action: ComposerAction) => {
    if (section === "sales" && action.kind === "view") {
      setSalesViewOpen((current) => !current);
      return;
    }
    if (action.kind === "quick" && action.quick === "sale") {
      openSaleInline(action.seed);
      return;
    }
    if (action.kind === "quick" && action.quick === "stock") {
      openStockInline(action.seed);
      return;
    }
    if (action.kind === "quick" && action.quick === "transfer" && !action.seed) {
      openInline(currentWorkspace?.section ?? section, "transfer");
      return;
    }
    if (action.kind === "quick" && action.quick) {
      openQuickAction(action.quick, action.seed);
      return;
    }
    if (action.kind === "create" && (currentWorkspace?.section ?? section) === "distribution") {
      setCreatePointOpen(true);
      return;
    }
    if (currentWorkspace && action.kind === "create") {
      const context = currentWorkspaceContext;
      setInlineWorkspaces((current) =>
        current.map((workspace) =>
          workspace.id === currentWorkspace.id
            ? { ...workspace, mode: "create", context: undefined, returnContext: context }
            : workspace,
        ),
      );
      return;
    }
    if (
      currentWorkspace &&
      action.kind === "view" &&
      (currentWorkspace.section === "inventory" || currentWorkspace.section === "distribution")
    ) {
      updateWorkspaceContext(currentWorkspace.id, { kind: "products" });
      return;
    }
    if (currentWorkspace && action.kind === "view" && currentWorkspace.section === "customers") {
      updateWorkspaceContext(currentWorkspace.id, { kind: "customers" });
      return;
    }
    openInline(section, action.kind as "view" | "create");
  };
  const canClear = Boolean(
    thread?.messages.length ||
    inlineWorkspaces.length ||
    salesViewOpen ||
    searchMode ||
    productSearchOpen ||
    searchReplies.length ||
    richReplies.length ||
    recordPreview ||
    quickAction ||
    replying,
  );
  const contextualSuggestions = currentWorkspace ? info.suggestions.slice(0, 3) : info.suggestions;
  const transferWorkspaceActive =
    (currentWorkspace?.mode === "sale" && currentWorkspace.saleStep === "form") ||
    (currentWorkspace?.mode === "transfer" && currentWorkspace.transferStep === "form") ||
    (currentWorkspace?.mode === "create" && currentWorkspace.createStep === "form") ||
    (currentWorkspace?.mode === "stock" && currentWorkspace.stockStep === "form");
  const activeComposerAction =
    section === "sales" && salesViewOpen
      ? "Sales"
      : section === "sales" && currentWorkspace?.section === "payments"
        ? "Payment"
        : section === "sales" && currentWorkspace?.section === "customers"
          ? "Customers"
          : section === "sales" && currentWorkspace?.section === "reports"
            ? "Report"
            : section === "customers" &&
                currentWorkspace?.section === "customers" &&
                currentWorkspace?.mode === "view"
              ? "Management"
              : (section === "payments" || section === "reports" || section === "overview") &&
                  currentWorkspace?.section === "reports"
                ? "Reports"
                : section === "payments" && currentWorkspace?.section === "payments"
                  ? "Payment"
                  : undefined;
  const composerBack = currentWorkspace ? () => backFromWorkspace(currentWorkspace.id) : undefined;
  const renderComposerActions = (mobile = false, replaceSearchWithClear = false) => (
    <ComposerActions
      section={section}
      workspaceSection={currentWorkspace?.section}
      workspaceMode={currentWorkspace?.mode}
      workspaceContext={currentWorkspaceContext}
      activeAction={activeComposerAction}
      onAction={handleComposerAction}
      onSection={(target) => openInline(target)}
      onSearch={startSearch}
      onBack={composerBack}
      replaceSearchWithClear={replaceSearchWithClear}
      onClear={clearCurrentView}
      actionsOverride={
        accessRole === "Admin"
          ? composerActions[section].filter(
              (action) =>
                action.kind === "focus" ||
                action.kind === "view" ||
                (action.section &&
                  (action.section === "payments" ||
                    canOpenAccess(chatSections[action.section].path))),
            )
          : mobile && section === "overview"
            ? overviewMobileComposerActions
            : undefined
      }
    />
  );
  const mobileAction =
    accessRole === "Admin" && section === "sales" ? undefined : chatHeaderActions[section];
  return (
    <div className="ommarce-chat-workspace mx-auto flex h-[calc(100dvh-112px-var(--ommarce-preview-inset))] min-h-[520px] w-full max-w-none flex-col sm:h-[calc(100dvh-120px-var(--ommarce-preview-inset))] md:h-[calc(100dvh-88px-var(--ommarce-preview-inset))]">
      {mobileAction && (
        <PageHeader
          title={info.label}
          mobileAction={
            section === "overview" ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Notifications"
                title="Notifications"
                className="size-9 rounded-full border border-border/60 bg-transparent p-0 text-foreground hover:bg-muted"
              >
                <Bell className="size-5" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={mobileAction.label}
                title={mobileAction.label}
                onClick={() => handleComposerAction(mobileAction)}
                className="h-8 gap-1.5 rounded-full border-0 bg-transparent px-2 text-[11px] font-semibold text-foreground hover:bg-muted"
              >
                <Plus className="size-3.5" />
                <span>{mobileAction.label}</span>
              </Button>
            )
          }
        />
      )}
      <Conversation className="min-h-0">
        <ConversationContent
          scrollClassName="ommarce-chat-scroll"
          className="w-full max-w-none gap-7 px-0 pb-5 pt-0"
        >
          {!thread?.messages.length && (
            <div
              className={
                section === "overview" ||
                section === "inventory" ||
                section === "sales" ||
                section === "customers"
                  ? "pt-0 pb-4 sm:pt-0 sm:pb-8"
                  : "py-6 sm:py-10"
              }
            >
              <div
                className={
                  section === "sales"
                    ? "hidden items-start justify-between gap-4 md:flex"
                    : "hidden min-w-0 md:block"
                }
              >
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold">
                    {section === "overview"
                      ? `Good to see you, ${userDisplayName(user) || "there"}.`
                      : section === "inventory"
                        ? "Inventory at a glance"
                        : section === "sales"
                          ? "Sales at a glance"
                          : section === "customers"
                            ? "Customers at a glance"
                            : `Let's talk ${info.label.toLowerCase()}.`}
                  </h2>
                </div>
              </div>
              {section === "overview" && (
                <>
                  {accessRole === "Admin" && <BasicSales loading={chatDataLoading} />}
                  {accessRole !== "Admin" &&
                    (chatDataLoading ? (
                      <ChatMetricSkeleton />
                    ) : (
                      <OverviewMetrics
                        products={scopedChatData.products}
                        sales={scopedChatData.sales}
                      />
                    ))}
                  {accessRole !== "Admin" &&
                    (chatDataLoading ? (
                      <ChatChartSkeleton className="hidden md:block" />
                    ) : (
                      <OverviewChart
                        sales={scopedChatData.sales}
                        payments={scopedChatData.payments}
                      />
                    ))}
                  {accessRole !== "Admin" && (
                    <OverviewShortcuts
                      onSelect={(shortcut) => {
                        if (shortcut === "sale") return openSaleInline();
                        if (shortcut === "product") return openInline("inventory", "create");
                        if (shortcut === "transfer") return openInline("inventory", "transfer");
                        if (shortcut === "customer") return openInline("customers", "create");
                        return openQuickAction("payment");
                      }}
                    />
                  )}
                </>
              )}
              {section === "inventory" && (
                <InventoryOverview
                  data={scopedChatData}
                  loading={chatDataLoading}
                  onProduct={() => openInline("inventory", "create")}
                  onTransfer={() => openInline("inventory", "transfer")}
                  onBranches={() => openInline("distribution")}
                />
              )}{" "}
              {section === "sales" && accessRole !== "Admin" && (
                <SalesOverview
                  data={scopedChatData}
                  salesPoint={
                    selectedLocation === "All locations" ? "All branches" : selectedLocation
                  }
                  loading={chatDataLoading}
                />
              )}{" "}
              {section === "sales" && (
                <SalesInlineBrowser
                  data={scopedChatData}
                  loading={chatDataLoading}
                  onOpenRecord={setRecordPreview}
                  onQuickAction={openQuickAction}
                  onCreateSale={() => openSaleInline()}
                />
              )}
              {section === "customers" && (
                <>
                  <CustomersOverview data={scopedChatData} loading={chatDataLoading} />
                  <CustomerBrowser
                    data={scopedChatData}
                    loading={chatDataLoading}
                    onNavigateCustomer={(customerId) =>
                      setRecordPreview({ kind: "customer", id: customerId })
                    }
                    onOpenRecord={setRecordPreview}
                  />
                </>
              )}
            </div>
          )}
          {inlineWorkspaces
            .filter((workspace) => !workspace.afterMessageId)
            .map((workspace) => (
              <InlineWorkspacePanel
                key={workspace.id}
                workspace={workspace}
                data={scopedChatData}
                loading={chatDataLoading}
                extraLocations={branchNames}
                onCreateDistributionPoint={addDistributionPoint}
                onQuickAction={openQuickAction}
                onBack={() => backFromWorkspace(workspace.id)}
                onClose={() => closeInline(workspace.id)}
                onTransferStepChange={(step) => updateTransferStep(workspace.id, step)}
                onCreateStepChange={(step) => updateCreateStep(workspace.id, step)}
                onStockStepChange={(step, action) => updateStockStep(workspace.id, step, action)}
                onSaleStepChange={(step) => updateSaleStep(workspace.id, step)}
                onOpenTransfer={() =>
                  setInlineWorkspaces((current) =>
                    current.map((item) =>
                      item.id === workspace.id
                        ? {
                            ...item,
                            mode: "transfer",
                            transferStep: "choose",
                            stockStep: undefined,
                          }
                        : item,
                    ),
                  )
                }
                onOpenProducts={() => updateWorkspaceContext(workspace.id, { kind: "products" })}
                onOpenPoints={() => openPointsWorkspace(workspace.id)}
                onContextChange={(context) => updateWorkspaceContext(workspace.id, context)}
                onOpenRecord={setRecordPreview}
              />
            ))}
          {thread?.messages.map((m) => {
            const richReply = richReplies.find((reply) => reply.messageId === m.id);
            const searchReply = searchReplies.find((reply) => reply.messageId === m.id);
            const ReplyIcon = richReply?.Icon ?? searchReply?.Icon ?? Icon;
            const isRichResponse = Boolean(richReply || searchReply);
            return (
              <div key={m.id} className="contents">
                <Message from={m.role} className={isRichResponse ? "max-w-full" : undefined}>
                  <div
                    className={cn(
                      m.role === "assistant" && !isRichResponse && "flex items-start gap-3",
                      isRichResponse && "relative w-full",
                    )}
                  >
                    {m.role === "assistant" && (
                      <span
                        className={`grid shrink-0 place-items-center rounded-full text-primary ${isRichResponse ? "absolute left-0 top-0 size-8" : "size-7"}`}
                      >
                        <ReplyIcon className={isRichResponse ? "size-5" : "size-4"} />
                      </span>
                    )}
                    <div
                      className={cn(
                        m.role === "assistant" && !isRichResponse && "min-w-0 flex-1",
                        isRichResponse && "w-full",
                      )}
                    >
                      <MessageContent
                        className={
                          m.role === "user"
                            ? "bg-foreground text-background"
                            : richReply || searchReply
                              ? "w-full max-w-none"
                              : ""
                        }
                      >
                        {richReply && (
                          <p className="mb-1 pl-10 text-[11px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
                            {richReply.title}
                          </p>
                        )}
                        {m.parts
                          .filter((part) => part.type === "text")
                          .map((part, i) =>
                            m.role === "assistant" ? (
                              <MessageResponse key={i}>{part.text}</MessageResponse>
                            ) : (
                              <span key={i} className="whitespace-pre-wrap">
                                {part.text}
                              </span>
                            ),
                          )}
                        {richReply && (
                          <RichReplyTable
                            reply={richReply}
                            data={scopedChatData}
                            onOpenRecord={setRecordPreview}
                          />
                        )}
                      </MessageContent>
                    </div>
                  </div>
                </Message>
                {searchReplies
                  .filter((reply) => reply.messageId === m.id)
                  .map((reply) => (
                    <SearchResults
                      key={reply.messageId}
                      results={reply}
                      onOpenRecord={setRecordPreview}
                    />
                  ))}
                {inlineWorkspaces
                  .filter((workspace) => workspace.afterMessageId === m.id)
                  .map((workspace) => (
                    <InlineWorkspacePanel
                      key={workspace.id}
                      workspace={workspace}
                      data={scopedChatData}
                      loading={chatDataLoading}
                      extraLocations={branchNames}
                      onCreateDistributionPoint={addDistributionPoint}
                      onQuickAction={openQuickAction}
                      onBack={() => backFromWorkspace(workspace.id)}
                      onClose={() => closeInline(workspace.id)}
                      onTransferStepChange={(step) => updateTransferStep(workspace.id, step)}
                      onCreateStepChange={(step) => updateCreateStep(workspace.id, step)}
                      onStockStepChange={(step, action) =>
                        updateStockStep(workspace.id, step, action)
                      }
                      onSaleStepChange={(step) => updateSaleStep(workspace.id, step)}
                      onOpenTransfer={() =>
                        setInlineWorkspaces((current) =>
                          current.map((item) =>
                            item.id === workspace.id
                              ? {
                                  ...item,
                                  mode: "transfer",
                                  transferStep: "choose",
                                  stockStep: undefined,
                                }
                              : item,
                          ),
                        )
                      }
                      onOpenProducts={() =>
                        updateWorkspaceContext(workspace.id, { kind: "products" })
                      }
                      onOpenPoints={() => openPointsWorkspace(workspace.id)}
                      onContextChange={(context) => updateWorkspaceContext(workspace.id, context)}
                      onOpenRecord={setRecordPreview}
                    />
                  ))}
              </div>
            );
          })}
          {replying && (
            <Message from="assistant">
              <div className="flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full text-primary">
                  <Icon className="size-4" />
                </span>
                <span role="status" className="text-sm text-muted-foreground">
                  Looking at your records…
                </span>
              </div>
            </Message>
          )}
        </ConversationContent>
      </Conversation>
      {!transferWorkspaceActive && !searchMode && (
        <SuggestionStrip
          suggestions={contextualSuggestions}
          onAsk={(prompt) => submit(prompt, true)}
        />
      )}
      {!transferWorkspaceActive && (
        <div className="ommarce-chat-composer mx-auto w-full max-w-3xl shrink-0 pb-1 pt-2 md:pb-3">
          <ChatComposer
            inputRef={textarea}
            placeholder={
              searchMode
                ? searchProductsOnly
                  ? "Search for a product…"
                  : "Search products, customers, sales, and payments…"
                : `Ask about ${info.label.toLowerCase()}…`
            }
            onSubmit={submit}
            replying={replying}
            trailingActions={
              <>
                {searchMode && searchProductsOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Expand product search"
                    title="Expand product search"
                    onClick={() => setProductSearchOpen(true)}
                    className="size-8 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <SlidersHorizontal className="size-4" />
                  </Button>
                )}
                {searchMode && (
                  <span className="inline-flex h-7 items-center gap-1 rounded-full border border-border/80 px-1.5 text-[11px] font-medium text-muted-foreground">
                    <Search className="size-3" />
                    <span>{searchProductsOnly ? "Search product" : "Search"}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title={searchProductsOnly ? "Exit product search" : "Exit search"}
                      onClick={cancelSearch}
                      className="size-5 rounded-full p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                    >
                      <X className="size-3" />
                    </Button>
                  </span>
                )}
                {!searchMode && section === "sales" && accessRole !== "Admin" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openSaleInline()}
                    className="h-8 gap-1 rounded-full px-2.5 text-[11px] font-semibold"
                  >
                    <Plus className="size-3.5" />
                    Record
                  </Button>
                )}
              </>
            }
          >
            {searchMode ? (
              <div className="flex min-w-0 flex-1 items-center gap-1.5 px-1 text-[11px] font-medium text-primary">
                <Search className="size-3.5" />
                <span>{searchProductsOnly ? "Search product" : "Search"}</span>
              </div>
            ) : (
              <>
                <div className="hidden min-w-0 flex-1 md:flex">{renderComposerActions()}</div>
                <div className="ommarce-mobile-composer-actions flex min-w-0 flex-1 items-center justify-end md:hidden">
                  {renderComposerActions(true, canClear)}
                </div>
              </>
            )}
          </ChatComposer>
        </div>
      )}
      {productSearchOpen && (
        <ProductSearchDialog
          data={scopedChatData}
          loading={chatDataLoading}
          onClose={() => setProductSearchOpen(false)}
          onOpenRecord={(record) => {
            setProductSearchOpen(false);
            setRecordPreview(record);
          }}
        />
      )}
      {recordPreview && (
        <RecordPreviewDialog
          record={recordPreview}
          loading={chatDataLoading}
          nestedAction={quickAction ?? undefined}
          nestedSeed={quickActionSeed}
          onClose={closeAllDialogs}
          onBack={quickAction ? closeQuickAction : undefined}
          onQuickAction={openQuickAction}
        />
      )}{" "}
      {!recordPreview && !productSearchOpen && quickAction && (
        <QuickActionDialog
          action={quickAction}
          seed={quickActionSeed}
          onClose={closeAllDialogs}
          loading={chatDataLoading}
        />
      )}{" "}
      {createPointOpen && (
        <CreateDistributionPointDialog
          onCreate={(name) => {
            const created = addDistributionPoint(name);
            if (created) setCreatePointOpen(false);
            return created;
          }}
          onClose={() => setCreatePointOpen(false)}
        />
      )}
      <ModeSwitcher
        mode={mode}
        onModeChange={onModeChange}
        canClear={canClear && !transferWorkspaceActive}
        onClear={clearCurrentView}
      />
    </div>
  );
}

function InlineWorkspacePanel({
  workspace,
  data,
  loading = false,
  extraLocations,
  onCreateDistributionPoint,
  onQuickAction,
  onBack,
  onClose,
  onTransferStepChange,
  onCreateStepChange,
  onStockStepChange,
  onSaleStepChange,
  onOpenTransfer,
  onOpenProducts,
  onOpenPoints,
  onContextChange,
  onOpenRecord,
}: {
  workspace: InlineWorkspace;
  data: OmmarceData;
  loading?: boolean;
  extraLocations?: string[];
  onCreateDistributionPoint?: (name: string) => boolean;
  onQuickAction?: (action: QuickAction, seed?: QuickActionSeed) => void;
  onBack: () => void;
  onClose: () => void;
  onTransferStepChange?: (step: "choose" | "form") => void;
  onCreateStepChange?: (step: "choose" | "form") => void;
  onStockStepChange?: (step: "overview" | "form", action?: StockAction) => void;
  onSaleStepChange?: (step: SaleStep) => void;
  onOpenTransfer?: () => void;
  onOpenProducts?: () => void;
  onOpenPoints?: () => void;
  onContextChange: (context: InventoryWorkspaceContext) => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const { scrollToBottom } = useStickToBottomContext();
  const context =
    workspace.context ??
    (workspace.section === "inventory"
      ? { kind: "products" }
      : workspace.section === "customers"
        ? { kind: "customers" }
        : workspace.section === "distribution"
          ? { kind: "locations" }
          : undefined);
  const product =
    context?.kind === "product"
      ? data.products.find((item) => item.id === context.productId)
      : undefined;
  const customerRecord =
    context?.kind === "customer"
      ? data.customers.find((item) => item.id === context.customerId)
      : undefined;
  const [createChoice, setCreateChoice] = useState<"product" | "send" | "customer" | null>(null);
  const label =
    workspace.mode === "sale"
      ? "Record sale"
      : workspace.mode === "transfer"
        ? "Transfer stock"
        : workspace.mode === "stock"
          ? workspace.stockStep === "form"
            ? workspace.stockAction === "adjust"
              ? "Adjust stock"
              : workspace.stockAction === "out-of-stock"
                ? "Mark out of stock"
                : "Receive stock"
            : "Stock management"
          : workspace.mode === "create" &&
              workspace.createStep === "form" &&
              workspace.section === "inventory"
            ? createChoice === "send"
              ? "Transfer stock"
              : "Add product"
            : workspace.mode === "create" &&
                workspace.createStep === "form" &&
                workspace.section === "customers"
              ? "Add customer"
              : workspace.mode === "create"
                ? (createActions[workspace.section] ??
                  "Add " + chatSections[workspace.section].label)
                : product
                  ? `Product · ${product.name}`
                  : customerRecord
                    ? `Customer · ${customerRecord.name}`
                    : context?.kind === "customer"
                      ? "Customer"
                      : context?.kind === "location"
                        ? context.location
                        : context?.kind === "products"
                          ? "Products"
                          : context?.kind === "customers"
                            ? "Customers"
                            : chatSections[workspace.section].label;
  const chooseCreate = (choice: "product" | "send" | "customer") => {
    setCreateChoice(choice);
    onCreateStepChange?.(choice === "product" || choice === "customer" ? "form" : "choose");
  };
  const backToCreateOptions = () => {
    setCreateChoice(null);
    onCreateStepChange?.("choose");
  };
  const content = loading ? (
    <ChatInlineWorkspaceSkeleton workspace={workspace} />
  ) : workspace.mode === "view" ? (
    <InlineSummary
      section={workspace.section}
      data={data}
      context={context}
      extraLocations={extraLocations}
      onContextChange={onContextChange}
      onOpenRecord={onOpenRecord}
      onQuickAction={onQuickAction}
    />
  ) : workspace.mode === "sale" ? (
    <InlineSaleWorkspace
      initialProductId={workspace.saleProductId}
      initialBranch={workspace.saleLocation}
      step={workspace.saleStep ?? "branch"}
      onStepChange={onSaleStepChange ?? (() => {})}
      onClose={onBack}
    />
  ) : workspace.mode === "transfer" ? (
    <QuickTransferDialog onClose={onBack} onStepChange={onTransferStepChange} embedded />
  ) : workspace.mode === "stock" ? (
    <InlineStockWorkspace
      step={workspace.stockStep ?? "overview"}
      action={workspace.stockAction ?? "receive"}
      initialProductId={workspace.stockProductId}
      onStepChange={onStockStepChange ?? (() => {})}
      onOpenTransfer={onOpenTransfer ?? (() => {})}
      onOpenProducts={onOpenProducts ?? (() => {})}
      onOpenPoints={onOpenPoints ?? (() => {})}
      onClose={onBack}
    />
  ) : workspace.section === "customers" && createChoice === "customer" ? (
    <InlineCustomerForm
      onCancel={backToCreateOptions}
      onComplete={() => onContextChange({ kind: "customers" })}
    />
  ) : workspace.section === "customers" ? (
    <CreateCustomerMenu onSelect={() => chooseCreate("customer")} />
  ) : workspace.section === "distribution" ? (
    <CreateDistributionPointMenu
      onCreate={(name) => onCreateDistributionPoint?.(name) ?? false}
      onDone={() => onContextChange({ kind: "locations" })}
    />
  ) : createChoice === "product" ? (
    <InlineProductForm
      onCancel={backToCreateOptions}
      onComplete={() => onContextChange({ kind: "products" })}
    />
  ) : createChoice === "send" ? (
    <QuickTransferDialog
      onClose={onBack}
      onBack={backToCreateOptions}
      onStepChange={onCreateStepChange}
      embedded
    />
  ) : (
    <CreateInventoryMenu onSelect={chooseCreate} />
  );

  useEffect(() => {
    const firstFrame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        void scrollToBottom();
      });
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [scrollToBottom]);

  return (
    <div className={cn("py-4 sm:py-6", createChoice === "product" && "ommarce-product-form-panel")}>
      <div className="mb-2 flex items-center gap-3">
        <span className="h-px flex-1 bg-border/70" />
        <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={"Close " + label}
          onClick={onClose}
          className="size-7 shrink-0 rounded-full p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <div className="min-w-0">{content}</div>
    </div>
  );
}

type InlineProductFormValues = {
  name: string;
  code: string;
  category: string;
  stock: string;
  buy: string;
  price: string;
  discount: string;
  threshold: string;
};
const nonNegativeNumber = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};
function InlineProductForm({
  onCancel,
  onComplete,
}: {
  onCancel: () => void;
  onComplete: (product: Product) => void;
}) {
  const { products, branches, setProducts, notify } = useOmmarce();
  const { role } = useAccess();
  const { selectedLocation: createLocation } = useWorkspacePreferences();
  const [productLocation, setProductLocation] = useState(
    createLocation === "All locations" ? (branches[0]?.name ?? "") : createLocation,
  );
  const [form, setForm] = useState<InlineProductFormValues>({
    name: "",
    code: "",
    category: "Uncategorized",
    stock: "0",
    buy: "0",
    price: "0",
    discount: "0",
    threshold: "5",
  });
  const [imageDrafts, setImageDrafts] = useState<ProductImageDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedProduct, setSavedProduct] = useState<Product | null>(null);
  const imageObjectUrls = useRef(new Set<string>());
  const imagePreviews = imageDrafts.map((draft) => draft.preview);
  useEffect(
    () => () => {
      imageObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  const update = (key: keyof InlineProductFormValues) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    const options = branches
      .filter(
        (branch) =>
          branch.active && (createLocation === "All locations" || branch.name === createLocation),
      )
      .map((branch) => branch.name);
    if (!options.includes(productLocation)) setProductLocation(options[0] ?? "");
  }, [branches, createLocation, productLocation]);
  const selectImages = (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(0, 5 - imageDrafts.length);
    const next = Array.from(files)
      .slice(0, remaining)
      .map((file) => {
        const preview = URL.createObjectURL(file);
        imageObjectUrls.current.add(preview);
        return { preview, file };
      });
    setImageDrafts((current) => [...current, ...next]);
  };
  const removeImage = (index: number) =>
    setImageDrafts((current) => {
      const draft = current[index];
      if (draft?.file) {
        URL.revokeObjectURL(draft.preview);
        imageObjectUrls.current.delete(draft.preview);
      }
      return current.filter((_, i) => i !== index);
    });
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const code = form.code.trim();
    if (!name || !code) {
      notify("Name and product code are required");
      return;
    }
    if (
      products.some(
        (product) =>
          product.location === productLocation && product.code.toLowerCase() === code.toLowerCase(),
      )
    ) {
      notify(`Product code must be unique at ${productLocation}`);
      return;
    }
    setSaving(true);
    const imageFiles = role ? imageDrafts.flatMap((draft) => (draft.file ? [draft.file] : [])) : [];
    let imageUrls: string[] = [];
    let imageUploadFailed = false;
    let imageUploadConfigured = true;
    try {
      const upload = await uploadProductImages(imageFiles);
      imageUrls = upload.urls;
      imageUploadFailed = upload.failed > 0;
      imageUploadConfigured = upload.configured;
    } catch {
      imageUploadFailed = imageFiles.length > 0;
    }
    const id = `P${Date.now()}`;
    const product: Product = {
      id,
      name,
      code,
      category: form.category,
      stock: nonNegativeNumber(form.stock),
      buy: nonNegativeNumber(form.buy),
      price: nonNegativeNumber(form.price),
      discount: Math.min(100, nonNegativeNumber(form.discount)),
      location: productLocation,
      threshold: nonNegativeNumber(form.threshold),
      imageUrls,
    };
    setProducts((all) => [product, ...all]);
    setSaving(false);
    setSavedProduct(product);
    notify(
      imageUploadFailed
        ? imageUploadConfigured
          ? "Product saved, but one or more images could not be uploaded."
          : "Product saved. Configure Cloudinary to upload images."
        : `Product added to ${productLocation}`,
    );
  };
  if (savedProduct)
    return (
      <InlineSaveSuccess
        title="Product added"
        detail={`${savedProduct.name} is now in ${savedProduct.location}.`}
        onDone={() => onComplete(savedProduct)}
      />
    );
  return (
    <form onSubmit={save} className="flex min-h-full flex-1 flex-col gap-5">
      {createLocation === "All locations" ? (
        <label className="block text-sm font-medium">
          Add product to
          <Select
            value={productLocation}
            options={branches.filter((branch) => branch.active).map((branch) => branch.name)}
            onChange={setProductLocation}
          />
        </label>
      ) : (
        <p className="text-base font-semibold">{productLocation}</p>
      )}
      <ProductImagePicker
        images={imagePreviews}
        onSelect={selectImages}
        onRemove={removeImage}
        edgeToEdge
      />
      <div className="space-y-4">
        <Field label="Product name" required value={form.name} onChange={update("name")} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Unique code" required value={form.code} onChange={update("code")} />
          <Field
            label="Quantity in stock"
            type="number"
            min={0}
            value={form.stock}
            onChange={update("stock")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Purchase price (UGX)"
            type="number"
            min={0}
            value={form.buy}
            onChange={update("buy")}
          />
          <Field
            label="Selling price (UGX)"
            type="number"
            min={0}
            value={form.price}
            onChange={update("price")}
          />
        </div>
      </div>
      <div className="mt-auto flex justify-center pt-5">
        <div className="flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-[46px] rounded-full px-5"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={saving}
            loadingText="Saving…"
            className="h-[46px] rounded-full px-6"
          >
            <Plus className="size-4" />
            Save product
          </Button>
        </div>
      </div>
    </form>
  );
}

function CreateCustomerMenu({ onSelect }: { onSelect: () => void }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Choose what to create</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Add a customer profile so purchases, payments, and balances stay connected.
        </p>
      </div>
      <button
        type="button"
        onClick={onSelect}
        className="group flex w-full items-center gap-3 rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground group-hover:text-primary">
          <UsersRound className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">New customer</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            Save contact details and make the account available when recording a sale.
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  );
}

function InlineCustomerForm({
  onCancel,
  onComplete,
  forcedBranch,
  completeImmediately = false,
}: {
  onCancel: () => void;
  onComplete: (customer: Customer) => void;
  forcedBranch?: string;
  completeImmediately?: boolean;
}) {
  const { customers, createCustomer, notify, branches } = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const branchOptions = branches.filter((branch) => branch.active).map((branch) => branch.name);
  const defaultCustomerBranch =
    forcedBranch ??
    (selectedLocation === "All locations" ? defaultBranchName(branches) : selectedLocation);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    location: defaultCustomerBranch,
  });
  useEffect(() => {
    if (!form.location && defaultCustomerBranch) {
      setForm((current) => ({ ...current, location: defaultCustomerBranch }));
    }
  }, [defaultCustomerBranch, form.location]);
  const [saving, setSaving] = useState(false);
  const [savedCustomer, setSavedCustomer] = useState<Customer | null>(null);
  const update = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    if (!name || !phone || !form.location) {
      notify("Name, phone, and branch are required");
      return;
    }
    if (customers.some((customer) => customer.phone.trim().toLowerCase() === phone.toLowerCase())) {
      notify("A customer with that phone already exists");
      return;
    }
    setSaving(true);
    const customer = await createCustomer({
      name,
      phone,
      email: form.email,
      location: form.location,
    });
    setSaving(false);
    if (!customer) return;
    if (completeImmediately) {
      onComplete(customer);
      return;
    }
    setSavedCustomer(customer);
  };
  if (savedCustomer)
    return (
      <InlineSaveSuccess
        title="Customer added"
        detail={`${savedCustomer.name} is now in your customer directory.`}
        onDone={() => onComplete(savedCustomer)}
      />
    );
  return (
    <form onSubmit={save} className="flex min-h-full flex-1 flex-col gap-5">
      <div>
        <p className="text-sm font-semibold">New customer</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Keep the customer profile ready for sales, payments, and follow-up.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          required
          value={form.name}
          onChange={update("name")}
          placeholder="e.g. Amara Johnson"
        />
        <Field
          label="Phone"
          required
          value={form.phone}
          onChange={update("phone")}
          placeholder="e.g. +233 24 555 0184"
        />
        <Field
          label="Email"
          value={form.email}
          onChange={update("email")}
          placeholder="name@example.com"
        />
        {forcedBranch || selectedLocation !== "All locations" ? (
          <p className="self-end text-sm text-muted-foreground">
            Branch: <span className="font-medium text-foreground">{form.location}</span>
          </p>
        ) : (
          <label className="block text-sm font-medium">
            Branch
            <Select
              label="Branch"
              value={form.location}
              options={branchOptions}
              onChange={update("location")}
              className="w-full"
            />
          </label>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Phone numbers must be unique so the right customer is selected when a sale is recorded.
      </p>
      <div className="mt-auto flex justify-center gap-3 pt-5">
        <Button type="button" variant="outline" onClick={onCancel} className="rounded-full px-5">
          Cancel
        </Button>
        <Button type="submit" loading={saving} loadingText="Saving…" className="rounded-full px-6">
          <Plus className="size-4" />
          Save customer
        </Button>
      </div>
    </form>
  );
}

function InlineStockWorkspace({
  step,
  action,
  initialProductId,
  onStepChange,
  onOpenTransfer,
  onOpenPoints,
  onOpenProducts,
  onClose,
}: {
  step: "overview" | "form";
  action: StockAction;
  initialProductId?: string;
  onStepChange: (step: "overview" | "form", action?: StockAction) => void;
  onOpenTransfer: () => void;
  onOpenPoints: () => void;
  onOpenProducts: () => void;
  onClose: () => void;
}) {
  if (step === "form")
    return (
      <QuickStockDialog
        initialProductId={initialProductId}
        initialAction={action}
        onClose={onClose}
        onBack={() => onStepChange("overview", action)}
        embedded
      />
    );
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Stock management</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose the stock action you want to take.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onStepChange("form", "receive")}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <PackagePlus className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Receive stock</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add incoming quantities to a product.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onStepChange("form", "adjust")}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <SlidersHorizontal className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Adjust stock</p>
          <p className="mt-1 text-xs text-muted-foreground">Correct or reconcile a quantity.</p>
        </button>
        <button
          type="button"
          onClick={() => onStepChange("form", "out-of-stock")}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <X className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Mark out of stock</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Select one product and set its available stock to zero.
          </p>
        </button>
        <button
          type="button"
          onClick={onOpenTransfer}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <ArrowRightLeft className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Transfer stock</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Move one or many products between branches.
          </p>
        </button>
        <button
          type="button"
          onClick={onOpenPoints}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <MapPin className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Manage by branch</p>
          <p className="mt-1 text-xs text-muted-foreground">Browse stock grouped by branch.</p>
        </button>
        <button
          type="button"
          onClick={onOpenProducts}
          className="rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground">
            <Boxes className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Products</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Browse product records and manage stock.
          </p>
        </button>
      </div>
    </div>
  );
}
function CreateInventoryMenu({ onSelect }: { onSelect: (choice: "product" | "send") => void }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Choose what to create</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Start with a product or transfer stock to another branch.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelect("product")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
            <Boxes className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Product</p>
          <p className="mt-1 text-xs text-muted-foreground">Add a new product to your inventory.</p>
        </button>
        <button
          type="button"
          onClick={() => onSelect("send")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
            <ArrowRightLeft className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Transfer stock</p>
          <p className="mt-1 text-xs text-muted-foreground">Move stock to another branch.</p>
        </button>
      </div>
    </div>
  );
}

type InlineSaleLine = { productId: string; qty: number };
function CustomerPicker({
  customers,
  value,
  onSelect,
  onClear,
  onCreate,
}: {
  customers: Customer[];
  value: string;
  onSelect: (name: string) => void;
  onClear?: () => void;
  onCreate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(8);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const uniqueCustomers = Array.from(
      new Map(
        customers.map((customer) => [customer.name.trim().toLowerCase() || customer.id, customer]),
      ).values(),
    );
    return uniqueCustomers
      .filter(
        (customer) =>
          !term ||
          `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(term),
      )
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [customers, query]);
  const visibleCustomers = filtered.slice(0, visibleCount);
  const choose = (name: string) => {
    onSelect(name);
    setQuery("");
    setVisibleCount(8);
    setOpen(false);
  };
  return (
    <>
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-3">
        <p className="text-xs font-semibold">Customer</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {value
            ? "Customer selected for this sale."
            : "Select an existing customer for this sale."}
        </p>
        {value ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5">
            <p className="truncate text-sm font-semibold">{value}</p>
            {onClear && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove customer"
                onClick={onClear}
                className="size-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(true)}
              className="h-11 min-w-0 justify-start gap-2 rounded-xl border-input bg-background px-3 font-normal text-muted-foreground hover:bg-muted/20"
            >
              <Search className="size-4 shrink-0" />
              <span className="truncate">Search or select a customer…</span>
            </Button>
            {onCreate && (
              <Button
                type="button"
                onClick={onCreate}
                className="h-11 min-w-0 justify-center gap-2 rounded-xl px-3"
              >
                <Plus className="size-4" />
                <span className="truncate">Walk-in customer</span>
              </Button>
            )}
          </div>
        )}
      </div>
      {open && (
        <Dialog
          title="Customer"
          onClose={() => setOpen(false)}
          wide
          hideHeader
          showNavigation={false}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-[Nunito] text-xl font-semibold">Customer</h2>
              <Button
                type="button"
                aria-label="Close customer picker"
                title="Close customer picker"
                onClick={() => setOpen(false)}
                className="size-12 shrink-0 rounded-full bg-black p-0 text-white hover:bg-black/85"
              >
                <X className="size-5" />
              </Button>
            </div>
            <label className="flex h-12 items-center gap-3 rounded-2xl border border-border/70 bg-muted/10 px-4 transition-colors focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10">
              <Search className="size-5 shrink-0 text-muted-foreground" />
              <input
                aria-label="Search customers"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(8);
                }}
                placeholder="Search"
                className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </label>
            {onCreate && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpen(false);
                  onCreate();
                }}
                className="h-11 w-full justify-start gap-2 rounded-xl border-dashed px-3"
              >
                <Plus className="size-4" />
                Walk-in customer
              </Button>
            )}
            <div className="space-y-2">
              {visibleCustomers.length ? (
                visibleCustomers.map((customer) => (
                  <button
                    type="button"
                    key={customer.id}
                    onClick={() => choose(customer.name)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background px-4 py-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/20"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{customer.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {customer.email || "No email"}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{customer.phone}</span>
                  </button>
                ))
              ) : (
                <p className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center text-sm text-muted-foreground">
                  No customer found.
                </p>
              )}
            </div>
            {visibleCount < filtered.length && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setVisibleCount((current) => Math.min(current + 8, filtered.length))
                  }
                  className="rounded-full px-5"
                >
                  Load more
                </Button>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}

function SaleBranchBrowser({
  branchOptions,
  products,
  onSelect,
}: {
  branchOptions: string[];
  products: Product[];
  onSelect: (branch: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Browse branches</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose the branch where this sale will be recorded.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {branchOptions.map((branch) => {
          const branchProducts = products.filter(
            (product) => product.active !== false && product.location === branch,
          );
          const units = branchProducts.reduce((sum, product) => sum + product.stock, 0);
          const low = branchProducts.filter((product) => product.stock <= product.threshold).length;
          return (
            <button
              key={branch}
              type="button"
              aria-label={`Select ${branch}`}
              onClick={() => onSelect(branch)}
              className="group rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-muted text-primary">
                  <MapPin className="size-4" />
                </span>
                <ArrowRight className="mt-1 size-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-3 truncate text-sm font-semibold">{branch}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {branchProducts.length} product{branchProducts.length === 1 ? "" : "s"} ·{" "}
                {units.toLocaleString()} units
              </p>
              <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                {low ? `${low} need${low === 1 ? "s" : ""} attention` : "Stock looks healthy"}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function InlineSaleWorkspace({
  initialProductId,
  initialBranch,
  step,
  onStepChange,
  onClose,
}: {
  initialProductId?: string;
  initialBranch?: string;
  step: SaleStep;
  onStepChange: (step: SaleStep) => void;
  onClose: () => void;
}) {
  const { products, branches, customers, createSale, notify } = useOmmarce();
  const { user } = useAuth();
  const { selectedLocation } = useWorkspacePreferences();
  const priceFor = (product: Product) => product.price * (1 - product.discount / 100);
  const initialProduct = products.find((product) => product.id === initialProductId);
  const [kind, setKind] = useState<SaleKind>("single");
  const [branch, setBranch] = useState(
    initialBranch ??
      (selectedLocation === "All locations" ? (branches[0]?.name ?? "") : selectedLocation),
  );
  const [customer, setCustomer] = useState("");
  const [customerCreateOpen, setCustomerCreateOpen] = useState(false);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [visibleProductCount, setVisibleProductCount] = useState(8);
  const [productQuery, setProductQuery] = useState("");
  const [singleProductId, setSingleProductId] = useState(initialProductId ?? "");
  const [singlePrice, setSinglePrice] = useState(
    initialProduct ? String(priceFor(initialProduct)) : "",
  );
  const [lines, setLines] = useState<InlineSaleLine[]>(
    initialProductId ? [{ productId: initialProductId, qty: 1 }] : [],
  );
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("Mobile Money");
  const [fulfillment, setFulfillment] = useState("Not Collected");
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [saleNotes, setSaleNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ title: string; detail: string } | null>(null);
  const branchOptions = useMemo(() => {
    const branchRecords = branches;
    const options = branchRecords
      .filter(
        (branch) =>
          branch.active &&
          (selectedLocation === "All locations" || branch.name === selectedLocation),
      )
      .map((branch) => branch.name);
    return options;
  }, [branches, selectedLocation]);
  useEffect(() => {
    if (!branchOptions.includes(branch)) setBranch(branchOptions[0] ?? "");
  }, [branch, branchOptions]);
  const branchProducts = useMemo(
    () =>
      products.filter(
        (product) => product.active !== false && product.location === branch && product.stock > 0,
      ),
    [branch, products],
  );
  const branchCustomers = useMemo(
    () => customers.filter((item) => item.location === branch),
    [branch, customers],
  );
  const filteredProducts = useMemo(() => {
    const terms = productQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return branchProducts.filter((product) =>
      terms.every((term) =>
        `${product.name} ${product.code} ${product.category}`.toLowerCase().includes(term),
      ),
    );
  }, [branchProducts, productQuery]);
  const visibleProducts = filteredProducts.slice(0, visibleProductCount);
  const selectedLines = useMemo(
    () =>
      kind === "single"
        ? singleProductId
          ? ([
              {
                productId: singleProductId,
                qty: Number(lines.find((line) => line.productId === singleProductId)?.qty ?? 1),
              },
            ] as InlineSaleLine[])
          : []
        : lines,
    [kind, lines, singleProductId],
  );
  const lineProducts = useMemo(
    () =>
      selectedLines
        .map((line) => {
          const product = branchProducts.find((item) => item.id === line.productId);
          return product ? { ...line, product } : null;
        })
        .filter((line): line is InlineSaleLine & { product: Product } => Boolean(line)),
    [branchProducts, selectedLines],
  );
  const selectedProduct = lineProducts[0]?.product;
  const effectiveSinglePrice = selectedProduct
    ? Number(singlePrice) > 0
      ? Number(singlePrice)
      : priceFor(selectedProduct)
    : 0;
  const subtotal = lineProducts.reduce(
    (sum, line) =>
      sum +
      (kind === "single" ? effectiveSinglePrice : priceFor(line.product)) * line.qty,
    0,
  );
  const discountAmount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const discountPercent = subtotal > 0 ? (discountAmount / subtotal) * 100 : 0;
  const discountFactor = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;
  const total = subtotal - discountAmount;
  useEffect(() => {
    if (singleProductId && !singlePrice) {
      const product = products.find((item) => item.id === singleProductId);
      if (product) setSinglePrice(String(priceFor(product)));
    }
  }, [products, singleProductId, singlePrice]);
  const updateQuantity = (productId: string, value: string) =>
    setLines((current) =>
      current.map((line) => {
        if (line.productId !== productId) return line;
        const next = value === "" ? 0 : Math.max(0, Number(value) || 0);
        const product = branchProducts.find((item) => item.id === productId);
        return { ...line, qty: Math.min(product?.stock ?? next, next) };
      }),
    );
  const toggleBulkProduct = (productId: string, checked: boolean) =>
    setLines((current) =>
      checked
        ? [...current.filter((line) => line.productId !== productId), { productId, qty: 1 }]
        : current.filter((line) => line.productId !== productId),
    );
  const chooseProduct = (product: Product) => {
    if (kind === "single") {
      setSingleProductId(product.id);
      setLines([{ productId: product.id, qty: 1 }]);
      setSinglePrice(String(priceFor(product)));
      setProductPickerOpen(false);
      return;
    }
    toggleBulkProduct(product.id, !selectedLines.some((line) => line.productId === product.id));
  };
  const chooseKind = (next: SaleKind) => {
    setKind(next);
    if (
      next === "bulk" &&
      singleProductId &&
      !lines.some((line) => line.productId === singleProductId)
    )
      setLines((current) => [...current, { productId: singleProductId, qty: 1 }]);
    onStepChange("form");
  };
  const chooseBranch = (next: string) => {
    setBranch(next);
    setCustomer("");
    setSingleProductId("");
    setSinglePrice("");
    setLines([]);
    onStepChange("kind");
  };
  const selectCustomer = (name: string) => {
    setCustomer(name);
  };
  const save = async () => {
    if (saving) return;
    if (!branch || !branchOptions.includes(branch)) {
      notify("Choose an available branch");
      return;
    }
    if (!lineProducts.length) {
      notify("Choose a product from this branch");
      return;
    }
    if (
      lineProducts.some(
        (line) => !Number.isInteger(line.qty) || line.qty < 1 || line.qty > line.product.stock,
      )
    ) {
      notify("Check each quantity against available stock");
      return;
    }
    if (!customer) {
      notify("Choose a customer");
      return;
    }
    const initialPayment = Number(paid);
    if (!Number.isFinite(initialPayment)) {
      notify("Enter a valid initial payment amount");
      return;
    }
    if (discountAmount >= subtotal && subtotal > 0) {
      notify("Discount must be less than the subtotal");
      return;
    }
    if (initialPayment < 0 || initialPayment > total) {
      notify("Initial payment must be between zero and the total");
      return;
    }
    setSaving(true);
    const items = lineProducts.map((line) => ({
      productId: line.product.id,
      name: line.product.name,
      qty: line.qty,
      price:
        (kind === "single" ? effectiveSinglePrice : priceFor(line.product)) * discountFactor,
    }));
    try {
      const saleId = await createSale({
        customer,
        items,
        amountPaid: initialPayment,
        method,
        location: branch,
        staff: userDisplayName(user),
        paymentDate: paymentDate || undefined,
        paymentReference: paymentReference.trim() || undefined,
        deliveryAddress: deliveryAddress.trim() || undefined,
        notes: saleNotes.trim() || undefined,
      });
      if (!saleId) return;
      setSaved({
        title: "Sale recorded",
        detail: `${kind === "single" ? "Single" : "Bulk"} sale ${saleId} was recorded at ${branch}. ${money(initialPayment)} paid.`,
      });
    } finally {
      setSaving(false);
    }
  };
  if (saved)
    return <InlineSaveSuccess title={saved.title} detail={saved.detail} onDone={onClose} />;
  if (step === "branch")
    return (
      <div className="flex min-h-full flex-1 flex-col gap-5">
        <SaleBranchBrowser
          branchOptions={branchOptions}
          products={products}
          onSelect={chooseBranch}
        />
      </div>
    );
  if (step === "kind")
    return (
      <div className="flex min-h-full flex-1 flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onStepChange("branch")}
            className="h-8 gap-1 rounded-full px-2 text-xs text-muted-foreground hover:bg-muted"
          >
            <ChevronLeft className="size-3.5" />
            Branch
          </Button>
          <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
            {branch}
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold">Choose the sale type</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Use a single sale for one product or bulk sale for several products.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => chooseKind("single")}
            className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShoppingBag className="size-4" />
            </span>
            <p className="mt-3 text-sm font-semibold">Single sale</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Record one product with a focused sale mix.
            </p>
          </button>
          <button
            type="button"
            onClick={() => chooseKind("bulk")}
            className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShoppingCart className="size-4" />
            </span>
            <p className="mt-3 text-sm font-semibold">Bulk sale</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add multiple products and review them together.
            </p>
          </button>
        </div>
      </div>
    );
  const productPicker = (
    <Dialog
      title="Product"
      onClose={() => setProductPickerOpen(false)}
      wide
      tall
      hideHeader
      showNavigation={false}
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-[Nunito] text-xl font-semibold">Product</h2>
          <Button
            type="button"
            aria-label="Close product picker"
            title="Close product picker"
            onClick={() => setProductPickerOpen(false)}
            className="size-12 shrink-0 rounded-full bg-black p-0 text-white hover:bg-black/85"
          >
            <X className="size-5" />
          </Button>
        </div>
        <label className="flex h-12 items-center gap-3 rounded-2xl border border-border/70 bg-muted/10 px-4 transition-colors focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search sale products"
            value={productQuery}
            onChange={(event) => {
              setProductQuery(event.target.value);
              setVisibleProductCount(8);
            }}
            placeholder="Search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <Store className="size-4" />
          </span>
          <span className="truncate">{branch}</span>
        </div>
        <div className="grid content-start gap-2 sm:grid-cols-2">
          {visibleProducts.length ? (
            visibleProducts.map((product) => {
              const selected = selectedLines.some((line) => line.productId === product.id);
              return (
                <button
                  type="button"
                  key={product.id}
                  onClick={() => chooseProduct(product)}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    selected
                      ? "border-primary/60 bg-primary/5"
                      : "border-border/60 hover:border-primary/60 hover:bg-muted/20",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="size-10 shrink-0 overflow-hidden rounded-xl bg-muted">
                      <ImageThumbnail
                        src={product.imageUrls?.[0]}
                        alt={`${product.name} image`}
                        className="rounded-xl"
                      />
                    </span>
                    {!selected && (
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        {product.stock} available
                      </span>
                    )}
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold">{product.name}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {productMetaLabel(product)} · {money(priceFor(product))}
                  </p>
                </button>
              );
            })
          ) : (
            <p className="rounded-2xl border border-dashed border-border/70 p-5 text-center text-sm text-muted-foreground sm:col-span-2">
              No in-stock products match this search.
            </p>
          )}
        </div>
        {visibleProductCount < filteredProducts.length && (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setVisibleProductCount((current) => Math.min(current + 8, filteredProducts.length))
              }
              className="rounded-full px-5"
            >
              Load more
            </Button>
          </div>
        )}
        {kind === "bulk" && (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              onClick={() => setProductPickerOpen(false)}
              className="rounded-full px-5"
            >
              Done
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
  const productSection = (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Products at {branch}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Choose a product from this branch.
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {lineProducts.length} line{lineProducts.length === 1 ? "" : "s"}
        </span>
      </div>
      <button
        type="button"
        aria-label="Choose sale product"
        onClick={() => {
          setProductQuery("");
          setVisibleProductCount(8);
          setProductPickerOpen(true);
        }}
        className="flex h-11 w-full items-center gap-3 rounded-md border border-input bg-background px-3 text-left transition-colors hover:border-primary/60"
      >
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-sm">
          {kind === "single"
            ? selectedProduct
              ? `${selectedProduct.name} · ${selectedProduct.code}`
              : "Choose a product"
            : lineProducts.length
              ? `${lineProducts.length} products selected`
              : "Choose products"}
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
      {kind === "single" && selectedProduct && (
        <div className="mt-3 grid grid-cols-3 gap-3">
          <QuantityStepper
            label="Quantity"
            min={0}
            max={selectedProduct.stock}
            value={lineProducts[0]?.qty ?? 0}
            onChange={(value) =>
              setLines([
                {
                  productId: selectedProduct.id,
                  qty: Math.min(selectedProduct.stock, Math.max(0, Number(value) || 0)),
                },
              ])
            }
            labelClassName="text-[10px]"
          />
          <Field
            label="Selling price"
            type="number"
            min={0}
            value={singlePrice}
            onChange={setSinglePrice}
            labelClassName="text-[10px]"
          />
          <Field
            label="Discount"
            type="number"
            min={0}
            max={subtotal}
            value={discount}
            onChange={setDiscount}
            labelClassName="text-[10px]"
          />
        </div>
      )}
      {kind === "bulk" && lineProducts.length > 0 && (
        <div className="mt-3 divide-y divide-border rounded-2xl border border-border/60">
          {lineProducts.map((line) => (
            <div key={line.product.id} className="flex items-center gap-3 p-3">
              <span className="size-9 shrink-0 overflow-hidden rounded-lg bg-muted">
                <ImageThumbnail
                  src={line.product.imageUrls?.[0]}
                  alt={`${line.product.name} image`}
                  className="rounded-lg"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{line.product.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {money(priceFor(line.product))} each · {line.product.stock} available
                </p>
              </div>
              <QuantityStepper
                label="Quantity"
                value={line.qty}
                min={0}
                max={line.product.stock}
                onChange={(value) => updateQuantity(line.product.id, value)}
                className="w-[152px] shrink-0"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${line.product.name}`}
                title={`Remove ${line.product.name}`}
                onClick={() => toggleBulkProduct(line.product.id, false)}
                className="size-9 shrink-0 rounded-full text-muted-foreground hover:text-primary"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
      {kind === "bulk" && lineProducts.length > 0 && (
        <div className="mt-3 max-w-sm">
          <Field
            label="Discount"
            type="number"
            min={0}
            max={subtotal}
            value={discount}
            onChange={setDiscount}
          />
        </div>
      )}
    </div>
  );
  const customerSection = (
    <CustomerPicker
      customers={branchCustomers}
      value={customer}
      onSelect={selectCustomer}
      onCreate={() => setCustomerCreateOpen(true)}
      onClear={() => {
        setCustomer("");
      }}
    />
  );
  const saleDetails = (
    <div className="space-y-4">
      <Field
        label="Initial payment (UGX)"
        type="number"
        min={0}
        value={paid}
        onChange={setPaid}
      />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
          <Select
            className="w-full rounded-xl"
            label="Payment method"
            value={method}
            onChange={setMethod}
            options={["Mobile Money", "Cash", "Bank Transfer", "Card"]}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Collection type</span>
          <Select
            className="w-full rounded-xl"
            label="Collection type"
            value={collectionStatus(total, Number(paid))}
            onChange={(next) => {
              if (next === "Collected") setPaid(String(total));
              else if (next === "Not Collected") setPaid("0");
              else if (Number(paid) <= 0 || Number(paid) >= total)
                notify("Enter a partial payment amount first");
              else setFulfillment(next);
            }}
            options={["Collected", "Partially Collected", "Not Collected"]}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-muted/10 p-3">
        <div>
          <p className="text-[11px] text-muted-foreground">Subtotal</p>
          <p className="mt-1 text-sm font-semibold">{money(subtotal)}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Discount</p>
          <p className="mt-1 text-sm font-semibold">
            {money(discountAmount)} <span className="text-xs font-normal text-muted-foreground">({discountPercent.toFixed(1)}%)</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Payment status</p>
          <p className="mt-1 text-sm font-semibold">
            {lineProducts.length ? paymentStatus(total, Number(paid)) : "Unpaid"}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Outstanding balance</p>
          <p className="mt-1 text-sm font-semibold">{money(Math.max(0, total - Number(paid)))}</p>
        </div>
      </div>
      <details className="rounded-2xl border border-border/60 bg-muted/10 p-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold">
          <span>Additional sale details</span>
          <span className="rounded-full bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground">
            Optional
          </span>
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Payment date" type="date" value={paymentDate} onChange={setPaymentDate} />
          <Field
            label="Payment reference"
            value={paymentReference}
            onChange={setPaymentReference}
            placeholder="Receipt or transaction number"
          />
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold">Delivery address</span>
            <textarea
              value={deliveryAddress}
              onChange={(event) => setDeliveryAddress(event.target.value)}
              rows={2}
              placeholder="Optional delivery address"
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold">Sale notes</span>
            <textarea
              value={saleNotes}
              onChange={(event) => setSaleNotes(event.target.value)}
              rows={2}
              placeholder="Optional notes about this sale"
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
        </div>
      </details>
    </div>
  );
  return (
    <>
      {
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <div className="flex shrink-0 items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onStepChange("kind")}
              className="h-8 gap-1 rounded-full px-2 text-xs text-muted-foreground hover:bg-muted"
            >
              <ChevronLeft className="size-3.5" />
              Sale type
            </Button>
            <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
              {kind === "single" ? "Single" : "Bulk"} · {branch}
            </span>
          </div>
          <div
            className={cn(
              "min-h-0 grid gap-5",
              kind === "single"
                ? "lg:grid-cols-1"
                : "lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]",
            )}
          >
            <div
              className={cn(
                "min-w-0 space-y-5",
                kind === "bulk" && "lg:max-h-[calc(100dvh-300px)] lg:overflow-y-auto lg:pr-3",
              )}
            >
              {customerSection}
              {productSection}
              {saleDetails}
            </div>
            {kind === "bulk" && (
              <InlineSalePreview
                branch={branch}
                customer={customer}
                lines={lineProducts}
                subtotal={subtotal}
                discountAmount={discountAmount}
                discountPercent={discountPercent}
                total={total}
                paid={paid}
                method={method}
                fulfillment={fulfillment}
              />
            )}
          </div>
          <div className="flex shrink-0 justify-center pt-1">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Cancel sale"
                title="Cancel sale"
                onClick={onClose}
                className="size-[50px] rounded-full"
              >
                <X className="size-5" />
              </Button>
              <Button
                type="submit"
                disabled={!lineProducts.length}
                loading={saving}
                loadingText="Recording…"
                className="h-[50px] rounded-full px-6"
              >
                <Check className="size-4" />
                Record sale
              </Button>
            </div>
          </div>
        </form>
      }
      {productPickerOpen && productPicker}
      {customerCreateOpen && (
        <Dialog
          title="New customer"
          description={`Add a customer for ${branch}.`}
          onClose={() => setCustomerCreateOpen(false)}
          wide
          autoHeight
        >
          <InlineCustomerForm
            forcedBranch={branch}
            completeImmediately
            onCancel={() => setCustomerCreateOpen(false)}
            onComplete={(createdCustomer) => {
              setCustomer(createdCustomer.name);
              setCustomerCreateOpen(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
}

function InlineSaleMixChart({
  kind,
  lines,
  discountFactor = 1,
}: {
  kind: SaleKind;
  lines: Array<InlineSaleLine & { product: Product }>;
  discountFactor?: number;
}) {
  const chartData = lines.map((line) => ({
    label: line.product.name,
    value: line.product.price * (1 - line.product.discount / 100) * line.qty * discountFactor,
  }));
  const colors = ["var(--primary)", "var(--foreground)", "#f5a623", "#7c6cf2", "#22a06b"];
  return (
    <div className="rounded-2xl border border-border/60 p-3">
      <div>
        <p className="text-xs font-semibold">
          {kind === "single" ? "Single sale mix" : "Bulk sale mix"}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {kind === "single"
            ? "A focused view of this product sale."
            : "Compare the value of each selected product."}
        </p>
      </div>
      {chartData.length ? (
        <div className="mt-3 h-44 w-full" aria-label={`${kind} sale chart`}>
          {kind === "single" ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={43}
                  outerRadius={68}
                  paddingAngle={3}
                >
                  {chartData.map((item, index) => (
                    <Cell key={item.label} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [money(Number(value)), "Value"]}
                  contentStyle={{
                    border: "none",
                    borderRadius: 12,
                    background: "var(--background)",
                    boxShadow: "none",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 6, left: 4, bottom: 0 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={92}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  formatter={(value) => [money(Number(value)), "Value"]}
                  contentStyle={{
                    border: "none",
                    borderRadius: 12,
                    background: "var(--background)",
                    boxShadow: "none",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" fill="var(--primary)" radius={[0, 6, 6, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      ) : (
        <div className="mt-4 flex h-44 items-center justify-center rounded-xl bg-muted/10 text-center text-xs text-muted-foreground">
          Choose a product to see the sale chart.
        </div>
      )}
    </div>
  );
}

function InlineSalePreview({
  branch,
  customer,
  lines,
  subtotal,
  discountAmount,
  discountPercent,
  total,
  paid,
  method,
  fulfillment,
}: {
  branch: string;
  customer: string;
  lines: Array<InlineSaleLine & { product: Product }>;
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  total: number;
  paid: string;
  method: string;
  fulfillment: string;
}) {
  const paidValue = Math.max(0, Number(paid) || 0);
  const outstanding = Math.max(0, total - paidValue);
  const status = lines.length ? paymentStatus(total, paidValue) : "Unpaid";
  return (
    <aside
      aria-label="Sale preview"
      className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 lg:sticky lg:top-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Sale preview</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Updates as you build this bulk sale.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
          {branch}
        </span>
      </div>
      <div className="grid gap-2 rounded-xl bg-muted/20 p-3 text-[11px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Customer</span>
          <span className="max-w-[12rem] truncate font-semibold">{customer || "Not selected"}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Payment</span>
          <span className="font-semibold">{method}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Collection</span>
          <span className="font-semibold">{fulfillment}</span>
        </div>
      </div>
      {lines.length ? (
        <div className="divide-y divide-border/60 rounded-xl border border-border/60">
          {lines.map((line) => (
            <div key={line.product.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="size-7 shrink-0 overflow-hidden rounded-lg bg-muted">
                <ImageThumbnail
                  src={line.product.imageUrls?.[0]}
                  alt={`${line.product.name} image`}
                  className="rounded-lg"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-semibold">
                  {line.product.name}
                </span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  {line.qty} × {money(line.product.price * (1 - line.product.discount / 100))}
                </span>
              </span>
              <span className="shrink-0 text-[11px] font-semibold tabular-nums">
                {money(line.product.price * (1 - line.product.discount / 100) * line.qty)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 px-4 text-center">
          <ShoppingCart className="size-5 text-muted-foreground/70" />
          <p className="mt-2 text-xs font-semibold">No products selected</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Choose products to build the sale preview.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-muted/20 px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground">Subtotal</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">{money(subtotal)}</p>
        </div>
        <div className="rounded-xl bg-muted/20 px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground">Discount</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">
            {money(discountAmount)} <span className="text-[10px] font-normal text-muted-foreground">({discountPercent.toFixed(1)}%)</span>
          </p>
        </div>
        <div className="rounded-xl bg-muted/20 px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground">Sale total</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">{money(total)}</p>
        </div>
        <div className="rounded-xl bg-muted/20 px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground">Outstanding</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">{money(outstanding)}</p>
        </div>
      </div>
      <div className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2.5">
        <span className="text-[11px] text-muted-foreground">Payment status</span>
        <span className="text-xs font-semibold">{status}</span>
      </div>
      <InlineSaleMixChart kind="bulk" lines={lines} discountFactor={subtotal > 0 ? total / subtotal : 1} />
    </aside>
  );
}

function CreateDistributionPointMenu({
  onCreate,
  onDone,
}: {
  onCreate: (name: string) => boolean;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setError("Enter a name for this branch");
      return;
    }
    setSaving(true);
    if (onCreate(value)) {
      setSavedName(value);
      return;
    }
    setError("That branch already exists");
    setSaving(false);
  };
  if (savedName)
    return (
      <InlineSaveSuccess
        title="Branch added"
        detail={`${savedName} is ready for stock.`}
        onDone={onDone}
      />
    );
  return (
    <form onSubmit={submit} className="max-w-xl space-y-4">
      <div>
        <p className="text-sm font-semibold">New branch</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Add a branch where products and stock can be managed.
        </p>
      </div>
      <Field
        label="Branch name"
        required
        value={name}
        onChange={(value) => {
          setName(value);
          setError("");
        }}
        placeholder="e.g. West End Store"
      />
      {error && <p className="text-xs font-medium text-primary">{error}</p>}
      <div className="flex justify-center pt-2">
        <Button
          type="submit"
          loading={saving}
          loadingText="Creating…"
          className="rounded-full px-5"
        >
          <Plus className="size-4" />
          Create branch
        </Button>
      </div>
    </form>
  );
}

function CreateDistributionPointDialog({
  onCreate,
  onClose,
}: {
  onCreate: (name: string) => boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = () => {
    const value = name.trim();
    if (!value) {
      setError("Enter a name for this branch");
      return;
    }
    setSaving(true);
    if (!onCreate(value)) setError("That branch already exists");
    setSaving(false);
  };
  return (
    <Dialog
      title="New branch"
      description="Add a branch where products and stock can be managed."
      onClose={onClose}
      footer={
        <Button
          type="button"
          onClick={submit}
          loading={saving}
          loadingText="Creating…"
          className="rounded-full px-5"
        >
          <Plus className="size-4" />
          Create branch
        </Button>
      }
    >
      <div className="space-y-4">
        <Field
          label="Branch name"
          required
          value={name}
          onChange={(value) => {
            setName(value);
            setError("");
          }}
          placeholder="e.g. West End Store"
        />
        {error && <p className="text-xs font-medium text-primary">{error}</p>}
      </div>
    </Dialog>
  );
}

function InlineSaveSuccess({
  title,
  detail,
  onDone,
}: {
  title: string;
  detail: string;
  onDone: () => void;
}) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 850);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div
      className="flex min-h-[180px] flex-col items-center justify-center text-center"
      role="status"
      aria-live="polite"
    >
      <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary animate-pulse">
        <Check className="size-6" />
      </span>
      <p className="mt-4 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function InlineSummary({
  section,
  data,
  context,
  extraLocations,
  onContextChange,
  onOpenRecord,
  onQuickAction,
}: {
  section: ChatSection;
  data: OmmarceData;
  context?: InventoryWorkspaceContext;
  extraLocations?: string[];
  onContextChange: (context: InventoryWorkspaceContext) => void;
  onOpenRecord?: (record: RecordPreview) => void;
  onQuickAction?: (action: QuickAction, seed?: QuickActionSeed) => void;
}) {
  const { selectedLocation } = useWorkspacePreferences();
  const lines = useMemo(
    () => workspaceSummary(section, data, extraLocations, selectedLocation),
    [section, data, extraLocations, selectedLocation],
  );
  const metrics = useMemo(
    () => workspaceMetrics(section, data, extraLocations, selectedLocation),
    [section, data, extraLocations, selectedLocation],
  );
  const SummaryIcon = chatSections[section].Icon;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    setShown(0);
    let next = 0;
    const timer = window.setInterval(() => {
      next += 1;
      setShown(next);
      if (next >= lines.length) window.clearInterval(timer);
    }, 420);
    return () => window.clearInterval(timer);
  }, [lines]);
  const activeContext =
    context ??
    (section === "inventory"
      ? { kind: "products" }
      : section === "customers"
        ? { kind: "customers" }
        : section === "distribution"
          ? { kind: "locations" }
          : undefined);
  const nestedContext =
    activeContext?.kind === "location" ||
    activeContext?.kind === "product" ||
    activeContext?.kind === "customer";
  if (nestedContext)
    return (
      <div className="w-full rounded-[22px] px-1 py-4 sm:px-2 sm:py-6">
        <WorkspaceBrowserContent
          section={section}
          data={data}
          context={activeContext}
          extraLocations={extraLocations}
          onContextChange={onContextChange}
          onOpenRecord={onOpenRecord}
          onQuickAction={onQuickAction}
        />
      </div>
    );
  if (section === "payments" || section === "reports")
    return (
      <div className="w-full rounded-[22px] px-1 py-4 sm:px-2 sm:py-6">
        <WorkspaceBrowserContent
          section={section}
          data={data}
          context={activeContext}
          extraLocations={extraLocations}
          onContextChange={onContextChange}
          onOpenRecord={onOpenRecord}
          onQuickAction={onQuickAction}
        />
      </div>
    );
  return (
    <div className="w-full rounded-[22px] px-1 py-4 sm:px-2 sm:py-6">
      <div className="flex items-start gap-3">
        <SummaryIcon className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Here’s the current picture.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A short summary of {chatSections[section].label.toLowerCase()}.
          </p>
          <ul className="mt-4 space-y-2 text-sm leading-6">
            {lines.slice(0, shown).map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                {line}
              </li>
            ))}
          </ul>
          {shown < lines.length ? (
            <p className="mt-3 text-xs text-muted-foreground" role="status">
              Summarizing…
            </p>
          ) : null}
        </div>
      </div>
      {shown >= lines.length && (
        <>
          <InlineSummaryTable section={section} metrics={metrics} />
          <WorkspaceBrowserContent
            section={section}
            data={data}
            context={activeContext}
            extraLocations={extraLocations}
            onContextChange={onContextChange}
            onOpenRecord={onOpenRecord}
            onQuickAction={onQuickAction}
          />
        </>
      )}
    </div>
  );
}

function WorkspaceBrowserContent({
  section,
  data,
  context,
  extraLocations,
  onContextChange,
  onOpenRecord,
  onQuickAction,
}: {
  section: ChatSection;
  data: OmmarceData;
  context?: InventoryWorkspaceContext;
  extraLocations?: string[];
  onContextChange: (context: InventoryWorkspaceContext) => void;
  onOpenRecord?: (record: RecordPreview) => void;
  onQuickAction?: (action: QuickAction, seed?: QuickActionSeed) => void;
}) {
  if (section === "sales")
    return (
      <SalesInlineBrowser data={data} onOpenRecord={onOpenRecord} onQuickAction={onQuickAction} />
    );
  if (section === "payments")
    return (
      <PaymentsInlineBrowser
        data={data}
        onOpenRecord={onOpenRecord}
        onQuickAction={onQuickAction}
      />
    );
  if (section === "reports") return <ReportsInlineBrowser data={data} />;
  if (section === "customers") {
    if (context?.kind === "customer") {
      const customer = data.customers.find((item) => item.id === context.customerId);
      return customer ? <InlineCustomerDetail customer={customer} data={data} /> : null;
    }
    return (
      <CustomerBrowser
        data={data}
        onNavigateCustomer={(customerId) => onContextChange({ kind: "customer", customerId })}
        onOpenRecord={onOpenRecord}
      />
    );
  }
  if (section === "inventory") {
    if (context?.kind === "product") {
      const product = data.products.find((item) => item.id === context.productId);
      return product ? <InlineProductDetail product={product} /> : null;
    }
    return (
      <InventoryProductGrid
        data={data}
        location={context?.kind === "location" ? context.location : undefined}
        onNavigateProduct={(productId) =>
          onContextChange({
            kind: "product",
            productId,
            from: context?.kind === "location" ? "location" : "products",
            location: context?.kind === "location" ? context.location : undefined,
          })
        }
        onOpenRecord={onOpenRecord}
      />
    );
  }
  if (section === "distribution") {
    if (context?.kind === "product") {
      const product = data.products.find((item) => item.id === context.productId);
      return product ? <InlineProductDetail product={product} /> : null;
    }
    if (context?.kind === "products")
      return (
        <InventoryProductGrid
          data={data}
          onNavigateProduct={(productId) =>
            onContextChange({ kind: "product", productId, from: "products" })
          }
          onOpenRecord={onOpenRecord}
        />
      );
    return (
      <DistributionLocationBrowser
        data={data}
        expandedLocation={context?.kind === "location" ? context.location : undefined}
        extraLocations={extraLocations}
        onNavigateLocation={(location) => onContextChange({ kind: "location", location })}
        onNavigateProduct={(productId) =>
          onContextChange({
            kind: "product",
            productId,
            from: "location",
            location: context?.kind === "location" ? context.location : undefined,
          })
        }
        onOpenRecord={onOpenRecord}
      />
    );
  }
  return null;
}

function InlineSummaryTable({
  section,
  metrics,
}: {
  section: ChatSection;
  metrics: SummaryMetric[];
}) {
  return (
    <div className="ommarce-data-table-wrap mt-5 min-w-0 overflow-hidden">
      <table className="ommarce-data-table w-full min-w-0 table-fixed text-left text-xs">
        <thead>
          <tr>
            <th className="border-b border-border/70 px-2 py-2 font-medium text-muted-foreground">
              {chatSections[section].label} metric
            </th>
            <th className="border-b border-border/70 px-2 py-2 text-right font-medium text-muted-foreground">
              Current value
            </th>
          </tr>
        </thead>
        <tbody>
          {metrics.map(({ Icon, label, value }) => (
            <tr key={label}>
              <td className="border-b border-border/45 px-2 py-2.5">
                <span className="inline-flex items-center gap-1.5">
                  <Icon className="size-3 text-primary" />
                  {label}
                </span>
              </td>
              <td className="border-b border-border/45 px-2 py-2.5 text-right font-semibold tabular-nums">
                <MoneyValue value={value} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SalesInlineBrowser({
  data,
  loading = false,
  onOpenRecord,
  onQuickAction,
  onCreateSale,
}: {
  data: OmmarceData;
  loading?: boolean;
  onOpenRecord?: (record: RecordPreview) => void;
  onQuickAction?: (action: QuickAction, seed?: QuickActionSeed) => void;
  onCreateSale?: () => void;
}) {
  const { selectedLocation, productView } = useWorkspacePreferences();
  const { role } = useAccess();
  const canSeeFinancials = role === "Super Admin" || role === "Admin";
  const [saleStatus, setSaleStatus] = useState("Active sales");
  const [payment, setPayment] = useState("All payments");
  const [branch, setBranch] = useState("All branches");
  const [dates, setDates] = useState<DateFilterValue>(allDates);
  const [visible, setVisible] = useState(5);
  const view = productView;
  const branchOptions = useMemo(() => {
    const locations = new Set(
      data.sales
        .filter(
          (sale) => selectedLocation === "All locations" || sale.location === selectedLocation,
        )
        .map((sale) => sale.location)
        .filter(Boolean),
    );
    return ["All branches", ...Array.from(locations).sort()];
  }, [data.sales, selectedLocation]);
  const rows = useMemo(() => {
    return data.sales
      .filter(
        (sale) =>
          (selectedLocation === "All locations" || sale.location === selectedLocation) &&
          (saleStatus === "All sales" ||
            (saleStatus === "Cancelled sales"
              ? sale.status === "Cancelled"
              : saleIsActive(sale))) &&
          (payment === "All payments" || sale.paymentStatus === payment) &&
          (branch === "All branches" || sale.location === branch) &&
          matchesDateFilter(sale.createdAt, dates),
      )
      .sort((a, b) => recordDate(b.createdAt).getTime() - recordDate(a.createdAt).getTime());
  }, [branch, data.sales, dates, payment, saleStatus, selectedLocation]);
  useEffect(() => {
    if (!branchOptions.includes(branch)) setBranch("All branches");
  }, [branch, branchOptions]);
  useEffect(() => setVisible(5), [branch, dates, payment, saleStatus, selectedLocation, view]);
  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select
          label="Sale status filter"
          value={saleStatus}
          onChange={setSaleStatus}
          options={["Active sales", "Cancelled sales", "All sales"]}
          className="h-9 w-full rounded-full px-3 text-[11px]"
        />
        <Select
          label="Payment filter"
          value={payment}
          onChange={setPayment}
          options={["All payments", "Unpaid", "Partially Paid", "Paid"]}
          className="h-9 w-full rounded-full px-3 text-[11px]"
        />
        <Select
          label="Branch filter"
          value={branch}
          onChange={setBranch}
          options={branchOptions}
          className="h-9 w-full rounded-full px-3 text-[11px]"
        />
        <DateFilter
          value={dates}
          onChange={setDates}
          className="h-9 w-full justify-center rounded-full text-[11px]"
        />
      </div>
      {loading ? (
        <ChatRowsSkeleton rows={5} columns={7} />
      ) : rows.length ? (
        view === "grid" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.slice(0, visible).map((sale) => (
              <SaleGridCard
                key={sale.id}
                sale={sale}
                data={data}
                canSeeFinancials={canSeeFinancials}
                onOpenRecord={onOpenRecord}
              />
            ))}
          </div>
        ) : view === "list" ? (
          <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
            {rows.slice(0, visible).map((sale) => (
              <button
                type="button"
                key={sale.id}
                aria-label={`View sale from ${formatRecordDate(sale.createdAt)}`}
                onClick={() => onOpenRecord?.({ kind: "sale", id: sale.id })}
                className="grid w-full grid-cols-[74px_minmax(0,1fr)_auto] items-center gap-3 p-3 text-left transition-colors hover:bg-muted/20"
              >
                <span className="w-[74px] shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {formatRecordDate(sale.createdAt)}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="size-9 shrink-0 overflow-hidden rounded-xl bg-muted">
                    <ImageThumbnail
                      src={
                        data.products.find((product) => product.id === sale.items[0]?.productId)
                          ?.imageUrls?.[0]
                      }
                      alt={`${sale.items[0]?.name ?? "Sale"} image`}
                      className="rounded-xl"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                    </span>
                    <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                      {sale.location} · {sale.items.reduce((sum, item) => sum + item.qty, 0)} item
                      {sale.items.reduce((sum, item) => sum + item.qty, 0) === 1 ? "" : "s"}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted-foreground/80">
                      {sale.customer}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <SaleStatusPill>
                      {sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}
                    </SaleStatusPill>
                    {sale.status === "Cancelled" ? (
                      <SaleStatusPill>Cancelled</SaleStatusPill>
                    ) : (
                      <SaleStatusPill>{sale.fulfillment}</SaleStatusPill>
                    )}
                  </span>
                  {canSeeFinancials && (
                    <span className="text-right text-sm font-medium tabular-nums">
                      <span className="block">{money(sale.total)}</span>
                      <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
                        {saleBalance(sale) > 0 ? `${money(saleBalance(sale))} due` : "Paid"}
                      </span>
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <RichDataTable>
            <thead>
              <tr>
                <TableHead>Date</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Payment status</TableHead>
                <TableHead>Collection</TableHead>
                {canSeeFinancials && <TableHead align="right">Total</TableHead>}
                {canSeeFinancials && <TableHead align="right">Balance</TableHead>}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, visible).map((sale) => (
                <tr key={sale.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatRecordDate(sale.createdAt)}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <span className="size-7 shrink-0 overflow-hidden rounded-lg bg-muted">
                        <ImageThumbnail
                          src={
                            data.products.find((product) => product.id === sale.items[0]?.productId)
                              ?.imageUrls?.[0]
                          }
                          alt={`${sale.items[0]?.name ?? "Sale"} image`}
                          className="rounded-lg"
                        />
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenRecord?.({ kind: "sale", id: sale.id })}
                        className="text-left font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                      >
                        {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                      </button>
                    </span>
                  </TableCell>
                  <TableCell>{sale.customer}</TableCell>
                  <TableCell>
                    <LocationLabel>{sale.location}</LocationLabel>
                  </TableCell>
                  <TableCell>{sale.items.reduce((sum, item) => sum + item.qty, 0)}</TableCell>
                  <TableCell>
                    <SaleStatusPill>
                      {sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}
                    </SaleStatusPill>
                  </TableCell>
                  <TableCell>
                    <SaleStatusPill>
                      {sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment}
                    </SaleStatusPill>
                  </TableCell>
                  {canSeeFinancials && (
                    <>
                      <TableCell align="right" className="font-semibold tabular-nums">
                        {money(sale.total)}
                      </TableCell>
                      <TableCell align="right" className="font-medium tabular-nums">
                        {money(sale.total - sale.paid)}
                      </TableCell>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        )
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 p-5 text-center text-xs text-muted-foreground">
          No sales match these filters.
        </p>
      )}
      {visible < rows.length && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setVisible((current) => Math.min(current + 5, rows.length))}
            className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
          >
            Load more sales
          </Button>
        </div>
      )}
    </div>
  );
}

function SaleGridCard({
  sale,
  data,
  canSeeFinancials,
  onOpenRecord,
}: {
  sale: OmmarceData["sales"][number];
  data: OmmarceData;
  canSeeFinancials: boolean;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const quantity = sale.items.reduce((sum, item) => sum + item.qty, 0);
  const productLabel = sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ");
  return (
    <button
      type="button"
      aria-label={`View sale from ${formatRecordDate(sale.createdAt)}`}
      onClick={() => onOpenRecord?.({ kind: "sale", id: sale.id })}
      className="flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card p-4 text-left transition-colors hover:bg-muted/20"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {formatRecordDate(sale.createdAt)}
        </span>
        <div className="flex flex-wrap justify-end gap-1">
          <SaleStatusPill>
            {sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}
          </SaleStatusPill>
          <SaleStatusPill>
            {sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment}
          </SaleStatusPill>
        </div>
      </div>
      <div className="mt-4 flex min-w-0 items-center gap-3">
        <span className="size-11 shrink-0 overflow-hidden rounded-xl bg-muted">
          <ImageThumbnail
            src={
              data.products.find((product) => product.id === sale.items[0]?.productId)
                ?.imageUrls?.[0]
            }
            alt={`${sale.items[0]?.name ?? "Sale"} image`}
            className="rounded-xl"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{productLabel}</span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">{sale.location}</span>
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border/60 pt-3 text-xs">
        <div>
          <p className="text-muted-foreground">Customer</p>
          <p className="mt-1 truncate font-medium">{sale.customer}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Quantity</p>
          <p className="mt-1 font-semibold tabular-nums">{quantity} items</p>
        </div>
        <div>
          <p className="text-muted-foreground">Payment</p>
          <p className="mt-1 font-medium">{sale.paymentStatus}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Collection</p>
          <p className="mt-1 font-medium">{sale.fulfillment}</p>
        </div>
      </div>
      {canSeeFinancials && (
        <div className="mt-4 flex items-end justify-between border-t border-border/60 pt-3">
          <span className="text-xs text-muted-foreground">Total</span>
          <span className="text-right text-sm font-medium tabular-nums">
            <span className="block">{money(sale.total)}</span>
            <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
              {sale.status === "Cancelled"
                ? "Cancelled"
                : saleBalance(sale) > 0
                  ? `${money(saleBalance(sale))} due`
                  : "Paid"}
            </span>
          </span>
        </div>
      )}
    </button>
  );
}

function SaleStatusPill({ children }: { children: ReactNode }) {
  const text = String(children);
  const tone = /^(Paid|Collected)$/.test(text)
    ? "bg-success-soft text-success"
    : /^(Partially Paid|Partially Collected)$/.test(text)
      ? "bg-warning-soft text-warning"
      : /^(Unpaid|Not Collected|Cancelled)$/.test(text)
        ? "bg-danger-soft text-danger"
        : "bg-muted text-muted-foreground";
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full px-1.5 py-0.5 text-[8px] font-normal leading-3 whitespace-nowrap",
        tone,
      )}
    >
      {children}
    </span>
  );
}

function InlineFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold tabular-nums">
        <MoneyValue value={value} />
      </p>
    </div>
  );
}

function PaymentsInlineBrowser({
  data,
  onOpenRecord,
  onQuickAction,
}: {
  data: OmmarceData;
  onOpenRecord?: (record: RecordPreview) => void;
  onQuickAction?: (action: QuickAction, seed?: QuickActionSeed) => void;
}) {
  const { selectedLocation } = useWorkspacePreferences();
  const [tool, setTool] = useState<"menu" | "methods" | "records" | "balances">("menu");
  const [query, setQuery] = useState("");
  const point = selectedLocation === "All locations" ? "All branches" : selectedLocation;
  const [method, setMethod] = useState("All methods");
  const [balance, setBalance] = useState("All sales");
  const [dates, setDates] = useState<DateFilterValue>(allDates);
  const [visible, setVisible] = useState(5);
  const methods = ["Cash", "Mobile Money", "Bank Transfer", "Card", "Other"];
  const [enabledMethods, setEnabledMethods] = useState(methods);
  const [defaultMethod, setDefaultMethod] = useState("Mobile Money");
  const rows = useMemo(
    () =>
      data.payments
        .map((payment) => {
          const sale = data.sales.find((item) => item.id === payment.saleId);
          return { payment, sale, point: sale?.location ?? "Unassigned" };
        })
        .filter(
          (row) =>
            (point === "All branches" || row.point === point) &&
            (method === "All methods" || row.payment.method === method) &&
            matchesDateFilter(row.payment.createdAt, dates) &&
            (balance === "All sales" ||
              (balance === "Paid sales" && row.sale?.total === row.sale?.paid) ||
              (balance === "Balance due" && Boolean(row.sale && row.sale.total > row.sale.paid))) &&
            (!query.trim() ||
              `${row.payment.id} ${row.payment.saleId} ${row.payment.customer} ${row.payment.method} ${row.point}`
                .toLowerCase()
                .includes(query.trim().toLowerCase())),
        )
        .sort(
          (a, b) =>
            recordDate(b.payment.createdAt).getTime() - recordDate(a.payment.createdAt).getTime(),
        ),
    [balance, data.payments, data.sales, method, point, query, dates],
  );
  const scopedSales = data.sales.filter(
    (sale) => point === "All branches" || sale.location === point,
  );
  const outstanding = scopedSales.filter((sale) => sale.total > sale.paid);
  useEffect(() => setVisible(5), [balance, method, point, query, dates]);
  const toggleMethod = (value: string) =>
    setEnabledMethods((current) => {
      if (current.includes(value)) {
        const next = current.filter((item) => item !== value);
        if (defaultMethod === value) setDefaultMethod(next[0] ?? "");
        return next;
      }
      return [...current, value];
    });
  const toolHeader = (title: string, description: string) => (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setTool("menu")}
          className="mb-2 h-7 gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-3.5" />
          Payment management
        </Button>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {point !== "All branches" && (
        <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground">
          {point}
        </span>
      )}
    </div>
  );
  if (tool === "methods")
    return (
      <div className="mt-1 space-y-5">
        {toolHeader(
          "Set up payment methods",
          "Choose the methods staff can use when recording payments, then set a default.",
        )}
        <section className="rounded-2xl border border-border/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Available payment methods</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Turn methods on or off for the payment workflow.
              </p>
            </div>
            <SlidersHorizontal className="size-4 text-primary" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {methods.map((item) => {
              const enabled = enabledMethods.includes(item);
              return (
                <button
                  type="button"
                  key={item}
                  aria-pressed={enabled}
                  onClick={() => toggleMethod(item)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition-colors",
                    enabled
                      ? "border-primary/60 bg-primary/5"
                      : "border-border/60 opacity-70 hover:border-primary/40",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <CreditCard className="size-4 shrink-0 text-primary" />
                    <span>
                      <span className="block text-xs font-semibold">{item}</span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {enabled ? "Available for new payments" : "Hidden from new payments"}
                      </span>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-1 text-[10px] font-semibold",
                      enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {enabled ? "On" : "Off"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <section className="max-w-md rounded-2xl border border-border/60 p-4">
          <p className="text-sm font-semibold">Default payment method</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Preselect this method when a payment is recorded.
          </p>
          <Select
            className="mt-3 w-full"
            label="Default payment method"
            value={defaultMethod || "No method"}
            onChange={setDefaultMethod}
            options={enabledMethods.length ? enabledMethods : ["No method"]}
          />
        </section>
      </div>
    );
  if (tool === "records")
    return (
      <div className="mt-1 space-y-5">
        {toolHeader("Payment records", "Review every recorded payment and the sale it belongs to.")}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Payments</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use the filters to narrow the payment history.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-9 w-full items-center gap-2 rounded-full border border-input bg-transparent px-3 sm:w-60">
                <Search className="size-3.5 shrink-0 text-muted-foreground" />
                <input
                  aria-label="Search payments"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search payments…"
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                />
              </label>
              <Select
                label="Sale balance"
                value={balance}
                onChange={setBalance}
                options={["All sales", "Paid sales", "Balance due"]}
                className="h-9 rounded-full text-[11px]"
              />
              <Select
                label="Payment method"
                value={method}
                onChange={setMethod}
                options={["All methods", ...methods]}
                className="h-9 rounded-full text-[11px]"
              />
              <DateFilter value={dates} onChange={setDates} className="h-9 rounded-full" />
            </div>
          </div>
          {rows.length ? (
            <RichDataTable>
              <thead>
                <tr>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead align="right">Amount</TableHead>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, visible).map((row) => (
                  <tr key={row.payment.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatRecordDate(row.payment.createdAt)}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => onOpenRecord?.({ kind: "payment", id: row.payment.id })}
                        className="font-medium text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                      >
                        {row.payment.customer}
                      </button>
                    </TableCell>
                    <TableCell>
                      <LocationLabel>{row.point}</LocationLabel>
                    </TableCell>
                    <TableCell>{row.payment.method}</TableCell>
                    <TableCell align="right" className="font-semibold tabular-nums">
                      {money(row.payment.amount)}
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </RichDataTable>
          ) : (
            <p className="rounded-xl border border-dashed border-border/70 p-5 text-center text-xs text-muted-foreground">
              No payments match these filters.
            </p>
          )}
          {visible < rows.length && (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setVisible((current) => Math.min(current + 5, rows.length))}
                className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
              >
                Load more payments
              </Button>
            </div>
          )}
        </section>
      </div>
    );
  if (tool === "balances")
    return (
      <div className="mt-1 space-y-5">
        {toolHeader("Balances due", "Follow up sales that still have money outstanding.")}
        <section>
          {outstanding.length ? (
            <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
              {outstanding.map((sale) => (
                <div key={sale.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{sale.customer}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      <LocationLabel>{sale.location}</LocationLabel> · {sale.paymentStatus}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {money(sale.total - sale.paid)}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onQuickAction?.("payment", { saleId: sale.id })}
                    className="h-8 rounded-full px-3 text-xs"
                  >
                    Record payment
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border/70 p-5 text-center text-xs text-muted-foreground">
              All scoped sales are fully paid.
            </p>
          )}
        </section>
      </div>
    );
  return (
    <div className="mt-1 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Payment management</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose a payment tool for this workspace.
          </p>
        </div>
        {point !== "All branches" && (
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground">
            {point}
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onQuickAction?.("payment")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <WalletCards className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Record payment</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Apply a payment to a sale with an outstanding balance.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTool("methods")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-primary">
            <CreditCard className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Set up payment methods</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose accepted methods and a default method for new payments.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTool("records")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-primary">
            <Banknote className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Payment records</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Review payments by sale, customer, branch, or method.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setTool("balances")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl border border-border/60 bg-muted text-primary">
            <CircleAlert className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Balances due</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Find open balances and record the next payment.
          </p>
        </button>
      </div>
    </div>
  );
}

function ReportsInlineBrowser({ data }: { data: OmmarceData }) {
  const { selectedLocation } = useWorkspacePreferences();
  const point = selectedLocation === "All locations" ? "All branches" : selectedLocation;
  const points = data.branches.filter((branch) => branch.active).map((branch) => branch.name);
  const allRows = useMemo(
    () =>
      points.map((location) => {
        const sales = data.sales.filter((sale) => sale.location === location && saleIsActive(sale));
        const products = data.products.filter(
          (product) => product.active !== false && product.location === location,
        );
        const revenue = sales.reduce((sum, sale) => sum + sale.total, 0);
        const collected = sales.reduce((sum, sale) => sum + sale.paid, 0);
        const outstanding = sales.reduce((sum, sale) => sum + sale.total - sale.paid, 0);
        const profit = sales.reduce(
          (sum, sale) =>
            sum +
            sale.items.reduce((itemSum, item) => {
              const product = data.products.find((record) => record.id === item.productId);
              return itemSum + (item.price - (product?.buy ?? 0)) * item.qty;
            }, 0),
          0,
        );
        return {
          location,
          shortLocation: location.split(" ")[0],
          sales: sales.length,
          revenue,
          collected,
          outstanding,
          profit,
          stock: products.reduce((sum, product) => sum + product.stock, 0),
        };
      }),
    [data.products, data.sales, points],
  );
  const rows = point === "All branches" ? allRows : allRows.filter((row) => row.location === point);
  const scopedSales = data.sales.filter(
    (sale) => saleIsActive(sale) && (point === "All branches" || sale.location === point),
  );
  const scopedPayments = data.payments.filter((payment) => {
    if (payment.voidedAt) return false;
    const sale = data.sales.find((item) => item.id === payment.saleId);
    return point === "All branches" || sale?.location === point;
  });
  const revenue = scopedSales.reduce((sum, sale) => sum + sale.total, 0);
  const collected = scopedSales.reduce((sum, sale) => sum + sale.paid, 0);
  const outstanding = scopedSales.reduce((sum, sale) => sum + sale.total - sale.paid, 0);
  const profit = scopedSales.reduce(
    (sum, sale) =>
      sum +
      sale.items.reduce((itemSum, item) => {
        const product = data.products.find((record) => record.id === item.productId);
        return itemSum + (item.price - (product?.buy ?? 0)) * item.qty;
      }, 0),
    0,
  );
  const collectionRate = revenue ? Math.round((collected / revenue) * 100) : 0;
  const methodRows = ["Cash", "Mobile Money", "Bank Transfer", "Card", "Other"].map((method) => ({
    method,
    amount: scopedPayments
      .filter((payment) => payment.method === method)
      .reduce((sum, payment) => sum + payment.amount, 0),
  }));
  const leader = rows.reduce(
    (best, row) => (!best || row.revenue > best.revenue ? row : best),
    rows[0],
  );
  const debtLeader = rows.reduce(
    (best, row) => (!best || row.outstanding > best.outstanding ? row : best),
    rows[0],
  );
  const lowStock = data.products.filter(
    (product) =>
      (point === "All branches" || product.location === point) &&
      product.active !== false &&
      product.stock <= product.threshold,
  );
  const insights = [
    leader && {
      Icon: TrendingUp,
      title: `${leader.location} is the revenue leader`,
      detail: `${money(leader.revenue)} across ${leader.sales} transaction${leader.sales === 1 ? "" : "s"}.`,
    },
    debtLeader && debtLeader.outstanding > 0
      ? {
          Icon: CircleAlert,
          title: `Follow up ${debtLeader.location}`,
          detail: `${money(debtLeader.outstanding)} is still outstanding at this branch.`,
        }
      : {
          Icon: Lightbulb,
          title: "Collection is healthy",
          detail: "All scoped sales are currently paid in full.",
        },
    lowStock.length
      ? {
          Icon: Lightbulb,
          title: "Replenishment opportunity",
          detail: `${lowStock.length} product${lowStock.length === 1 ? " needs" : "s need"} attention before the next sales cycle.`,
        }
      : {
          Icon: Lightbulb,
          title: "Inventory is on track",
          detail: "No products are currently below their reorder threshold.",
        },
  ].filter(Boolean) as Array<{
    Icon: ComponentType<{ className?: string }>;
    title: string;
    detail: string;
  }>;
  return (
    <div className="mt-1 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Financial report</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Revenue, collection, margin, and improvement signals in one view.
          </p>
        </div>
        {point !== "All branches" && (
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground">
            {point}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <InlineFact label="Revenue" value={money(revenue)} />
        <InlineFact label="Collected" value={money(collected)} />
        <InlineFact label="Gross profit" value={money(profit)} />
        <InlineFact label="Collection rate" value={`${collectionRate}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="min-w-0 rounded-2xl border border-border/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Revenue by branch</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Compare sales value with cash collected.
              </p>
            </div>
            <ChartNoAxesCombined className="size-4 text-primary" />
          </div>
          <div className="mt-4 h-56 w-full">
            {rows.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="shortLocation"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    dy={6}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "var(--primary)", fillOpacity: 0.06 }}
                    contentStyle={{
                      border: "none",
                      borderRadius: 12,
                      background: "var(--background)",
                      boxShadow: "none",
                      fontSize: 12,
                    }}
                    formatter={(value) => [money(Number(value)), "UGX"]}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="var(--primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="collected"
                    fill="var(--foreground)"
                    fillOpacity={0.35}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No financial records yet.
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-foreground/35" />
              Collected
            </span>
          </div>
        </section>
        <section className="min-w-0 rounded-2xl border border-border/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Payment mix</p>
              <p className="mt-1 text-xs text-muted-foreground">
                How customers are paying in the selected scope.
              </p>
            </div>
            <WalletCards className="size-4 text-primary" />
          </div>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={methodRows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="method"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                  dy={6}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.06 }}
                  contentStyle={{
                    border: "none",
                    borderRadius: 12,
                    background: "var(--background)",
                    boxShadow: "none",
                    fontSize: 12,
                  }}
                  formatter={(value) => [money(Number(value)), "Collected"]}
                />
                <Bar dataKey="amount" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="rounded-2xl border border-border/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Branch performance</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Use this breakdown to decide where to focus stock and collections.
            </p>
          </div>
          <MapPin className="size-4 text-primary" />
        </div>
        <RichDataTable>
          <thead>
            <tr>
              <TableHead>Branch</TableHead>
              <TableHead align="right">Transactions</TableHead>
              <TableHead align="right">Revenue</TableHead>
              <TableHead align="right">Collected</TableHead>
              <TableHead align="right">Outstanding</TableHead>
              <TableHead align="right">Profit</TableHead>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.location}>
                <TableCell>
                  <LocationLabel>{row.location}</LocationLabel>
                </TableCell>
                <TableCell align="right">{row.sales}</TableCell>
                <TableCell align="right" className="font-semibold tabular-nums">
                  {money(row.revenue)}
                </TableCell>
                <TableCell align="right" className="tabular-nums">
                  {money(row.collected)}
                </TableCell>
                <TableCell align="right" className="font-semibold tabular-nums">
                  {money(row.outstanding)}
                </TableCell>
                <TableCell align="right" className="tabular-nums">
                  {money(row.profit)}
                </TableCell>
              </tr>
            ))}
          </tbody>
        </RichDataTable>
      </section>
      <section>
        <div className="flex items-center gap-2">
          <Lightbulb className="size-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">Insights to act on</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Signals from the selected financial scope.
            </p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {insights.map(({ Icon, title, detail }) => (
            <div key={title} className="rounded-2xl border border-border/60 p-3">
              <Icon className="size-4 text-primary" />
              <p className="mt-3 text-xs font-semibold">{title}</p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

type StockFilter = "all" | "in-stock" | "low" | "out-of-stock";
function productStockStatus(product: OmmarceData["products"][number]) {
  return product.stock === 0
    ? "Out of stock"
    : product.stock <= product.threshold
      ? "Low stock"
      : "In stock";
}
function matchesStockFilter(product: OmmarceData["products"][number], filter: StockFilter) {
  return (
    filter === "all" ||
    (filter === "in-stock" && product.stock > product.threshold) ||
    (filter === "low" && product.stock > 0 && product.stock <= product.threshold) ||
    (filter === "out-of-stock" && product.stock === 0)
  );
}
function ProductStockFilter({
  value,
  onChange,
  large = false,
}: {
  value: StockFilter;
  onChange: (value: StockFilter) => void;
  large?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-xl border border-border/70 bg-transparent font-medium text-muted-foreground",
        large ? "h-11 px-3 text-sm" : "h-8 rounded-full px-2 text-[11px]",
      )}
    >
      <Filter className={cn(large ? "size-4" : "size-3.5")} />
      <span className="sr-only">Filter products by stock</span>
      <select
        aria-label="Filter products by stock"
        value={value}
        onChange={(event) => onChange(event.target.value as StockFilter)}
        className={cn(
          "bg-transparent font-medium text-foreground outline-none",
          large ? "max-w-[116px] text-sm" : "max-w-[92px] text-[11px]",
        )}
      >
        <option value="all">All stock</option>
        <option value="in-stock">In stock</option>
        <option value="low">Low stock</option>
        <option value="out-of-stock">Out of stock</option>
      </select>
    </label>
  );
}

function InventoryProductGrid({
  data,
  location,
  onNavigateProduct,
  onOpenRecord,
}: {
  data: OmmarceData;
  location?: string;
  onNavigateProduct?: (productId: string) => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const { selectedLocation, productView: view } = useWorkspacePreferences();
  const [visibleCount, setVisibleCount] = useState(tableBatchSize);
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [dates, setDates] = useState<DateFilterValue>(allDates);
  const allProducts = useMemo(() => {
    const available = data.products.filter((product) => product.active !== false);
    return location ? available.filter((product) => product.location === location) : available;
  }, [data.products, location]);
  const products = useMemo(
    () =>
      allProducts.filter(
        (product) =>
          (location ||
            selectedLocation === "All locations" ||
            product.location === selectedLocation) &&
          matchesStockFilter(product, stockFilter) &&
          matchesDateFilter(product.createdAt, dates),
      ),
    [allProducts, location, selectedLocation, stockFilter, dates],
  );
  useEffect(
    () => setVisibleCount(tableBatchSize),
    [location, data.products, selectedLocation, stockFilter, dates],
  );
  const visibleProducts = products.slice(0, visibleCount);
  const title = location ? "Products at " + location : "Products";
  const description = location
    ? `${products.length} of ${allProducts.length} product${allProducts.length === 1 ? "" : "s"} currently held here`
    : "Browse products, stock levels, and attention areas";
  const selectProduct = (product: OmmarceData["products"][number]) => {
    if (onOpenRecord) onOpenRecord({ kind: "product", id: product.id });
    else onNavigateProduct?.(product.id);
  };
  return (
    <div className="mt-6 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <DateFilter value={dates} onChange={setDates} />
          <ProductStockFilter value={stockFilter} onChange={setStockFilter} />
        </div>
      </div>
      {products.length ? (
        <>
          <div className="min-w-0">
            {view === "grid" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={() => selectProduct(product)}
                    onOpenRecord={onOpenRecord}
                  />
                ))}
              </div>
            )}
            {view === "list" && (
              <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
                {visibleProducts.map((product) => (
                  <ProductListItem
                    key={product.id}
                    product={product}
                    onSelect={() => selectProduct(product)}
                  />
                ))}
              </div>
            )}
            {view === "table" && (
              <ProductTable products={visibleProducts} onSelect={selectProduct} />
            )}
          </div>
          {visibleCount < products.length && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setVisibleCount((current) => Math.min(current + tableBatchSize, products.length))
                }
                className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
              >
                Load more
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
          No products match the current filters.
        </p>
      )}
    </div>
  );
}

function DistributionLocationBrowser({
  data,
  expandedLocation,
  extraLocations,
  onNavigateLocation,
  onNavigateProduct,
  onOpenRecord,
}: {
  data: OmmarceData;
  expandedLocation?: string;
  extraLocations?: string[];
  onNavigateLocation: (location: string) => void;
  onNavigateProduct: (productId: string) => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const locationOptions = useMemo(
    () => [
      ...new Set([...data.branches.filter((branch) => branch.active).map((branch) => branch.name)]),
    ],
    [data.branches],
  );
  const activeLocation =
    expandedLocation && locationOptions.includes(expandedLocation) ? expandedLocation : undefined;
  return (
    <div className="mt-6 space-y-4">
      <div>
        <p className="text-sm font-semibold">Browse branches</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose a branch to see its stock, products, and activity.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {locationOptions.map((location) => {
          const products = data.products.filter(
            (product) => product.active !== false && product.location === location,
          );
          const units = products.reduce((sum, product) => sum + product.stock, 0);
          const low = products.filter((product) => product.stock <= product.threshold).length;
          const active = activeLocation === location;
          return (
            <button
              key={location}
              type="button"
              aria-expanded={active}
              onClick={() => onNavigateLocation(location)}
              className={cn(
                "group rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20",
                active && "border-primary/70 bg-muted/20",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-xl bg-muted text-muted-foreground",
                    active && "text-primary",
                  )}
                >
                  <MapPin className="size-4" />
                </span>
                <ArrowRight
                  className={cn(
                    "mt-1 size-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5",
                    active && "text-primary rotate-90",
                  )}
                />
              </div>
              <p className="mt-3 truncate text-sm font-semibold">{location}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {products.length} product{products.length === 1 ? "" : "s"} ·{" "}
                {units.toLocaleString()} units
              </p>
              <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                {low ? `${low} need${low === 1 ? "s" : ""} attention` : "Stock looks healthy"}
              </p>
            </button>
          );
        })}
      </div>
      {activeLocation && (
        <LocationOverview
          data={data}
          location={activeLocation}
          onNavigateProduct={onNavigateProduct}
          onOpenRecord={onOpenRecord}
        />
      )}
    </div>
  );
}

function LocationOverview({
  data,
  location,
  onNavigateProduct,
  onOpenRecord,
}: {
  data: OmmarceData;
  location: string;
  onNavigateProduct: (productId: string) => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const products = data.products.filter(
    (product) => product.active !== false && product.location === location,
  );
  const units = products.reduce((sum, product) => sum + product.stock, 0);
  const sales = data.sales.filter(
    (sale) => saleIsActive(sale) && sale.location === location,
  );
  const value = products.reduce((sum, product) => sum + productStockValue(product), 0);
  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-primary">
          <MapPin className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Location
          </p>
          <p className="mt-1 text-lg font-semibold">{location}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A live view of the stock and activity held here.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 border-y border-border/50 py-3 text-xs">
        <div>
          <p className="text-muted-foreground">Products</p>
          <p className="mt-1 font-semibold tabular-nums">{products.length}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Units</p>
          <p className="mt-1 font-semibold tabular-nums">{units.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Stock value</p>
          <p className="mt-1 font-semibold tabular-nums">{money(value)}</p>
        </div>
      </div>
      <InventoryProductGrid
        data={data}
        location={location}
        onNavigateProduct={onNavigateProduct}
        onOpenRecord={onOpenRecord}
      />
    </div>
  );
}

function InlineProductDetail({ product }: { product: OmmarceData["products"][number] }) {
  const low = product.stock <= product.threshold;
  const status = product.stock === 0 ? "Out of stock" : low ? "Low stock" : "In stock";
  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
            <ImageThumbnail
              src={product.imageUrls?.[0]}
              alt={`${product.name} image`}
              className="rounded-xl"
            />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Product
            </p>
            <p className="mt-1 text-lg font-semibold">{product.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{productMetaLabel(product)}</p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 text-xs font-semibold",
            product.stock === 0 || low ? "text-primary" : "text-muted-foreground",
          )}
        >
          {status}
        </span>
      </div>
      <DetailTable
        rows={[
          ["Location", product.location],
          ["Stock status", status],
          ["Available stock", `${product.stock} units`],
          ["Low stock alert level", `${product.threshold} units`],
          ["Purchase price", money(product.buy)],
          ["Selling price", money(product.price * (1 - product.discount / 100))],
          ["Discount", product.discount ? `${product.discount}%` : "None"],
        ]}
      />
      <StockHistoryButton product={product} className="text-xs font-semibold text-primary">
        View stock history ({product.stock} units)
      </StockHistoryButton>
      <p className="text-[11px] text-muted-foreground">
        Transfer this product or add a new inventory record from the actions below.
      </p>
    </div>
  );
}

type CustomerBalanceFilter = "all" | "owing" | "settled";
function customerSales(data: OmmarceData, customer: Customer) {
  return data.sales.filter((sale) => saleIsActive(sale) && sale.customer === customer.name);
}
function customerSalesForLocation(data: OmmarceData, customer: Customer, selectedLocation: string) {
  return customerSales(data, customer).filter(
    (sale) => selectedLocation === "All locations" || sale.location === selectedLocation,
  );
}
function customerOutstanding(
  data: OmmarceData,
  customer: Customer,
  selectedLocation = "All locations",
) {
  return customerSalesForLocation(data, customer, selectedLocation).reduce(
    (sum, sale) => sum + Math.max(0, sale.total - sale.paid),
    0,
  );
}
function customerBalanceLabel(
  data: OmmarceData,
  customer: Customer,
  selectedLocation = "All locations",
) {
  const due = customerOutstanding(data, customer, selectedLocation);
  return due > 0 ? "Balance due" : "Settled";
}
function CustomerBrowser({
  data,
  loading = false,
  onNavigateCustomer,
  onOpenRecord,
}: {
  data: OmmarceData;
  loading?: boolean;
  onNavigateCustomer?: (customerId: string) => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const { selectedLocation, productView: view } = useWorkspacePreferences();
  const [query, setQuery] = useState("");
  const [balance, setBalance] = useState<CustomerBalanceFilter>("all");
  const [visibleCount, setVisibleCount] = useState(tableBatchSize);
  const rows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.customers.filter((customer) => {
      const matchesQuery =
        !normalized ||
        `${customer.name} ${customer.phone} ${customer.email} ${customer.location}`
          .toLowerCase()
          .includes(normalized);
      const matchesLocation =
        selectedLocation === "All locations" || customer.location === selectedLocation;
      const due = customerOutstanding(data, customer, selectedLocation);
      const matchesBalance =
        balance === "all" ||
        (balance === "owing" && due > 0) ||
        (balance === "settled" && due === 0);
      return matchesQuery && matchesLocation && matchesBalance;
    });
  }, [balance, data, query, selectedLocation]);
  useEffect(() => setVisibleCount(tableBatchSize), [balance, query, selectedLocation, view]);
  const visibleRows = rows.slice(0, visibleCount);
  const selectCustomer = (customer: Customer) => {
    if (onOpenRecord) onOpenRecord({ kind: "customer", id: customer.id });
    else onNavigateCustomer?.(customer.id);
  };
  const countLabel =
    rows.length === data.customers.length
      ? `${data.customers.length}`
      : `${rows.length} of ${data.customers.length}`;
  return (
    <div className="mt-6 space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
        <div className="row-start-1 col-start-1 flex min-w-0 items-baseline gap-2">
          <p className="truncate text-sm font-semibold">Customers</p>
          <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
            {countLabel}
          </span>
        </div>
        <div className="row-start-2 col-start-1 col-span-2 flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-1 sm:justify-end">
          <label className="flex h-8 min-w-[96px] flex-1 items-center gap-2 rounded-full border border-border/70 px-2.5 text-[11px] text-muted-foreground">
            <Search className="size-3.5 shrink-0" />
            <span className="sr-only">Search customers</span>
            <input
              aria-label="Search customers"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name or phone…"
              size={1}
              className="min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:text-muted-foreground"
            />
          </label>
          <label className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-2 text-[11px] text-muted-foreground">
            <span className="sr-only">Filter customers by balance</span>
            <select
              aria-label="Filter customers by balance"
              value={balance}
              onChange={(event) => setBalance(event.target.value as CustomerBalanceFilter)}
              className="bg-transparent text-[11px] font-medium text-foreground outline-none"
            >
              <option value="all">All customers</option>
              <option value="owing">With balance</option>
              <option value="settled">Settled</option>
            </select>
          </label>
        </div>
      </div>
      {loading ? (
        <ChatRowsSkeleton rows={4} columns={4} />
      ) : rows.length ? (
        <>
          <div className="min-w-0">
            {view === "grid" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleRows.map((customer) => (
                  <CustomerCard
                    key={customer.id}
                    customer={customer}
                    data={data}
                    selectedLocation={selectedLocation}
                    onSelect={() => selectCustomer(customer)}
                  />
                ))}
              </div>
            )}
            {view === "list" && (
              <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
                {visibleRows.map((customer) => (
                  <CustomerListItem
                    key={customer.id}
                    customer={customer}
                    data={data}
                    selectedLocation={selectedLocation}
                    onSelect={() => selectCustomer(customer)}
                  />
                ))}
              </div>
            )}
            {view === "table" && (
              <CustomerTable
                customers={visibleRows}
                data={data}
                selectedLocation={selectedLocation}
                onSelect={selectCustomer}
              />
            )}
          </div>
          {visibleCount < rows.length && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setVisibleCount((current) => Math.min(current + tableBatchSize, rows.length))
                }
                className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
              >
                Load more
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
          {selectedLocation === "All locations"
            ? "No customers match the current filters."
            : `No customers are assigned to ${selectedLocation}. Switch to All branches or choose another branch.`}
        </p>
      )}
    </div>
  );
}
function CustomerCard({
  customer,
  data,
  selectedLocation,
  onSelect,
}: {
  customer: Customer;
  data: OmmarceData;
  selectedLocation: string;
  onSelect: () => void;
}) {
  const sales = customerSalesForLocation(data, customer, selectedLocation);
  const spent = sales.reduce((sum, sale) => sum + sale.total, 0);
  const due = customerOutstanding(data, customer, selectedLocation);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="min-w-0 rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
    >
      <div className="flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <UsersRound className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{customer.name}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {customer.phone}
            {customer.email ? ` · ${customer.email}` : ""}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 text-[10px] font-semibold",
            due > 0 ? "text-primary" : "text-muted-foreground",
          )}
        >
          {customerBalanceLabel(data, customer, selectedLocation)}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/45 pt-3 text-[11px]">
        <div>
          <p className="text-muted-foreground">Location</p>
          <p className="mt-1 truncate font-medium">
            <LocationLabel>{customer.location}</LocationLabel>
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Purchases</p>
          <p className="mt-1 font-semibold tabular-nums">{sales.length}</p>
        </div>
        <div className="text-right">
          <p className="text-muted-foreground">Outstanding</p>
          <p className="mt-1 font-semibold tabular-nums">{money(due)}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] font-medium text-muted-foreground">
        Total spent · {money(spent)}
      </p>
    </button>
  );
}
function CustomerListItem({
  customer,
  data,
  selectedLocation,
  onSelect,
}: {
  customer: Customer;
  data: OmmarceData;
  selectedLocation: string;
  onSelect: () => void;
}) {
  const sales = customerSalesForLocation(data, customer, selectedLocation);
  const due = customerOutstanding(data, customer, selectedLocation);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/20"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
        <UsersRound className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{customer.name}</span>
        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
          {customer.phone} · {customer.location}
        </span>
      </span>
      <span className="hidden min-w-0 text-right sm:block">
        <span className="block truncate text-[11px] text-muted-foreground">
          {customer.email || "No email"}
        </span>
        <span className="mt-0.5 block text-[10px] text-muted-foreground">
          {sales.length} purchase{sales.length === 1 ? "" : "s"}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold tabular-nums">{money(due)}</span>
        <span
          className={cn(
            "mt-0.5 block text-[10px] font-medium",
            due > 0 ? "text-primary" : "text-muted-foreground",
          )}
        >
          {due > 0 ? "Balance due" : "Settled"}
        </span>
      </span>
    </button>
  );
}
function CustomerTable({
  customers,
  data,
  selectedLocation,
  onSelect,
}: {
  customers: Customer[];
  data: OmmarceData;
  selectedLocation: string;
  onSelect: (customer: Customer) => void;
}) {
  return (
    <RichDataTable>
      <thead>
        <tr>
          <TableHead>Added</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Location</TableHead>
          <TableHead align="right">Purchases</TableHead>
          <TableHead align="right">Spent</TableHead>
          <TableHead align="right">Outstanding</TableHead>
        </tr>
      </thead>
      <tbody>
        {customers.map((customer) => {
          const sales = customerSalesForLocation(data, customer, selectedLocation);
          const spent = sales.reduce((sum, sale) => sum + sale.total, 0);
          const due = customerOutstanding(data, customer, selectedLocation);
          return (
            <tr key={customer.id}>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {formatRecordDate(customer.createdAt)}
              </TableCell>
              <TableCell>
                <button
                  type="button"
                  onClick={() => onSelect(customer)}
                  className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                >
                  {customer.name}
                </button>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  {customer.phone}
                  {customer.email ? ` · ${customer.email}` : ""}
                </span>
              </TableCell>
              <TableCell>
                <LocationLabel>{customer.location}</LocationLabel>
              </TableCell>
              <TableCell align="right" className="tabular-nums">
                {sales.length}
              </TableCell>
              <TableCell align="right" className="font-semibold tabular-nums">
                {money(spent)}
              </TableCell>
              <TableCell
                align="right"
                className={cn("font-semibold tabular-nums", due > 0 && "text-primary")}
              >
                {money(due)}
              </TableCell>
            </tr>
          );
        })}
      </tbody>
    </RichDataTable>
  );
}
function InlineCustomerDetail({ customer, data }: { customer: Customer; data: OmmarceData }) {
  const { selectedLocation } = useWorkspacePreferences();
  const sales = customerSalesForLocation(data, customer, selectedLocation);
  const payments = data.payments.filter(
    (payment) =>
      payment.customer === customer.name &&
      (selectedLocation === "All locations" || sales.some((sale) => sale.id === payment.saleId)),
  );
  const spent = sales.reduce((sum, sale) => sum + sale.total, 0);
  const paid = sales.reduce((sum, sale) => sum + sale.paid, 0);
  const due = Math.max(0, spent - paid);
  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-primary">
          <UsersRound className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Customer
          </p>
          <p className="mt-1 text-lg font-semibold">{customer.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {customer.phone}
            {customer.email ? ` · ${customer.email}` : ""}
          </p>
        </div>
      </div>
      <DetailTable
        rows={[
          ["Location", customer.location],
          ["Recorded purchases", String(sales.length)],
          ["Total spent", money(spent)],
          ["Payments received", money(paid)],
          ["Outstanding", money(due)],
        ]}
      />
      {!sales.length && (
        <p className="rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
          {selectedLocation === "All locations"
            ? "No sales have been recorded for this customer yet."
            : `No sales have been recorded for this customer at ${selectedLocation}.`}
        </p>
      )}
      {sales.length > 0 && (
        <section>
          <p className="mb-2 text-sm font-semibold">Recent purchases</p>
          <RichDataTable>
            <thead>
              <tr>
                <TableHead>Product</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead align="right">Total</TableHead>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <TableCell>
                    {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                  </TableCell>
                  <TableCell>
                    <LocationLabel>{sale.location}</LocationLabel>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{sale.date}</TableCell>
                  <TableCell>{sale.paymentStatus}</TableCell>
                  <TableCell align="right" className="font-semibold tabular-nums">
                    {money(sale.total)}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
      {payments.length > 0 && (
        <section>
          <p className="mb-2 text-sm font-semibold">Payment history</p>
          <RichDataTable>
            <thead>
              <tr>
                <TableHead>Customer</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Date</TableHead>
                <TableHead align="right">Amount</TableHead>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <TableCell>{payment.customer}</TableCell>
                  <TableCell>{payment.method}</TableCell>
                  <TableCell className="text-muted-foreground">{payment.date}</TableCell>
                  <TableCell align="right" className="font-semibold tabular-nums">
                    {money(payment.amount)}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
    </div>
  );
}

function ProductCard({
  product,
  onSelect,
  onOpenRecord,
}: {
  product: OmmarceData["products"][number];
  onSelect?: () => void;
  onOpenRecord?: (record: RecordPreview) => void;
}) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const low = product.stock <= product.threshold;
  const status = product.stock === 0 ? "Out of stock" : low ? "Low stock" : "In stock";
  const activate = onSelect ?? (() => onOpenRecord?.({ kind: "product", id: product.id }));
  const interactive = Boolean(onSelect || onOpenRecord);
  return (
    <>
      <div
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        onClick={interactive ? activate : undefined}
        onKeyDown={
          interactive
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  activate();
                }
              }
            : undefined
        }
        className={cn(
          "min-w-0 rounded-2xl border border-border/60 p-3 text-left transition-colors",
          interactive ? "hover:border-primary/60 hover:bg-muted/20" : "cursor-default",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              role={product.imageUrls?.[0] ? "button" : undefined}
              tabIndex={product.imageUrls?.[0] ? 0 : undefined}
              aria-label={product.imageUrls?.[0] ? `Preview ${product.name} image` : undefined}
              onClick={(event) => {
                if (!product.imageUrls?.[0]) return;
                event.stopPropagation();
                setImagePreview(product.imageUrls[0]);
              }}
              onKeyDown={(event) => {
                if (!product.imageUrls?.[0]) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  setImagePreview(product.imageUrls[0]);
                }
              }}
              className={cn(
                "grid size-8 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground",
                product.imageUrls?.[0] &&
                  "cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary",
              )}
            >
              <ImageThumbnail
                src={product.imageUrls?.[0]}
                alt={`${product.name} image`}
                className="rounded-xl"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{product.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {productMetaLabel(product)}
              </p>
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 text-[10px] font-semibold",
              product.active === false
                ? "text-primary"
                : product.stock === 0 || low
                  ? "text-primary"
                  : "text-muted-foreground",
            )}
          >
            {product.active === false ? "Not available" : status}
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">Stock</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">
              <StockHistoryButton product={product}>
                {product.stock.toLocaleString()}
                <span className="ml-1 text-[11px] font-medium text-muted-foreground">units</span>
              </StockHistoryButton>
            </p>
            <p className="text-[10px] text-muted-foreground">
              Added {formatRecordDate(product.createdAt)}
            </p>
          </div>
          <div className="text-right">
            <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <MapPin className="size-3 text-primary" />
              {product.location}
            </p>
            <p className="mt-0.5 text-xs font-semibold tabular-nums">
              {money(product.price * (1 - product.discount / 100))}
              {product.discount > 0 && (
                <span className="ml-1 text-[10px] font-medium text-primary">
                  -{product.discount}%
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
      <ImagePreviewDialog
        src={imagePreview}
        alt={`${product.name} image preview`}
        onClose={() => setImagePreview(null)}
      />
    </>
  );
}

function ProductListItem({
  product,
  onSelect,
}: {
  product: OmmarceData["products"][number];
  onSelect: () => void;
}) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const low = product.stock <= product.threshold;
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect();
          }
        }}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/20"
      >
        <span className="w-[74px] shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
          {formatRecordDate(product.createdAt)}
        </span>
        <span
          role={product.imageUrls?.[0] ? "button" : undefined}
          tabIndex={product.imageUrls?.[0] ? 0 : undefined}
          aria-label={product.imageUrls?.[0] ? `Preview ${product.name} image` : undefined}
          onClick={(event) => {
            if (!product.imageUrls?.[0]) return;
            event.stopPropagation();
            setImagePreview(product.imageUrls[0]);
          }}
          onKeyDown={(event) => {
            if (!product.imageUrls?.[0]) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              setImagePreview(product.imageUrls[0]);
            }
          }}
          className={cn(
            "grid size-8 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground",
            product.imageUrls?.[0] &&
              "cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary",
          )}
        >
          <ImageThumbnail
            src={product.imageUrls?.[0]}
            alt={`${product.name} image`}
            className="rounded-xl"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{product.name}</span>
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
            {product.code} · {product.location}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-semibold tabular-nums">
            <StockHistoryButton product={product}>
              {product.stock.toLocaleString()} units
            </StockHistoryButton>
          </span>
          <span
            className={cn(
              "mt-0.5 block text-[10px] font-medium",
              product.active === false || low ? "text-primary" : "text-muted-foreground",
            )}
          >
            {product.active === false
              ? "Not available"
              : product.stock === 0
                ? "Out of stock"
                : low
                  ? "Low stock"
                  : "In stock"}
          </span>
        </span>
      </div>
      <ImagePreviewDialog
        src={imagePreview}
        alt={`${product.name} image preview`}
        onClose={() => setImagePreview(null)}
      />
    </>
  );
}

function ProductTable({
  products,
  onSelect,
}: {
  products: OmmarceData["products"];
  onSelect: (product: OmmarceData["products"][number]) => void;
}) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  return (
    <>
      <RichDataTable>
        <thead>
          <tr>
            <TableHead>Date added</TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Location</TableHead>
            <TableHead align="right">Stock</TableHead>
            <TableHead align="right">Status</TableHead>
            <TableHead align="right">Discount</TableHead>
            <TableHead align="right">Price</TableHead>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const status = productStockStatus(product);
            return (
              <tr key={product.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatRecordDate(product.createdAt)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {product.imageUrls?.[0] ? (
                      <button
                        type="button"
                        className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                        onClick={() => setImagePreview(product.imageUrls?.[0] ?? null)}
                        aria-label={`Preview ${product.name} image`}
                      >
                        <ImageThumbnail
                          src={product.imageUrls[0]}
                          alt={`${product.name} image`}
                          className="rounded-lg"
                        />
                      </button>
                    ) : (
                      <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                        <ImageThumbnail
                          src={undefined}
                          alt={`${product.name} image`}
                          className="rounded-lg"
                        />
                      </span>
                    )}
                    <span>
                      <button
                        type="button"
                        onClick={() => onSelect(product)}
                        className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                      >
                        {product.name}
                      </button>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {productMetaLabel(product)}
                      </span>
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <LocationLabel>{product.location}</LocationLabel>
                </TableCell>
                <TableCell
                  align="right"
                  className={cn(
                    "font-semibold tabular-nums",
                    product.stock <= product.threshold && "text-primary",
                  )}
                >
                  <StockHistoryButton product={product}>
                    {product.stock.toLocaleString()}
                  </StockHistoryButton>
                </TableCell>
                <TableCell
                  align="right"
                  className={cn(
                    "font-medium",
                    product.active === false || product.stock <= product.threshold
                      ? "text-primary"
                      : "",
                  )}
                >
                  {product.active === false ? "Not available" : status}
                </TableCell>
                <TableCell align="right" className="font-medium tabular-nums">
                  {product.discount ? `-${product.discount}%` : "—"}
                </TableCell>
                <TableCell align="right" className="font-semibold tabular-nums">
                  {money(product.price * (1 - product.discount / 100))}
                </TableCell>
              </tr>
            );
          })}
        </tbody>
      </RichDataTable>
      <ImagePreviewDialog
        src={imagePreview}
        alt="Product image preview"
        onClose={() => setImagePreview(null)}
      />
    </>
  );
}

function InlineFlowChart({
  section,
  data,
  revenuePoint = "All branches",
}: {
  section: ChatSection;
  data: OmmarceData;
  revenuePoint?: string;
}) {
  const barMode = section === "inventory" || section === "distribution" || section === "customers";
  const activeSales = data.sales.filter(saleIsActive);
  const revenueSales =
    revenuePoint === "All branches"
      ? activeSales
      : activeSales.filter((sale) => sale.location === revenuePoint);
  const chartLocations = [...new Set(data.products.map((product) => product.location))];
  const chartData =
    section === "customers"
      ? data.customers
          .map((customer) => ({
            label: customer.name.split(" ")[0],
            value: revenueSales
              .filter((s) => s.customer === customer.name)
              .reduce((sum, s) => sum + s.total - s.paid, 0),
          }))
          .filter((item) => item.value > 0)
          .slice(0, 6)
      : barMode
        ? chartLocations.map((location) => ({
            label: location.replace(/\s+(Branch|Store)$/i, ""),
            value: data.products
              .filter((product) => product.active !== false && product.location === location)
              .reduce((sum, product) => sum + product.stock, 0),
          }))
        : revenueSales
            .slice(0, 6)
            .reverse()
            .map((sale) => ({ label: sale.date, value: sale.total }));
  const title =
    section === "customers"
      ? "Outstanding by customer"
      : barMode
        ? "Stock by branch"
        : "Revenue trend";
  const description =
    section === "customers"
      ? "Balances that still need attention"
      : barMode
        ? "Units currently held at each branch"
        : revenuePoint === "All branches"
          ? "Sales value across the current records"
          : `Sales value from ${revenuePoint}`;
  return (
    <div className="mt-6 rounded-[22px] py-1">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-3 h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {barMode ? (
            <BarChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                dy={6}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "var(--primary)", fillOpacity: 0.06 }}
                contentStyle={{
                  border: "none",
                  borderRadius: 12,
                  background: "var(--background)",
                  boxShadow: "none",
                  fontSize: 12,
                }}
                formatter={(value) => [
                  Number(value).toLocaleString(),
                  section === "customers" ? "Outstanding" : "Units",
                ]}
              />
              <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={34} />
            </BarChart>
          ) : (
            <AreaChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`inline-flow-fill-${section}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                dy={6}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ stroke: "var(--primary)", strokeOpacity: 0.25 }}
                contentStyle={{
                  border: "none",
                  borderRadius: 12,
                  background: "var(--background)",
                  boxShadow: "none",
                  fontSize: 12,
                }}
                formatter={(value) => [money(Number(value)), "Revenue"]}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--primary)"
                strokeWidth={2.5}
                fill={`url(#inline-flow-fill-${section})`}
                dot={{ r: 3, fill: "var(--primary)", stroke: "var(--background)", strokeWidth: 2 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function inventoryContextActions(context: InventoryWorkspaceContext): ComposerAction[] {
  if (context.kind === "locations")
    return [
      { label: "Product", Icon: Boxes, kind: "view" },
      { label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" },
      { label: "Search", Icon: Search, kind: "focus", compact: true },
    ];
  if (context.kind === "product")
    return [
      { label: "New product", Icon: Plus, kind: "create" },
      {
        label: "Transfer product",
        Icon: ArrowRightLeft,
        kind: "quick",
        quick: "transfer",
        seed: { productId: context.productId },
      },
      { label: "Search", Icon: Search, kind: "focus", compact: true },
    ];
  return [
    { label: "New product", Icon: Plus, kind: "create" },
    { label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" },
    { label: "Search", Icon: Search, kind: "focus", compact: true },
  ];
}

function customerContextActions(context: InventoryWorkspaceContext): ComposerAction[] {
  return [
    { label: "Management", Icon: UsersRound, kind: "view" },
    { label: "Payment", Icon: WalletCards, kind: "quick", quick: "payment" },
    { label: "New customer", Icon: Plus, kind: "create", compact: true },
    { label: "Search", Icon: Search, kind: "focus", compact: true },
  ];
}

function distributionContextActions(context: InventoryWorkspaceContext): ComposerAction[] {
  if (context.kind === "locations")
    return [
      { label: "New branch", Icon: Plus, kind: "create" },
      { label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" },
    ];
  if (context.kind === "location")
    return [{ label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" }];
  if (context.kind === "product")
    return [
      {
        label: "Transfer product",
        Icon: ArrowRightLeft,
        kind: "quick",
        quick: "transfer",
        seed: { productId: context.productId },
      },
    ];
  return [{ label: "Transfer", Icon: ArrowRightLeft, kind: "quick", quick: "transfer" }];
}

type OverviewShortcut = "sale" | "product" | "transfer" | "customer" | "payment";

const overviewShortcuts: Array<{
  key: OverviewShortcut;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}> = [
  { key: "sale", label: "New sale", Icon: ShoppingBag },
  { key: "product", label: "New product", Icon: Boxes },
  { key: "transfer", label: "Transfer products", Icon: ArrowRightLeft },
  { key: "customer", label: "New customer", Icon: UsersRound },
  { key: "payment", label: "Record payment", Icon: WalletCards },
];

function OverviewShortcuts({ onSelect }: { onSelect: (shortcut: OverviewShortcut) => void }) {
  const { scrollToBottom } = useStickToBottomContext();
  const selectShortcut = (shortcut: OverviewShortcut) => {
    onSelect(shortcut);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        void scrollToBottom();
      });
    });
  };
  return (
    <section className="mt-6" aria-labelledby="overview-shortcuts-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id="overview-shortcuts-title" className="text-base font-semibold">
          Shortcuts
        </h3>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5 md:gap-3">
        {overviewShortcuts.map(({ key, label, Icon }) => (
          <Button
            key={key}
            type="button"
            variant="ghost"
            onClick={() => selectShortcut(key)}
            className="h-auto min-h-12 justify-start gap-2.5 rounded-2xl border border-border/70 bg-transparent px-3 py-2 text-left hover:bg-muted/45"
          >
            <Icon className="size-5 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block truncate text-xs font-normal text-foreground">{label}</span>
            </span>
          </Button>
        ))}
      </div>
    </section>
  );
}

function ComposerActions({
  section,
  workspaceSection,
  workspaceMode,
  workspaceContext,
  activeAction,
  onAction,
  onSection,
  onSearch,
  onBack,
  replaceSearchWithClear,
  onClear,
  actionsOverride,
}: {
  section: ChatSection;
  workspaceSection?: ChatSection;
  workspaceMode?: InlineWorkspace["mode"];
  workspaceContext?: InventoryWorkspaceContext;
  activeAction?: string;
  onAction: (action: ComposerAction) => void;
  onSection: (section: ChatSection) => void;
  onSearch: () => void;
  onBack?: () => void;
  replaceSearchWithClear?: boolean;
  onClear?: () => void;
  actionsOverride?: ComposerAction[];
}) {
  const select = (action: ComposerAction) => {
    if (action.kind === "focus") return onSearch();
    if (action.kind === "section" && action.section) return onSection(action.section);
    onAction(action);
  };
  const contextActions =
    workspaceContext && workspaceSection === "distribution"
      ? distributionContextActions(workspaceContext)
      : workspaceContext && workspaceSection === "inventory"
        ? inventoryContextActions(workspaceContext)
        : workspaceContext && workspaceSection === "customers"
          ? customerContextActions(workspaceContext)
          : undefined;
  const actions =
    workspaceMode === "create" || workspaceMode === "transfer" || workspaceMode === "stock"
      ? composerActions[section].filter((action) => action.kind !== "create")
      : (actionsOverride ?? contextActions ?? composerActions[section]);
  const { role: composerRole, canOpen: composerCanOpen } = useAccess();
  const allowedActions = actions.filter(
    (action) =>
      (!action.section ||
        (action.section === "payments" &&
          (composerRole === "Admin" || composerRole === "Super Admin")) ||
        composerCanOpen(chatSections[action.section].path)) &&
      (action.section !== "payments" ||
        composerRole === "Admin" ||
        composerRole === "Super Admin") &&
      !(composerRole === "Admin" && (action.quick === "sale" || action.quick === "payment")),
  );
  const primaryActions = allowedActions.filter(
    (action) => !action.compact && action.kind !== "focus",
  );
  const compactActions = allowedActions.filter(
    (action) => action.compact || action.kind === "focus",
  );
  const renderAction = (action: ComposerAction) => {
    const isClearAction = replaceSearchWithClear && action.kind === "focus";
    const ActionIcon = isClearAction ? X : action.Icon;
    const showLabel = !action.compact || isClearAction;
    const stockActive = workspaceMode === "stock" && action.quick === "stock";
    const actionActive = activeAction === action.label;
    const active = stockActive || actionActive;
    return (
      <Button
        key={action.label}
        type="button"
        variant="ghost"
        size="sm"
        aria-label={isClearAction ? "Clear chat" : action.label}
        aria-pressed={active ? true : undefined}
        title={isClearAction ? "Clear chat" : action.label}
        onClick={stockActive ? undefined : isClearAction ? onClear : () => select(action)}
        className={cn(
          "ommarce-composer-action h-7 gap-1 rounded text-[11px] font-medium text-muted-foreground hover:bg-transparent hover:text-foreground",
          action.compact && !isClearAction ? "w-7 px-0" : "px-2",
          ["Reports", "Customers", "Products", "Stock"].includes(action.label) &&
            "ommarce-composer-action-labelled",
          active && "bg-muted font-semibold text-foreground hover:bg-muted hover:text-foreground",
          stockActive &&
            "bg-foreground font-semibold text-background hover:bg-foreground hover:text-background",
        )}
      >
        <ActionIcon className="size-3.5" />
        {showLabel && <span>{isClearAction ? "Clear" : action.label}</span>}
      </Button>
    );
  };
  const backLabel =
    section === "distribution" && workspaceContext?.kind === "location" ? "Branches" : "Back";
  const backTitle = backLabel === "Back" ? "Back to the previous chat context" : "Back to branches";
  if (workspaceMode === "sale")
    return (
      <div className="ommarce-composer-actions flex min-w-0 flex-1 items-center gap-2">
        <div className="ommarce-hide-scrollbar min-w-0 flex-1 overflow-x-auto">
          <div className="flex min-w-max items-center gap-1">
            {primaryActions.map(renderAction)}
          </div>
        </div>
        {compactActions.length > 0 && (
          <div className="flex shrink-0 items-center gap-1">{compactActions.map(renderAction)}</div>
        )}
      </div>
    );
  return (
    <div className="ommarce-composer-actions flex min-w-0 flex-1 items-center gap-2">
      <div className="ommarce-hide-scrollbar min-w-0 flex-1 overflow-x-auto">
        <div className="flex min-w-max items-center gap-1">
          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              title={backTitle}
              onClick={onBack}
              className="ommarce-composer-action h-7 gap-1 rounded px-2 text-[11px] font-medium text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <ChevronLeft className="size-3.5" />
              <span>{backLabel}</span>
            </Button>
          )}
          {primaryActions.map(renderAction)}
        </div>
      </div>
      {compactActions.length > 0 && (
        <div className="flex shrink-0 items-center gap-1">{compactActions.map(renderAction)}</div>
      )}
    </div>
  );
}

function SearchResults({
  results,
  onOpenRecord,
}: {
  results: SearchResult;
  onOpenRecord: (record: RecordPreview) => void;
}) {
  const total =
    results.products.length +
    results.customers.length +
    results.sales.length +
    results.payments.length +
    results.transfers.length;
  const [visibleCounts, setVisibleCounts] = useState<Record<string, number>>({});
  useEffect(() => setVisibleCounts({}), [results.query]);
  const visibleRows = <T,>(key: string, rows: T[]) =>
    rows.slice(0, visibleCounts[key] ?? tableBatchSize);
  const loadMore = (key: string, totalRows: number): TableLoadMore | undefined => {
    const visible = visibleCounts[key] ?? tableBatchSize;
    if (visible >= totalRows) return undefined;
    return {
      visible,
      total: totalRows,
      onLoadMore: () =>
        setVisibleCounts((current) => ({
          ...current,
          [key]: Math.min((current[key] ?? tableBatchSize) + tableBatchSize, totalRows),
        })),
    };
  };
  if (!total)
    return (
      <section className="ml-0 pt-1">
        <p className="text-sm text-muted-foreground">
          No {results.scope === "products" ? "products" : "records"} matched “{results.query}”.{" "}
          {results.scope === "products"
            ? "Try a product name, code, or category."
            : "Try a product name, customer, sale details, or branch."}
        </p>
      </section>
    );
  return (
    <div className="ml-0 space-y-6 pt-1">
      {results.products.length > 0 && (
        <ProductSearchCollection
          products={visibleRows("products", results.products)}
          total={results.products.length}
          loadMore={loadMore("products", results.products.length)}
          onOpenRecord={onOpenRecord}
        />
      )}
      {results.customers.length > 0 && (
        <section>
          <SearchResultHeading label="Customers" count={results.customers.length} />
          <RichDataTable loadMore={loadMore("customers", results.customers.length)}>
            <thead>
              <tr>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Location</TableHead>
              </tr>
            </thead>
            <tbody>
              {visibleRows("customers", results.customers).map((customer) => (
                <tr key={customer.id}>
                  <TableCell>
                    <RecordLink
                      record={{ kind: "customer", id: customer.id }}
                      onOpenRecord={onOpenRecord}
                    >
                      {customer.name}
                    </RecordLink>
                  </TableCell>
                  <TableCell>{customer.phone}</TableCell>
                  <TableCell>
                    <LocationLabel>{customer.location}</LocationLabel>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
      {results.sales.length > 0 && (
        <section>
          <SearchResultHeading label="Sales" count={results.sales.length} />
          <RichDataTable loadMore={loadMore("sales", results.sales.length)}>
            <thead>
              <tr>
                <TableHead>Product</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Collection</TableHead>
                <TableHead align="right">Balance</TableHead>
              </tr>
            </thead>
            <tbody>
              {visibleRows("sales", results.sales).map((sale) => (
                <tr key={sale.id}>
                  <TableCell>
                    <RecordLink record={{ kind: "sale", id: sale.id }} onOpenRecord={onOpenRecord}>
                      {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                    </RecordLink>
                  </TableCell>
                  <TableCell>{sale.customer}</TableCell>
                  <TableCell>
                    <LocationLabel>{sale.location}</LocationLabel>
                  </TableCell>
                  <TableCell>{sale.paymentStatus}</TableCell>
                  <TableCell>{sale.fulfillment}</TableCell>
                  <TableCell align="right" className="font-semibold tabular-nums">
                    {money(sale.total - sale.paid)}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
      {results.payments.length > 0 && (
        <section>
          <SearchResultHeading label="Payments" count={results.payments.length} />
          <RichDataTable loadMore={loadMore("payments", results.payments.length)}>
            <thead>
              <tr>
                <TableHead>Customer</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Date</TableHead>
                <TableHead align="right">Amount</TableHead>
              </tr>
            </thead>
            <tbody>
              {visibleRows("payments", results.payments).map((payment) => (
                <tr key={payment.id}>
                  <TableCell>
                    <RecordLink
                      record={{ kind: "payment", id: payment.id }}
                      onOpenRecord={onOpenRecord}
                    >
                      {payment.customer}
                    </RecordLink>
                  </TableCell>
                  <TableCell>{payment.method}</TableCell>
                  <TableCell className="text-muted-foreground">{payment.date}</TableCell>
                  <TableCell align="right" className="font-semibold tabular-nums">
                    {money(payment.amount)}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
      {results.transfers.length > 0 && (
        <section>
          <SearchResultHeading label="Transfers" count={results.transfers.length} />
          <RichDataTable loadMore={loadMore("transfers", results.transfers.length)}>
            <thead>
              <tr>
                <TableHead>Product</TableHead>
                <TableHead>Route</TableHead>
                <TableHead align="right">Status</TableHead>
              </tr>
            </thead>
            <tbody>
              {visibleRows("transfers", results.transfers).map((transfer) => (
                <tr key={transfer.id}>
                  <TableCell>
                    <RecordLink
                      record={{ kind: "transfer", id: transfer.id }}
                      onOpenRecord={onOpenRecord}
                    >
                      {transfer.product}
                    </RecordLink>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3 text-primary" />
                      {transfer.from} → {transfer.to}
                    </span>
                  </TableCell>
                  <TableCell align="right" className="font-medium">
                    {transfer.status}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </section>
      )}
    </div>
  );
}

function SuggestionStrip({
  suggestions,
  onAsk,
}: {
  suggestions: string[];
  onAsk: (prompt: string) => void;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0 });
  }, [suggestions]);
  return (
    <div
      ref={stripRef}
      className="ommarce-suggestion-strip ommarce-hide-scrollbar mx-auto w-full max-w-3xl shrink-0 overflow-x-auto pt-1"
    >
      <div className="ommarce-suggestion-strip-content flex w-max min-w-full items-center justify-center gap-x-2 px-1">
        {suggestions.map((prompt) => (
          <Button
            key={prompt}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onAsk(prompt)}
            className="h-7 shrink-0 whitespace-nowrap rounded-full border-0 bg-transparent px-2.5 text-[11px] font-medium text-muted-foreground hover:bg-transparent hover:text-primary"
          >
            {prompt}
          </Button>
        ))}
      </div>
    </div>
  );
}

function SearchResultHeading({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center gap-2">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <span className="text-[11px] text-muted-foreground">{count}</span>
    </div>
  );
}

function ProductSearchDialog({
  data,
  loading = false,
  onClose,
  onOpenRecord,
}: {
  data: OmmarceData;
  loading?: boolean;
  onClose: () => void;
  onOpenRecord: (record: RecordPreview) => void;
}) {
  const { selectedLocation } = useWorkspacePreferences();
  const [query, setQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const products = useMemo(() => {
    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    const matches = data.products
      .filter(
        (product) =>
          product.active !== false &&
          (selectedLocation === "All locations" || product.location === selectedLocation) &&
          matchesStockFilter(product, stockFilter),
      )
      .filter((product) => {
        if (!terms.length) return true;
        const searchable = [product.name, product.code, product.category, product.location]
          .join(" ")
          .toLocaleLowerCase();
        return terms.every((term) => searchable.includes(term));
      });
    return matches.sort((a, b) => {
      if (!normalizedQuery) return a.name.localeCompare(b.name);
      const score = (product: OmmarceData["products"][number]) => {
        const name = product.name.toLocaleLowerCase();
        const code = product.code.toLocaleLowerCase();
        return code === normalizedQuery
          ? 4
          : code.startsWith(normalizedQuery)
            ? 3
            : name.startsWith(normalizedQuery)
              ? 2
              : 1;
      };
      return score(b) - score(a) || a.name.localeCompare(b.name);
    });
  }, [data.products, normalizedQuery, selectedLocation, stockFilter]);
  const visibleProducts = products.slice(0, 8);
  return (
    <Dialog
      title="Search products"
      description="Find a product by its name or unique code."
      onClose={onClose}
      wide
    >
      <div className="space-y-5">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-input bg-transparent px-3 focus-within:border-primary">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search product by name or code"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by product name or code…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear product search"
              onClick={() => setQuery("")}
              className="size-7 rounded-full p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </label>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {loading
                ? "Loading products…"
                : normalizedQuery
                  ? `${products.length} matching product${products.length === 1 ? "" : "s"}`
                  : "Suggested products"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {loading
                ? "Product records will appear as soon as they are available."
                : normalizedQuery
                  ? "Select a result to open its product details."
                  : "Start typing a product name or code to narrow the list."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ProductStockFilter value={stockFilter} onChange={setStockFilter} />
          </div>
        </div>
        {loading ? (
          <ChatProductListSkeleton />
        ) : visibleProducts.length ? (
          <div className="grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {visibleProducts.map((product) => {
              const status = productStockStatus(product);
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onOpenRecord({ kind: "product", id: product.id })}
                  className="group flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground group-hover:text-primary">
                    <Boxes className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{product.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {productMetaLabel(product)}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {product.location}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={cn(
                        "block text-[10px] font-semibold",
                        product.stock === 0 || product.stock <= product.threshold
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {status}
                    </span>
                    <span className="mt-1 block text-[11px] font-medium tabular-nums text-foreground">
                      {product.stock.toLocaleString()} units
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center">
            <Search className="mx-auto size-5 text-muted-foreground/70" />
            <p className="mt-2 text-sm font-semibold">No products found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try the product name, code, category, or location.
            </p>
          </div>
        )}
        {products.length > visibleProducts.length && (
          <p className="text-center text-[11px] text-muted-foreground">
            Showing the first {visibleProducts.length} results. Refine the name or code to narrow
            the list.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function ProductSearchCollection({
  products,
  total,
  loadMore,
  onOpenRecord,
}: {
  products: OmmarceData["products"];
  total: number;
  loadMore?: TableLoadMore;
  onOpenRecord: (record: RecordPreview) => void;
}) {
  const { selectedLocation, productView: view } = useWorkspacePreferences();
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const filteredProducts = products.filter(
    (product) =>
      (selectedLocation === "All locations" || product.location === selectedLocation) &&
      matchesStockFilter(product, stockFilter),
  );
  const productContent = filteredProducts.length ? (
    view === "grid" ? (
      <div className="grid gap-3 sm:grid-cols-2">
        {filteredProducts.map((product) => (
          <ProductCard key={product.id} product={product} onOpenRecord={onOpenRecord} />
        ))}
      </div>
    ) : view === "list" ? (
      <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
        {filteredProducts.map((product) => (
          <ProductListItem
            key={product.id}
            product={product}
            onSelect={() => onOpenRecord({ kind: "product", id: product.id })}
          />
        ))}
      </div>
    ) : (
      <ProductTable
        products={filteredProducts}
        onSelect={(product) => onOpenRecord({ kind: "product", id: product.id })}
      />
    )
  ) : (
    <p className="rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
      No products match this stock filter.
    </p>
  );
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchResultHeading
          label="Products"
          count={
            stockFilter === "all" && selectedLocation === "All locations"
              ? total
              : filteredProducts.length
          }
        />
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ProductStockFilter value={stockFilter} onChange={setStockFilter} />
        </div>
      </div>
      {productContent}
      {stockFilter === "all" &&
        selectedLocation === "All locations" &&
        loadMore &&
        loadMore.visible < loadMore.total && (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={loadMore.onLoadMore}
              className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
            >
              Load more
            </Button>
          </div>
        )}
    </section>
  );
}

function RichReplyTable({
  reply,
  data,
  onOpenRecord,
}: {
  reply: RichReply;
  data: OmmarceData;
  onOpenRecord: (record: RecordPreview) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(tableBatchSize);
  useEffect(
    () => setVisibleCount(tableBatchSize),
    [reply.messageId, reply.kind, reply.entity, reply.location, reply.filter],
  );
  const paginate = <T,>(items: T[]) => items.slice(0, visibleCount);
  const loadMore = (total: number): TableLoadMore | undefined =>
    visibleCount < total
      ? {
          visible: visibleCount,
          total,
          onLoadMore: () => setVisibleCount((current) => Math.min(current + tableBatchSize, total)),
        }
      : undefined;
  if (reply.kind === "product") {
    const product = data.products.find((item) => item.id === reply.entity);
    if (!product) return null;
    return (
      <RichDataTable>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Stock</TableHead>
            <TableHead align="right">Price</TableHead>
          </tr>
        </thead>
        <tbody>
          <tr>
            <TableCell>
              <RecordLink record={{ kind: "product", id: product.id }} onOpenRecord={onOpenRecord}>
                {product.name}
              </RecordLink>
            </TableCell>
            <TableCell>
              <LocationLabel>{product.location}</LocationLabel>
            </TableCell>
            <TableCell>{product.stock} units</TableCell>
            <TableCell align="right" className="font-semibold tabular-nums">
              {money(product.price * (1 - product.discount / 100))}
            </TableCell>
          </tr>
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "inventory") {
    const products =
      reply.filter === "low"
        ? data.products.filter(
            (product) => product.active !== false && product.stock <= product.threshold,
          )
        : reply.filter === "out"
          ? data.products.filter((product) => product.active !== false && product.stock === 0)
          : data.products.filter((product) => product.active !== false);
    return (
      <RichDataTable loadMore={loadMore(products.length)}>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead align="right">Stock</TableHead>
            <TableHead align="right">Status</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(products).map((product) => (
            <tr key={product.id}>
              <TableCell>
                <span className="flex items-center gap-2">
                  <span className="size-7 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <ImageThumbnail
                      src={product.imageUrls?.[0]}
                      alt={`${product.name} image`}
                      className="rounded-lg"
                    />
                  </span>
                  <RecordLink
                    record={{ kind: "product", id: product.id }}
                    onOpenRecord={onOpenRecord}
                  >
                    {product.name}
                  </RecordLink>
                </span>
              </TableCell>
              <TableCell>
                <LocationLabel>{product.location}</LocationLabel>
              </TableCell>
              <TableCell align="right" className="tabular-nums">
                {product.stock}
              </TableCell>
              <TableCell
                align="right"
                className={cn("font-medium", product.stock <= product.threshold && "text-primary")}
              >
                {productStockStatus(product)}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "movements") {
    const movements = data.movements;
    return (
      <RichDataTable loadMore={loadMore(movements.length)}>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Type</TableHead>
            <TableHead align="right">Change</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Date</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(movements).map((movement) => {
            const product = data.products.find((item) => item.name === movement.product);
            return (
              <tr key={movement.id}>
                <TableCell>
                  {product ? (
                    <RecordLink
                      record={{ kind: "product", id: product.id }}
                      onOpenRecord={onOpenRecord}
                    >
                      {movement.product}
                    </RecordLink>
                  ) : (
                    movement.product
                  )}
                </TableCell>
                <TableCell>{movement.type}</TableCell>
                <TableCell
                  align="right"
                  className={cn("font-semibold tabular-nums", movement.qty < 0 && "text-primary")}
                >
                  {movement.qty > 0 ? "+" : ""}
                  {movement.qty}
                </TableCell>
                <TableCell>
                  <LocationLabel>{movement.location}</LocationLabel>
                </TableCell>
                <TableCell className="text-muted-foreground">{movement.date}</TableCell>
              </tr>
            );
          })}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "locations") {
    const locations = reply.location
      ? [reply.location]
      : [...new Set(data.products.map((product) => product.location))];
    return (
      <RichDataTable loadMore={loadMore(locations.length)}>
        <thead>
          <tr>
            <TableHead>Branch</TableHead>
            <TableHead align="right">Stock</TableHead>
            <TableHead align="right">Sales</TableHead>
            <TableHead align="right">Stock value</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(locations).map((location) => {
            const products = data.products.filter(
              (product) => product.active !== false && product.location === location,
            );
            const sales = data.sales.filter(
              (sale) => saleIsActive(sale) && sale.location === location,
            );
            return (
              <tr key={location}>
                <TableCell>
                  <LocationLabel>{location}</LocationLabel>
                </TableCell>
                <TableCell align="right" className="tabular-nums">
                  {products.reduce((sum, product) => sum + product.stock, 0)}
                </TableCell>
                <TableCell align="right" className="font-medium tabular-nums">
                  {money(sales.reduce((sum, sale) => sum + sale.total, 0))}
                </TableCell>
                <TableCell align="right" className="tabular-nums">
                  {money(products.reduce((sum, product) => sum + productStockValue(product), 0))}
                </TableCell>
              </tr>
            );
          })}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "transfers") {
    const transfers = reply.location
      ? data.transfers.filter(
          (transfer) => transfer.from === reply.location || transfer.to === reply.location,
        )
      : data.transfers;
    return (
      <RichDataTable loadMore={loadMore(transfers.length)}>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Route</TableHead>
            <TableHead align="right">Status</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(transfers).map((transfer) => (
            <tr key={transfer.id}>
              <TableCell>
                <RecordLink
                  record={{ kind: "transfer", id: transfer.id }}
                  onOpenRecord={onOpenRecord}
                >
                  {transfer.product}
                </RecordLink>
              </TableCell>
              <TableCell>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3 text-primary" />
                  {transfer.from} → {transfer.to}
                </span>
              </TableCell>
              <TableCell align="right" className="font-medium">
                {transfer.status}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "outstanding") {
    const due = data.sales.filter((sale) => saleIsActive(sale) && sale.total > sale.paid);
    return (
      <RichDataTable loadMore={loadMore(due.length)}>
        <thead>
          <tr>
            <TableHead>Customer</TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Location</TableHead>
            <TableHead align="right">Due</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(due).map((sale) => (
            <tr key={sale.id}>
              <TableCell>{sale.customer}</TableCell>
              <TableCell>
                <RecordLink record={{ kind: "sale", id: sale.id }} onOpenRecord={onOpenRecord}>
                  {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                </RecordLink>
              </TableCell>
              <TableCell>
                <LocationLabel>{sale.location}</LocationLabel>
              </TableCell>
              <TableCell align="right" className="font-semibold tabular-nums">
                {money(sale.total - sale.paid)}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "sales") {
    const sales =
      reply.filter === "unpaid"
        ? data.sales.filter((sale) => saleIsActive(sale) && sale.total > sale.paid)
        : reply.filter === "today"
          ? data.sales.filter((sale) => saleIsActive(sale) && isToday(sale.createdAt))
          : reply.filter === "uncollected"
            ? data.sales.filter(
                (sale) => saleIsActive(sale) && sale.fulfillment !== "Collected",
              )
            : data.sales.filter(saleIsActive);
    return (
      <RichDataTable loadMore={loadMore(sales.length)}>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Location</TableHead>
            <TableHead align="right">Total</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead>Collection</TableHead>
            <TableHead>Date</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(sales).map((sale) => (
            <tr key={sale.id}>
              <TableCell>
                <RecordLink record={{ kind: "sale", id: sale.id }} onOpenRecord={onOpenRecord}>
                  {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                </RecordLink>
              </TableCell>
              <TableCell>{sale.customer}</TableCell>
              <TableCell>
                <LocationLabel>{sale.location}</LocationLabel>
              </TableCell>
              <TableCell align="right" className="font-semibold tabular-nums">
                <span className="block">{money(sale.total)}</span>
                <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
                  {sale.total > sale.paid ? `${money(sale.total - sale.paid)} due` : "Paid"}
                </span>
              </TableCell>
              <TableCell>
                {sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}
              </TableCell>
              <TableCell>{sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment}</TableCell>
              <TableCell className="text-muted-foreground">{sale.date}</TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  }
  if (reply.kind === "payments")
    return (
      <RichDataTable loadMore={loadMore(data.payments.length)}>
        <thead>
          <tr>
            <TableHead>Date</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Method</TableHead>
            <TableHead align="right">Amount</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(data.payments).map((payment) => (
            <tr key={payment.id}>
              <TableCell>
                <RecordLink
                  record={{ kind: "payment", id: payment.id }}
                  onOpenRecord={onOpenRecord}
                >
                  {payment.date}
                </RecordLink>
              </TableCell>
              <TableCell>{payment.customer}</TableCell>
              <TableCell>{payment.method}</TableCell>
              <TableCell align="right" className="font-semibold tabular-nums">
                {money(payment.amount)}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  if (reply.kind === "customers")
    return (
      <RichDataTable loadMore={loadMore(data.customers.length)}>
        <thead>
          <tr>
            <TableHead>Customer</TableHead>
            <TableHead>Location</TableHead>
            <TableHead align="right">Purchases</TableHead>
            <TableHead align="right">Outstanding</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(data.customers).map((customer) => {
            const purchases = data.sales.filter(
              (sale) => saleIsActive(sale) && sale.customer === customer.name,
            );
            const due = purchases.reduce((sum, sale) => sum + sale.total - sale.paid, 0);
            return (
              <tr key={customer.id}>
                <TableCell>
                  <RecordLink
                    record={{ kind: "customer", id: customer.id }}
                    onOpenRecord={onOpenRecord}
                  >
                    {customer.name}
                  </RecordLink>
                </TableCell>
                <TableCell>
                  <LocationLabel>{customer.location}</LocationLabel>
                </TableCell>
                <TableCell align="right">{purchases.length}</TableCell>
                <TableCell align="right" className="font-semibold tabular-nums">
                  {money(due)}
                </TableCell>
              </tr>
            );
          })}
        </tbody>
      </RichDataTable>
    );
  if (reply.kind === "customer") {
    const sales = data.sales.filter(
      (sale) => saleIsActive(sale) && sale.customer === reply.entity,
    );
    return (
      <RichDataTable loadMore={loadMore(sales.length)}>
        <thead>
          <tr>
            <TableHead>Product</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead align="right">Due</TableHead>
          </tr>
        </thead>
        <tbody>
          {paginate(sales).map((sale) => (
            <tr key={sale.id}>
              <TableCell>
                <RecordLink record={{ kind: "sale", id: sale.id }} onOpenRecord={onOpenRecord}>
                  {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                </RecordLink>
              </TableCell>
              <TableCell>{sale.date}</TableCell>
              <TableCell>{sale.paymentStatus}</TableCell>
              <TableCell align="right" className="font-semibold tabular-nums">
                {money(sale.total - sale.paid)}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </RichDataTable>
    );
  }
  return (
    <RichDataTable>
      <thead>
        <tr>
          <TableHead>Metric</TableHead>
          <TableHead align="right">Current value</TableHead>
        </tr>
      </thead>
      <tbody>
        <tr>
          <TableCell>Products</TableCell>
          <TableCell align="right" className="font-semibold">
            {data.products.length}
          </TableCell>
        </tr>
        <tr>
          <TableCell>Sales</TableCell>
          <TableCell align="right" className="font-semibold tabular-nums">
            {money(
              data.sales
                .filter(saleIsActive)
                .reduce((sum, sale) => sum + sale.total, 0),
            )}
          </TableCell>
        </tr>
        <tr>
          <TableCell>Collected</TableCell>
          <TableCell align="right" className="font-semibold tabular-nums">
            {money(data.payments.reduce((sum, payment) => sum + payment.amount, 0))}
          </TableCell>
        </tr>
        <tr>
          <TableCell>Outstanding</TableCell>
          <TableCell align="right" className="font-semibold tabular-nums">
            {money(
              data.sales
                .filter(saleIsActive)
                .reduce((sum, sale) => sum + sale.total - sale.paid, 0),
            )}
          </TableCell>
        </tr>
      </tbody>
    </RichDataTable>
  );
}

function RichDataTable({ children, loadMore }: { children: ReactNode; loadMore?: TableLoadMore }) {
  return (
    <div className="mt-3 min-w-0 overflow-x-auto">
      <table className="ommarce-data-table w-full min-w-0 table-auto text-left text-[11px]">
        {children}
      </table>
      {loadMore && loadMore.visible < loadMore.total && (
        <div className="flex justify-center pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={loadMore.onLoadMore}
            className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
          >
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
function TableHead({ children, align }: { children: ReactNode; align?: "right" }) {
  return (
    <th
      className={`border-b border-border/70 px-2 py-2 font-medium text-muted-foreground ${align === "right" ? "text-right" : "text-left"}`}
    >
      {children}
    </th>
  );
}
function TableCell({
  children,
  className = "",
  align,
}: {
  children: ReactNode;
  className?: string;
  align?: "right";
}) {
  return (
    <td
      className={`break-words border-b border-border/45 px-2 py-2.5 ${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      {children}
    </td>
  );
}
function LocationLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <MapPin className="size-3 text-primary" />
      {children}
    </span>
  );
}
function RecordLink({
  record,
  onOpenRecord,
  children,
}: {
  record: RecordPreview;
  onOpenRecord: (record: RecordPreview) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenRecord(record)}
      className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary"
    >
      {children}
    </button>
  );
}

function RecordPreviewDialog({
  record,
  loading = false,
  nestedAction,
  nestedSeed,
  onClose,
  onBack,
  onQuickAction,
}: {
  record: RecordPreview;
  loading?: boolean;
  nestedAction?: QuickAction;
  nestedSeed: QuickActionSeed;
  onClose: () => void;
  onBack?: () => void;
  onQuickAction: (action: QuickAction, seed?: QuickActionSeed) => void;
}) {
  const data = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const [visibleCount, setVisibleCount] = useState(tableBatchSize);
  const [editingProduct, setEditingProduct] = useState(false);
  const [statusDraft, setStatusDraft] = useState("");
  useEffect(() => setVisibleCount(tableBatchSize), [record.kind, record.id]);
  useEffect(() => {
    if (record.kind === "transfer") {
      const transfer = data.transfers.find((item) => item.id === record.id);
      setStatusDraft(transfer?.status ?? "");
    }
  }, [data.transfers, record.kind, record.id]);
  const previewRows = <T,>(items: T[]) => items.slice(0, visibleCount);
  const loadMore = (total: number): TableLoadMore | undefined =>
    visibleCount < total
      ? {
          visible: visibleCount,
          total,
          onLoadMore: () => setVisibleCount((current) => Math.min(current + tableBatchSize, total)),
        }
      : undefined;
  const transferStore = useOmmarce();
  const updateTransferStatus = async (
    transfer: OmmarceData["transfers"][number],
    nextStatus: string,
  ) => {
    if (await transferStore.changeTransferStatus(transfer.id, nextStatus))
      setStatusDraft(nextStatus);
  };
  if (loading)
    return (
      <Dialog
        title="Loading record"
        description="Preparing the latest workspace data."
        onClose={onClose}
        onBack={onBack}
        wide
      >
        <ChatRecordSkeleton />
      </Dialog>
    );
  if (nestedAction) {
    const title =
      nestedAction === "payment"
        ? "Record payment"
        : nestedAction === "sale"
          ? "Record sale"
          : "Manage stock";
    const description =
      nestedAction === "payment"
        ? "Save a payment without leaving the conversation."
        : nestedAction === "sale"
          ? "Create a compact sale directly from the conversation."
          : "Receive or adjust stock without leaving the conversation.";
    return (
      <Dialog
        title={title}
        description={description}
        onClose={onClose}
        onBack={onBack}
        wide={nestedAction === "sale" || nestedAction === "stock"}
      >
        <div
          key={`${nestedAction}-${record.kind}-${record.id}`}
          className="ommarce-dialog-view flex min-h-full flex-col"
        >
          <QuickActionDialog
            action={nestedAction}
            seed={nestedSeed}
            onClose={onClose}
            onBack={onBack}
            embedded
            loading={loading}
          />
        </div>
      </Dialog>
    );
  }
  if (record.kind === "product") {
    const product = data.products.find((item) => item.id === record.id);
    if (!product) return null;
    if (editingProduct)
      return (
        <ProductEditDialog
          product={product}
          onClose={onClose}
          onBack={() => setEditingProduct(false)}
        />
      );
    const productActions = (
      <div className="flex min-w-max items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onQuickAction("stock", { productId: product.id })}
          disabled={product.active === false}
          className="h-9 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <SlidersHorizontal className="size-4" />
          Stock
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onQuickAction("sale", { productId: product.id })}
          disabled={product.active === false}
          className="h-9 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <Plus className="size-4" />
          Record sale
        </Button>
        <Button
          type="button"
          variant={product.active === false ? "default" : "ghost"}
          size="sm"
          onClick={() => {
            const nextActive = product.active === false;
            data.setProducts((rows) =>
              rows.map((row) => (row.id === product.id ? { ...row, active: nextActive } : row)),
            );
            data.notify(
              nextActive
                ? "Product is available again"
                : "Product disabled. Existing references will show Not available.",
            );
          }}
          className="h-9 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted"
        >
          {product.active === false ? "Restore" : "Disable"}
        </Button>
      </div>
    );
    return (
      <Dialog
        title={product.name}
        description={`${product.code} · ${product.location}`}
        onClose={onClose}
        compact
        scrollHeader
        headerActions={productActions}
        mobileNavigationLeft={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Edit product"
            title="Edit product"
            onClick={() => setEditingProduct(true)}
            className="size-12 rounded-full bg-card"
          >
            <Pencil className="size-5" />
          </Button>
        }
      >
        {product.imageUrls?.length ? (
          <div className="ommarce-product-gallery -mx-6 mb-5 flex snap-x snap-mandatory overflow-x-auto md:mx-0 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:snap-none">
            {product.imageUrls.map((src, index) => (
              <div key={src} className="min-w-full snap-center px-6 md:min-w-0 md:px-0">
                <img
                  src={src}
                  alt={`${product.name} preview ${index + 1}`}
                  className="aspect-[4/3] w-full rounded-xl border border-border object-cover"
                />
              </div>
            ))}
          </div>
        ) : null}
        <DetailTable
          rows={[
            ["Branch", product.location],
            ["Availability", product.active === false ? "Not available" : "Available"],
            ["Stock status", productStockStatus(product)],
            ["Available stock", `${product.stock} units`],
            ["Low stock alert level", `${product.threshold} units`],
            ["Purchase price", money(product.buy)],
            ["Selling price", money(product.price * (1 - product.discount / 100))],
            ["Discount", product.discount ? `${product.discount}%` : "None"],
          ]}
        />
      </Dialog>
    );
  }
  if (record.kind === "customer") {
    const customer = data.customers.find((item) => item.id === record.id);
    if (!customer) return null;
    const sales = data.sales.filter(
      (sale) =>
        saleIsActive(sale) &&
        sale.customer === customer.name &&
        (selectedLocation === "All locations" || sale.location === selectedLocation),
    );
    const payments = data.payments.filter(
      (payment) =>
        payment.customer === customer.name &&
        (selectedLocation === "All locations" || sales.some((sale) => sale.id === payment.saleId)),
    );
    const dueSale = sales.find((sale) => sale.total > sale.paid);
    return (
      <Dialog
        title={customer.name}
        description={`${customer.phone} · ${customer.email}`}
        onClose={onClose}
        compact
        headerActions={
          dueSale && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onQuickAction("payment", { saleId: dueSale.id })}
              className="h-9 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Plus className="size-4" />
              Record payment
            </Button>
          )
        }
      >
        <DetailTable
          rows={[
            ["Location", customer.location],
            ["Recorded purchases", String(sales.length)],
            ["Total spent", money(sales.reduce((sum, sale) => sum + sale.total, 0))],
            ["Payments received", money(sales.reduce((sum, sale) => sum + sale.paid, 0))],
            ["Outstanding", money(sales.reduce((sum, sale) => sum + sale.total - sale.paid, 0))],
          ]}
        />
        {!sales.length && (
          <p className="mt-4 rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
            {selectedLocation === "All locations"
              ? "No sales have been recorded for this customer yet."
              : `No sales have been recorded for this customer at ${selectedLocation}.`}
          </p>
        )}
        {sales.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-semibold">Recent purchases</p>
            <RichDataTable loadMore={loadMore(sales.length)}>
              <thead>
                <tr>
                  <TableHead>Product</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead align="right">Total</TableHead>
                </tr>
              </thead>
              <tbody>
                {previewRows(sales).map((sale) => (
                  <tr key={sale.id}>
                    <TableCell>
                      {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                    </TableCell>
                    <TableCell>
                      <LocationLabel>{sale.location}</LocationLabel>
                    </TableCell>
                    <TableCell>{sale.date}</TableCell>
                    <TableCell>{sale.paymentStatus}</TableCell>
                    <TableCell align="right" className="font-semibold tabular-nums">
                      {money(sale.total)}
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </RichDataTable>
          </div>
        )}
        {payments.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-semibold">Payment history</p>
            <RichDataTable loadMore={loadMore(payments.length)}>
              <thead>
                <tr>
                  <TableHead>Customer</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead align="right">Amount</TableHead>
                </tr>
              </thead>
              <tbody>
                {previewRows(payments).map((payment) => (
                  <tr key={payment.id}>
                    <TableCell>{payment.customer}</TableCell>
                    <TableCell>{payment.method}</TableCell>
                    <TableCell>{payment.date}</TableCell>
                    <TableCell align="right" className="font-semibold tabular-nums">
                      {money(payment.amount)}
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </RichDataTable>
          </div>
        )}
      </Dialog>
    );
  }
  if (record.kind === "sale") {
    const sale = data.sales.find((item) => item.id === record.id);
    if (!sale) return null;
    const payments = data.payments.filter((payment) => payment.saleId === sale.id);
    const displayedPaymentStatus =
      sale.status === "Cancelled" ? "Cancelled" : paymentStatus(sale.total, sale.paid);
    const displayedCollection =
      sale.status === "Cancelled" ? "Cancelled" : collectionStatus(sale.total, sale.paid);
    const collectionOptions = [
      { value: "Not Collected", label: "Not Collected" },
      { value: "Partially Collected", label: "Partially Collected" },
      { value: "Collected", label: "Collected" },
    ];
    const updateCollection = (next: string) => {
      if (sale.status === "Cancelled") return;
      if (next === "Collected" && sale.paid < sale.total) {
        onQuickAction("payment", { saleId: sale.id });
        return;
      }
      if (next === "Partially Collected" && (sale.paid <= 0 || sale.paid >= sale.total)) {
        data.notify("Record a partial payment amount first");
        return;
      }
      if (next === "Not Collected" && sale.paid > 0) {
        data.notify("This sale already has a payment and cannot be marked Not Collected");
        return;
      }
      data.setSales((rows) =>
        rows.map((row) =>
          row.id === sale.id
            ? { ...row, fulfillment: next, paymentStatus: paymentStatus(row.total, row.paid) }
            : row,
        ),
      );
      data.notify("Sale collection status updated");
    };
    const cancelCurrentSale = async () => {
      if (!window.confirm("Cancel this sale and reverse its stock and payments?")) return;
      if (await data.cancelSale(sale.id)) onClose();
    };
    const saleHeaderActions = sale.status !== "Cancelled" && (
      <div className="flex shrink-0 items-center gap-2">
        {sale.total > sale.paid && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onQuickAction("payment", { saleId: sale.id })}
            className="h-10 shrink-0 rounded-full px-3 text-sm font-medium"
          >
            <Plus className="size-4" />
            Payment
          </Button>
        )}
        <label className="flex h-10 shrink-0 items-center rounded-full border border-border bg-background px-3 text-sm font-medium">
          <Select
            className="h-8 w-auto min-w-[132px] border-0 bg-transparent px-0 text-sm font-medium shadow-none focus:border-0"
            value={displayedCollection}
            onChange={updateCollection}
            options={collectionOptions}
          />
        </label>
        <Button
          type="button"
          variant="destructive"
          onClick={cancelCurrentSale}
          loadingText="Cancelling…"
          className="h-10 shrink-0 rounded-full px-4 text-sm font-medium"
        >
          Cancel
        </Button>
      </div>
    );
    return (
      <Dialog
        title="Sale details"
        description={`${sale.customer} · ${sale.date}`}
        onClose={onClose}
        compact
        headerActions={saleHeaderActions}
      >
        <DetailTable
          rows={[
            ["Location", sale.location],
            ["Total", money(sale.total)],
            ["Amount paid", money(sale.paid)],
            ["Balance", money(saleBalance(sale))],
            ["Payment status", displayedPaymentStatus],
            ["Collection", displayedCollection],
          ]}
        />
        <div className="mt-6">
          <p className="mb-2 text-sm font-semibold">Items</p>
          <RichDataTable loadMore={loadMore(sale.items.length)}>
            <thead>
              <tr>
                <TableHead>Product</TableHead>
                <TableHead align="right">Quantity</TableHead>
                <TableHead align="right">Total</TableHead>
              </tr>
            </thead>
            <tbody>
              {previewRows(sale.items).map((item) => (
                <tr key={item.productId}>
                  <TableCell>
                    <span className="mr-2 inline-block size-6 overflow-hidden rounded-md bg-muted align-middle">
                      <ImageThumbnail
                        src={
                          data.products.find((product) => product.id === item.productId)
                            ?.imageUrls?.[0]
                        }
                        alt={`${item.name} image`}
                        className="rounded-md"
                      />
                    </span>
                    {item.name}
                    {data.products.find((product) => product.id === item.productId)?.active ===
                      false && (
                      <span className="ml-1 text-[10px] font-semibold text-primary">
                        · Not available
                      </span>
                    )}
                  </TableCell>
                  <TableCell align="right">{item.qty}</TableCell>
                  <TableCell align="right" className="font-semibold tabular-nums">
                    {money(item.qty * item.price)}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </RichDataTable>
        </div>
        {payments.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-semibold">Payments</p>
            <RichDataTable loadMore={loadMore(payments.length)}>
              <thead>
                <tr>
                  <TableHead>Method</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead align="right">Amount</TableHead>
                </tr>
              </thead>
              <tbody>
                {previewRows(payments).map((payment) => (
                  <tr key={payment.id}>
                    <TableCell>{payment.method}</TableCell>
                    <TableCell>{payment.date}</TableCell>
                    <TableCell align="right" className="font-semibold tabular-nums">
                      {money(payment.amount)}
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </RichDataTable>
          </div>
        )}
      </Dialog>
    );
  }
  if (record.kind === "payment") {
    const payment = data.payments.find((item) => item.id === record.id);
    if (!payment) return null;
    const paymentSale = payment.saleId
      ? data.sales.find((sale) => sale.id === payment.saleId)
      : undefined;
    return (
      <Dialog
        title="Payment details"
        description={`${payment.customer} · ${payment.date}`}
        onClose={onClose}
        compact
        headerActions={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onQuickAction("payment", { saleId: payment.saleId })}
            className="h-9 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Plus className="size-4" />
            Record another
          </Button>
        }
      >
        <DetailTable
          rows={[
            ["Customer", payment.customer],
            [
              "Product",
              paymentSale?.items.map((item) => `${item.name} × ${item.qty}`).join(", ") ??
                "Account payment",
            ],
            ["Method", payment.method],
            ["Amount", money(payment.amount)],
            ["Date", payment.date],
          ]}
        />
      </Dialog>
    );
  }
  const transfer = data.transfers.find((item) => item.id === record.id);
  if (!transfer) return null;
  const transferStatuses =
    transfer.status === "Pending"
      ? ["Pending", "In Transit", "Cancelled"]
      : transfer.status === "In Transit"
        ? ["In Transit", "Received", "Cancelled"]
        : [transfer.status];
  const transferFinanceRows: Array<[string, string]> =
    transfer.transferValue === undefined &&
    transfer.estimatedValue === undefined &&
    transfer.paid === undefined
      ? []
      : [
          ["Transfer value", money(transfer.transferValue ?? 0)],
          ["Estimated sale value", money(transfer.estimatedValue ?? 0)],
          ["Amount paid", money(transfer.paid ?? 0)],
          ["Balance", money(Math.max(0, (transfer.estimatedValue ?? 0) - (transfer.paid ?? 0)))],
          ["Payment method", transfer.paymentMethod ?? "Not paid"],
          ["Payment status", paymentStatus(transfer.estimatedValue ?? 0, transfer.paid ?? 0)],
          ["Expected clearance", transferDateLabel(transfer.expectedClearanceDate)],
          [
            "Clearance status",
            (transfer.estimatedValue ?? 0) - (transfer.paid ?? 0) <= 0
              ? "Cleared"
              : transfer.expectedClearanceDate
                ? `Expected ${transferDateLabel(transfer.expectedClearanceDate)}`
                : "Not cleared",
          ],
        ];
  return (
    <Dialog
      title="Transfer details"
      description="Stock transfer"
      onClose={onClose}
      compact
      footer={
        <Button
          type="button"
          disabled={!statusDraft || statusDraft === transfer.status}
          loadingText="Saving…"
          onClick={() => updateTransferStatus(transfer, statusDraft)}
          className="rounded-full px-5"
        >
          Save status
        </Button>
      }
    >
      <DetailTable
        rows={[
          ["Product", transfer.product],
          ["Quantity", String(transfer.qty)],
          ["From", transfer.from],
          ["To", transfer.to],
          ["Status", transfer.status],
          ["Date", transfer.date],
          ...transferFinanceRows,
        ]}
      />
      <div className="mt-6 space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Update status</span>
          <Select
            className="w-full"
            value={statusDraft || transfer.status}
            onChange={setStatusDraft}
            options={transferStatuses}
          />
        </label>
        <div className="flex flex-wrap justify-center gap-2">
          {transfer.status === "Pending" && (
            <Button
              type="button"
              variant="outline"
              loadingText="Updating…"
              onClick={() => updateTransferStatus(transfer, "In Transit")}
            >
              Mark in transit
            </Button>
          )}
          {transfer.status === "In Transit" && (
            <Button
              type="button"
              variant="outline"
              loadingText="Updating…"
              onClick={() => updateTransferStatus(transfer, "Received")}
            >
              Mark received
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function ProductEditDialog({
  product,
  onClose,
  onBack,
}: {
  product: Product;
  onClose: () => void;
  onBack: () => void;
}) {
  const { products, branches, setProducts, notify } = useOmmarce();
  const [form, setForm] = useState({
    name: product.name,
    code: product.code,
    category: product.category,
    stock: String(product.stock),
    buy: String(product.buy),
    price: String(product.price),
    discount: String(product.discount),
    location: product.location,
    threshold: String(product.threshold),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const branchOptions = [
    ...new Set([
      ...branches.filter((branch) => branch.active).map((branch) => branch.name),
      product.location,
    ]),
  ];
  const update = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const code = form.code.trim();
    if (!name || !code) {
      notify("Name and product code are required");
      return;
    }
    if (
      products.some(
        (row) =>
          row.id !== product.id &&
          row.location === form.location &&
          row.code.toLowerCase() === code.toLowerCase(),
      )
    ) {
      notify("Product code must be unique at this branch");
      return;
    }
    const updated: Product = {
      ...product,
      name,
      code,
      category: form.category,
      stock: Math.max(0, Number(form.stock) || 0),
      buy: Math.max(0, Number(form.buy) || 0),
      price: Math.max(0, Number(form.price) || 0),
      discount: Math.min(100, Math.max(0, Number(form.discount) || 0)),
      location: form.location,
      threshold: Math.max(0, Number(form.threshold) || 0),
    };
    setSaving(true);
    setProducts((rows) => rows.map((row) => (row.id === product.id ? updated : row)));
    setSaved(true);
    notify("Product updated");
  };
  const formId = `product-edit-${product.id}`;
  const content = saved ? (
    <InlineSaveSuccess
      title="Product updated"
      detail={`${form.name} was updated successfully.`}
      onDone={onBack}
    />
  ) : (
    <form id={formId} onSubmit={save} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" required value={form.name} onChange={update("name")} />
        <Field label="Unique code" required value={form.code} onChange={update("code")} />
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Category</span>
          <Select
            className="w-full"
            value={form.category}
            onChange={update("category")}
            options={productCategories}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Branch</span>
          <Select
            className="w-full"
            value={form.location}
            onChange={update("location")}
            options={branchOptions}
          />
        </label>
        <Field
          label="Quantity in stock"
          type="number"
          min={0}
          value={form.stock}
          onChange={update("stock")}
        />
        <Field
          label="Low stock alert level"
          type="number"
          min={0}
          value={form.threshold}
          onChange={update("threshold")}
        />
        <Field
          label="Purchase price (UGX)"
          type="number"
          min={0}
          value={form.buy}
          onChange={update("buy")}
        />
        <Field
          label="Selling price (UGX)"
          type="number"
          min={0}
          value={form.price}
          onChange={update("price")}
        />
      </div>
    </form>
  );
  return (
    <Dialog
      title={product.name}
      description={`${product.code} · ${product.location}`}
      onClose={onClose}
      onBack={onBack}
      wide
      footer={
        !saved && (
          <Button
            type="submit"
            form={formId}
            loading={saving}
            loadingText="Saving…"
            className="rounded-full px-6"
          >
            <Check className="size-4" />
            Save product
          </Button>
        )
      }
    >
      {content}
    </Dialog>
  );
}

function DetailTable({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="overflow-x-auto">
      <table className="ommarce-data-table w-full text-left text-sm">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th className="w-2/5 border-b border-border/45 px-1 py-3 text-left text-xs font-medium text-muted-foreground">
                {label}
              </th>
              <td className="border-b border-border/45 px-1 py-3 text-right font-medium tabular-nums">
                {value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransferFactTable({ rows }: { rows: Array<[string, string, string, string]> }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border/60 bg-muted/10">
      <table className="ommarce-data-table w-full min-w-0 table-fixed text-sm">
        <tbody>
          {rows.map(([leftLabel, leftValue, rightLabel, rightValue]) => (
            <tr key={leftLabel} className="border-b border-border/45 last:border-0">
              <th className="w-1/5 px-3 py-3 text-left text-[10px] font-medium text-muted-foreground">
                {leftLabel}
              </th>
              <td className="w-1/4 px-3 py-3 text-right text-sm font-semibold tabular-nums">
                {leftValue}
              </td>
              <th className="w-1/5 border-l border-border/45 px-3 py-3 text-left text-[10px] font-medium text-muted-foreground">
                {rightLabel}
              </th>
              <td className="w-1/4 px-3 py-3 text-right text-sm font-semibold tabular-nums">
                {rightValue}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QuickActionDialog({
  action,
  seed,
  onClose,
  onBack,
  embedded = false,
  loading = false,
}: {
  action: QuickAction;
  seed: QuickActionSeed;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
  loading?: boolean;
}) {
  if (loading) {
    const title =
      action === "payment"
        ? "Record payment"
        : action === "sale"
          ? "Record sale"
          : action === "transfer"
            ? "Transfer stock"
            : "Manage stock";
    const description =
      action === "payment"
        ? "Preparing payment records…"
        : action === "sale"
          ? "Preparing sale records…"
          : "Preparing inventory records…";
    const content = (
      <div className="space-y-4" aria-label="Loading action data">
        {Array.from({ length: action === "sale" ? 5 : 3 }, (_, index) => (
          <div key={index} className="space-y-2">
            <ChatSkeleton className="h-3 w-28" />
            <ChatSkeleton className="h-10 w-full rounded-xl" />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <ChatSkeleton className="h-10 w-20 rounded-full" />
          <ChatSkeleton className="h-10 w-28 rounded-full" />
        </div>
      </div>
    );
    return embedded ? (
      content
    ) : (
      <Dialog title={title} description={description} onClose={onClose} onBack={onBack}>
        {content}
      </Dialog>
    );
  }
  return action === "payment" ? (
    <QuickPaymentDialog
      initialSaleId={seed.saleId}
      onClose={onClose}
      onBack={onBack}
      embedded={embedded}
    />
  ) : action === "sale" ? (
    <QuickSaleDialog
      initialProductId={seed.productId}
      onClose={onClose}
      onBack={onBack}
      embedded={embedded}
    />
  ) : action === "transfer" ? (
    <QuickTransferDialog
      initialProductId={seed.productId}
      onClose={onClose}
      onBack={onBack}
      embedded={embedded}
    />
  ) : (
    <QuickStockDialog
      initialProductId={seed.productId}
      onClose={onClose}
      onBack={onBack}
      embedded={embedded}
    />
  );
}

function QuickPaymentDialog({
  initialSaleId,
  onClose,
  onBack,
  embedded = false,
}: {
  initialSaleId?: string;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const { sales, transfers, payments, customers, recordPayment, recordTransferPayment, notify } =
    useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const dueSales = sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      sale.total > sale.paid &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const dueTransfers = transfers.filter(
    (transfer) =>
      transferBalance(transfer) > 0 &&
      (selectedLocation === "All locations" ||
        transfer.from === selectedLocation ||
        transfer.to === selectedLocation),
  );
  const scopedCustomers = customers.filter(
    (customer) =>
      selectedLocation === "All locations" ||
      dueSales.some((sale) => sale.customer === customer.name) ||
      sales.some((sale) => sale.location === selectedLocation && sale.customer === customer.name),
  );
  const accountNames = [
    ...new Set([
      ...scopedCustomers.map((customer) => customer.name),
      ...dueSales.map((sale) => sale.customer),
      ...payments
        .filter((payment) => !payment.voidedAt)
        .filter(
          (payment) =>
            selectedLocation === "All locations" ||
            dueSales.some((sale) => sale.id === payment.saleId),
        )
        .map((payment) => payment.customer),
    ]),
  ]
    .filter(Boolean)
    .sort();
  const preferredSale = dueSales.find((item) => item.id === initialSaleId) ?? dueSales[0];
  const [target, setTarget] = useState(
    preferredSale
      ? "sale:" + preferredSale.id
      : accountNames[0]
        ? "account:" + accountNames[0]
        : dueTransfers[0]
          ? "transfer:" + dueTransfers[0].id
          : "",
  );
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Mobile Money");
  const [saving, setSaving] = useState(false);
  const [targetKind, ...targetParts] = target.split(":");
  const targetId = targetParts.join(":");
  const sale = targetKind === "sale" ? dueSales.find((item) => item.id === targetId) : undefined;
  const transfer =
    targetKind === "transfer" ? dueTransfers.find((item) => item.id === targetId) : undefined;
  const accountCustomer = targetKind === "account" ? targetId : sale?.customer;
  const accountSales = sales.filter(
    (item) =>
      saleIsActive(item) &&
      (selectedLocation === "All locations" || item.location === selectedLocation),
  );
  const accountPayments = payments.filter(
    (item) =>
      selectedLocation === "All locations" ||
      accountSales.some((saleItem) => saleItem.id === item.saleId),
  );
  const accountBalance = accountCustomer
    ? customerAccountBalance(accountSales, accountPayments, accountCustomer)
    : 0;
  const targets = [
    ...accountNames.map((name) => ({ value: "account:" + name, label: name })),
    ...dueSales.map((item) => ({
      value: "sale:" + item.id,
      label: `Sale · ${item.customer} · ${item.location} · ${money(saleBalance(item))} due`,
    })),
    ...dueTransfers.map((item) => ({
      value: "transfer:" + item.id,
      label: transferPaymentLabel(item),
    })),
  ];
  const dismiss = onBack ?? onClose;
  const save = async () => {
    if (saving) return;
    const value = Number(amount);
    const due = sale ? saleBalance(sale) : transfer ? transferBalance(transfer) : 0;
    if ((!accountCustomer && !transfer) || value <= 0 || (!accountCustomer && value > due)) {
      notify(
        accountCustomer
          ? "Enter a positive payment amount"
          : "Enter an amount within the remaining balance",
      );
      return;
    }
    setSaving(true);
    try {
      const saved = accountCustomer
        ? await recordPayment(accountCustomer, value, method, sale?.id)
        : await recordTransferPayment(transfer!.id, value, method);
      if (saved) dismiss();
    } finally {
      setSaving(false);
    }
  };
  const content = (
    <div className="space-y-4">
      {targets.length ? (
        <>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Payment for</span>
            <Select
              className="w-full"
              label="Payment for"
              value={target}
              onChange={(value) => {
                setTarget(value);
                setAmount("");
              }}
              options={targets}
            />
          </label>
          {accountCustomer && (
            <DetailTable
              rows={[
                ["Customer", accountCustomer],
                ["Account balance", money(accountBalance)],
                ["Meaning", accountBalance >= 0 ? "Amount due" : "Customer credit"],
              ]}
            />
          )}
          {sale && (
            <DetailTable
              rows={[
                ["Customer", sale.customer],
                ["Branch", sale.location],
                ["Amount due", money(saleBalance(sale))],
                ["Collection", sale.fulfillment],
              ]}
            />
          )}
          {transfer && (
            <DetailTable
              rows={[
                ["Transfer", transferRouteLabel(transfer)],
                ["Amount due", money(transferBalance(transfer))],
                [
                  "Payment status",
                  paymentStatus(
                    transferBalance(transfer) + (transfer.paid ?? 0),
                    transfer.paid ?? 0,
                  ),
                ],
              ]}
            />
          )}
          <Field label="Amount (UGX)" type="number" min={0} value={amount} onChange={setAmount} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
            <Select
              className="w-full"
              value={method}
              onChange={setMethod}
              options={["Mobile Money", "Cash", "Bank Transfer"]}
            />
          </label>
        </>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          {accountNames.length
            ? "Choose a customer account to record a payment or credit."
            : "No customer accounts are available in this workspace."}
        </p>
      )}
    </div>
  );
  const footer = targets.length ? (
    <Button
      type="button"
      onClick={save}
      loading={saving}
      loadingText="Saving…"
      className="rounded-full px-6"
    >
      Save payment
    </Button>
  ) : undefined;
  if (embedded)
    return (
      <div className="flex min-h-full flex-1 flex-col">
        {content}
        {footer && <div className="mt-auto flex justify-center pt-5">{footer}</div>}
      </div>
    );
  return (
    <Dialog
      title="Record payment"
      description="Save a payment without leaving the conversation."
      onClose={onClose}
      onBack={onBack}
      footer={footer}
    >
      {content}
    </Dialog>
  );
}

function QuickSaleDialog({
  initialProductId,
  onClose,
  onBack,
  embedded = false,
}: {
  initialProductId?: string;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const { customers, products, branches, createSale, notify } = useOmmarce();
  const { user } = useAuth();
  const { selectedLocation } = useWorkspacePreferences();
  const initialProduct = products.find((item) => item.id === initialProductId);
  const branchOptions = branches
    .filter(
      (item) =>
        item.active && (selectedLocation === "All locations" || item.name === selectedLocation),
    )
    .map((item) => item.name);
  const [branch, setBranch] = useState(
    initialProduct?.location ??
      (selectedLocation === "All locations" ? (branchOptions[0] ?? "") : selectedLocation),
  );
  const availableProducts = products.filter(
    (product) => product.active !== false && product.location === branch && product.stock > 0,
  );
  const [customer, setCustomer] = useState(
    () => customers.find((item) => item.location === branch)?.name ?? "",
  );
  const [customerCreateOpen, setCustomerCreateOpen] = useState(false);
  const preferredProduct =
    availableProducts.find((item) => item.id === initialProductId) ?? availableProducts[0];
  const [productId, setProductId] = useState(preferredProduct?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("Mobile Money");
  const [fulfillment, setFulfillment] = useState("Not Collected");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!branchOptions.includes(branch)) setBranch(branchOptions[0] ?? "");
  }, [branch, branchOptions]);
  useEffect(() => {
    if (!availableProducts.some((item) => item.id === productId))
      setProductId(availableProducts[0]?.id ?? "");
  }, [availableProducts, productId]);
  const saleCustomers = customers.filter((item) => item.location === branch);
  useEffect(() => {
    if (!saleCustomers.some((item) => item.name === customer))
      setCustomer(saleCustomers[0]?.name ?? "");
  }, [customer, saleCustomers]);
  const product = availableProducts.find((item) => item.id === productId);
  const subtotal = product ? product.price * (1 - product.discount / 100) * Number(quantity) : 0;
  const discountAmount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const discountPercent = subtotal > 0 ? (discountAmount / subtotal) * 100 : 0;
  const discountFactor = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;
  const total = subtotal - discountAmount;
  const dismiss = onBack ?? onClose;
  const save = async () => {
    if (saving) return;
    const count = Number(quantity);
    const initialPayment = Number(paid);
    if (discountAmount >= subtotal && subtotal > 0) {
      notify("Discount must be less than the subtotal");
      return;
    }
    if (!product || !customer || !Number.isInteger(count) || count < 1 || count > product.stock) {
      notify("Choose an in-stock product and valid quantity");
      return;
    }
    if (initialPayment < 0 || initialPayment > total) {
      notify("Initial payment must be between zero and the total");
      return;
    }
    setSaving(true);
    const saleId = await createSale({
      customer,
      items: [
        {
          productId: product.id,
          qty: count,
          price: product.price * (1 - product.discount / 100) * discountFactor,
        },
      ],
      amountPaid: initialPayment,
      method,
      location: product.location,
      staff: userDisplayName(user),
    });
    if (!saleId) {
      setSaving(false);
      return;
    }
    dismiss();
  };
  const content = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {selectedLocation === "All locations" && !initialProductId && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Branch</span>
            <Select
              className="w-full"
              value={branch}
              onChange={setBranch}
              options={branchOptions}
            />
          </label>
        )}
        <CustomerPicker
          customers={saleCustomers}
          value={customer}
          onSelect={setCustomer}
          onCreate={() => setCustomerCreateOpen(true)}
          onClear={() => setCustomer("")}
        />
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold">Product</span>
          <select
            aria-label="Product"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">Choose a product</option>
            {availableProducts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.stock} available
              </option>
            ))}
          </select>
        </label>
        <QuantityStepper
          label="Quantity"
          min={0}
          max={product?.stock}
          value={Math.max(0, Number(quantity) || 0)}
          onChange={setQuantity}
        />
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <Field
            label="Discount"
            type="number"
            min={0}
            max={subtotal}
            value={discount}
            onChange={setDiscount}
          />
          <Field
            label="Initial payment (UGX)"
            type="number"
            min={0}
            value={paid}
            onChange={setPaid}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Collection</span>
            <Select
              className="w-full rounded-xl"
              value={collectionStatus(total, Number(paid))}
              onChange={(next) => {
                if (next === "Collected") setPaid(String(total));
                else if (next === "Not Collected") setPaid("0");
                else if (Number(paid) <= 0 || Number(paid) >= total)
                  notify("Enter a partial payment amount first");
                else setFulfillment(next);
              }}
              options={["Collected", "Partially Collected", "Not Collected"]}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
            <Select
              className="w-full rounded-xl"
              value={method}
              onChange={setMethod}
              options={["Mobile Money", "Cash", "Bank Transfer"]}
            />
          </label>
        </div>
      </div>
      {product && (
        <div className="mt-5">
          <DetailTable
            rows={[
              ["Product", product.name],
              ["Location", product.location],
              ["Available now", `${product.stock} units`],
              ["Subtotal", money(subtotal)],
              ["Discount", `${money(discountAmount)} (${discountPercent.toFixed(1)}%)`],
              ["Sale total", money(total)],
            ]}
          />
        </div>
      )}
      {customerCreateOpen && (
        <Dialog
          title="New customer"
          description={`Add a customer for ${branch}.`}
          onClose={() => setCustomerCreateOpen(false)}
          wide
          autoHeight
        >
          <InlineCustomerForm
            forcedBranch={branch}
            completeImmediately
            onCancel={() => setCustomerCreateOpen(false)}
            onComplete={(createdCustomer) => {
              setCustomer(createdCustomer.name);
              setCustomerCreateOpen(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
  const footer = (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Cancel sale"
        title="Cancel sale"
        onClick={dismiss}
        className="size-[50px] rounded-full"
      >
        <X className="size-5" />
      </Button>
      <Button
        type="button"
        onClick={save}
        loading={saving}
        loadingText="Recording…"
        className="h-[50px] rounded-full px-6"
      >
        <Check className="size-4" />
        Record sale
      </Button>
    </div>
  );
  if (embedded)
    return (
      <div className="flex min-h-full flex-1 flex-col">
        {content}
        <div className="mt-auto flex justify-center pt-5">{footer}</div>
      </div>
    );
  return (
    <Dialog
      title="Record sale"
      description="Create a compact sale directly from the conversation."
      onClose={onClose}
      onBack={onBack}
      wide
      footer={footer}
    >
      {content}
    </Dialog>
  );
}

function StockProductPicker({
  products,
  selectedId,
  onSelect,
}: {
  products: Product[];
  selectedId: string;
  onSelect: (productId: string) => void;
}) {
  const { selectedLocation } = useWorkspacePreferences();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [visibleCount, setVisibleCount] = useState(6);
  const selectedProduct = products.find((product) => product.id === selectedId);
  const filteredProducts = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter(
        (product) =>
          (selectedLocation === "All locations" || product.location === selectedLocation) &&
          matchesStockFilter(product, stockFilter),
      )
      .filter((product) => {
        const searchable = [product.name, product.code, product.category, product.location]
          .join(" ")
          .toLocaleLowerCase();
        return terms.every((term) => searchable.includes(term));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, query, selectedLocation, stockFilter]);
  useEffect(() => setVisibleCount(6), [query, selectedLocation, stockFilter]);
  const choose = (productId: string) => {
    onSelect(productId);
    setOpen(false);
  };
  return (
    <>
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold">Product</span>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className="flex h-11 w-full items-center justify-between rounded-md border-input bg-background px-3 text-left font-normal hover:bg-muted/20"
        >
          <span className="min-w-0 truncate">
            {selectedProduct
              ? `${selectedProduct.name} · ${selectedProduct.stock.toLocaleString()} available`
              : "Choose a product"}
          </span>
          <Search className="size-4 shrink-0 text-muted-foreground" />
        </Button>
        {selectedProduct && (
          <p className="text-[11px] text-muted-foreground">
            {selectedProduct.code} · {selectedProduct.location}
          </p>
        )}
      </div>
      {open && (
        <Dialog title="Choose a product" onClose={() => setOpen(false)} wide hideHeader>
          <div className="-m-6 min-h-full space-y-4 bg-background p-6">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex h-11 min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-input bg-transparent px-3 focus-within:border-primary">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input
                  aria-label="Search stock product by name or code"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by product name or code…"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {query && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Clear product search"
                    onClick={() => setQuery("")}
                    className="size-7 rounded-full p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </Button>
                )}
              </label>
              <ProductStockFilter value={stockFilter} onChange={setStockFilter} large />
            </div>
            {filteredProducts.length ? (
              <div className="grid max-h-[470px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredProducts.slice(0, visibleCount).map((product) => {
                  const status = productStockStatus(product);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => choose(product.id)}
                      className={cn(
                        "group flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20",
                        product.id === selectedId && "border-primary/70 bg-primary/5",
                      )}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground group-hover:text-primary">
                        <Boxes className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{product.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {productMetaLabel(product)}
                        </span>
                        <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                          {product.location}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-right text-[10px] font-semibold",
                          product.stock === 0 || product.stock <= product.threshold
                            ? "text-primary"
                            : "text-muted-foreground",
                        )}
                      >
                        {status}
                        <span className="mt-1 block text-[11px] font-medium tabular-nums text-foreground">
                          {product.stock.toLocaleString()} units
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center">
                <Search className="mx-auto size-5 text-muted-foreground/70" />
                <p className="mt-2 text-sm font-semibold">No products found</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try the product name, code, category, or location.
                </p>
              </div>
            )}
            {visibleCount < filteredProducts.length && (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setVisibleCount((current) => Math.min(current + 6, filteredProducts.length))
                  }
                  className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
                >
                  Load more products
                </Button>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}

function QuickStockDialog({
  initialProductId,
  initialAction,
  onClose,
  onBack,
  embedded = false,
}: {
  initialProductId?: string;
  initialAction?: StockAction;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const { products, adjustStock, notify } = useOmmarce();
  const activeProducts = products.filter((item) => item.active !== false);
  const preferredProduct =
    activeProducts.find((item) => item.id === initialProductId) ?? activeProducts[0];
  const [productId, setProductId] = useState(preferredProduct?.id ?? "");
  const action = initialAction ?? "receive";
  const [direction, setDirection] = useState<StockDirection>("add");
  const [quantity, setQuantity] = useState("1");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ title: string; detail: string } | null>(null);
  const product = activeProducts.find((item) => item.id === productId);
  const dismiss = onBack ?? onClose;
  const save = async () => {
    if (saving) return;
    const amount = Number(quantity);
    if (!product || !Number.isInteger(amount) || amount <= 0) {
      notify("Enter a valid whole stock quantity");
      return;
    }
    const delta = action === "receive" || direction === "add" ? amount : -amount;
    if (product.stock + delta < 0) {
      notify("Stock cannot go below zero");
      return;
    }
    setSaving(true);
    if (!(await adjustStock(product.id, delta, action === "receive" ? "Received" : "Adjustment"))) {
      setSaving(false);
      return;
    }
    setSaved({
      title:
        action === "receive"
          ? "Stock received"
          : direction === "add"
            ? "Stock increased"
            : "Stock reduced",
      detail: `${product.name} now has ${product.stock + delta} units.`,
    });
  };
  const markOutOfStock = async () => {
    if (saving) return;
    if (!product) {
      notify("Choose a product first");
      return;
    }
    if (product.stock === 0) {
      notify("This product is already out of stock");
      return;
    }
    const timestamp = Date.now();
    const removed = product.stock;
    setSaving(true);
    if (!(await adjustStock(product.id, -removed, "Out of stock"))) {
      setSaving(false);
      return;
    }
    setSaved({
      title: "Product marked out of stock",
      detail: `${product.name} is now marked out of stock.`,
    });
  };
  const previewDelta =
    action === "receive" || direction === "add" ? Number(quantity || 0) : -Number(quantity || 0);
  const content = (
    <div className="space-y-4">
      {activeProducts.length ? (
        <>
          <StockProductPicker
            products={activeProducts}
            selectedId={productId}
            onSelect={setProductId}
          />
          {product && action !== "out-of-stock" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
              <div>
                <p className="text-xs font-semibold">Quick stock status</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {product.stock === 0
                    ? "This product is already out of stock."
                    : "Mark this product out of stock without changing another quantity."}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                loading={saving}
                loadingText="Updating…"
                disabled={product.stock === 0}
                onClick={markOutOfStock}
                className="h-9 shrink-0 rounded-full px-3 text-xs"
              >
                <X className="size-3.5" />
                {product.stock === 0 ? "Already out of stock" : "Mark out of stock"}
              </Button>
            </div>
          )}
          {action === "adjust" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
              <div>
                <p className="text-xs font-semibold">Adjustment direction</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Choose whether to add or remove stock.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border/70 p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={direction === "remove"}
                  onClick={() => setDirection("remove")}
                  className={cn(
                    "h-8 gap-1.5 rounded-full px-3 text-xs",
                    direction === "remove" && "bg-muted text-foreground",
                  )}
                >
                  <Minus className="size-3.5" />
                  Remove
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={direction === "add"}
                  onClick={() => setDirection("add")}
                  className={cn(
                    "h-8 gap-1.5 rounded-full px-3 text-xs",
                    direction === "add" && "bg-muted text-foreground",
                  )}
                >
                  <Plus className="size-3.5" />
                  Add
                </Button>
              </div>
            </div>
          )}
          {action === "out-of-stock" ? (
            <div className="rounded-xl border border-border/60 p-3">
              <p className="text-xs font-semibold">Out-of-stock status</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Marking this product out of stock will set its available quantity to zero.
              </p>
              {product && (
                <DetailTable
                  rows={[
                    ["Location", product.location],
                    ["Current stock", `${product.stock} units`],
                    [
                      "Status",
                      product.stock === 0 ? "Already out of stock" : "Will be marked out of stock",
                    ],
                  ]}
                />
              )}
            </div>
          ) : (
            <>
              <Field
                label={
                  action === "receive"
                    ? "Quantity received"
                    : direction === "add"
                      ? "Quantity to add"
                      : "Quantity to remove"
                }
                type="number"
                min={1}
                value={quantity}
                onChange={setQuantity}
              />
              {product && (
                <DetailTable
                  rows={[
                    ["Location", product.location],
                    ["Current stock", `${product.stock} units`],
                    ["After change", `${product.stock + previewDelta} units`],
                  ]}
                />
              )}
            </>
          )}
        </>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">There are no products to manage yet.</p>
      )}
    </div>
  );
  const footer = activeProducts.length ? (
    <Button
      type="button"
      onClick={action === "out-of-stock" ? markOutOfStock : save}
      loading={saving}
      loadingText="Updating…"
      disabled={action === "out-of-stock" && (!product || product.stock === 0)}
      className="rounded-full px-6"
    >
      {action === "out-of-stock" ? (
        <>
          <X className="size-4" />
          {product?.stock === 0 ? "Already out of stock" : "Mark out of stock"}
        </>
      ) : (
        <>
          <PackagePlus className="size-4" />
          {action === "receive" ? "Receive stock" : "Adjust stock"}
        </>
      )}
    </Button>
  ) : undefined;
  if (saved) {
    const success = (
      <InlineSaveSuccess title={saved.title} detail={saved.detail} onDone={dismiss} />
    );
    if (embedded) return success;
    return (
      <Dialog title="Manage stock" onClose={onClose} onBack={onBack}>
        {success}
      </Dialog>
    );
  }
  if (embedded)
    return (
      <div className="flex min-h-full flex-1 flex-col">
        {onBack && (
          <Button
            type="button"
            variant="ghost"
            onClick={onBack}
            className="mb-3 h-8 w-fit gap-1 rounded-full px-2 text-xs text-muted-foreground hover:bg-muted"
          >
            <ChevronLeft className="size-3.5" />
            Stock management
          </Button>
        )}
        {content}
        {footer && (
          <div className="mt-auto flex justify-center pt-5">
            <div className="flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onBack ?? onClose}
                className="rounded-full px-5"
              >
                Cancel
              </Button>
              {footer}
            </div>
          </div>
        )}
      </div>
    );
  return (
    <Dialog
      title="Manage stock"
      description="Receive or adjust stock without leaving the conversation."
      onClose={onClose}
      onBack={onBack}
      footer={footer}
    >
      {content}
    </Dialog>
  );
}

function QuickTransferDialog({
  initialProductId,
  onClose,
  onBack,
  onStepChange,
  embedded = false,
}: {
  initialProductId?: string;
  onClose: () => void;
  onBack?: () => void;
  onStepChange?: (step: "choose" | "form") => void;
  embedded?: boolean;
}) {
  const { selectedLocation } = useWorkspacePreferences();
  const sourceLabel =
    selectedLocation === "All locations" ? "the selected source branch" : selectedLocation;
  const [kind, setKind] = useState<"choose" | "single" | "bulk">(
    initialProductId ? "single" : "choose",
  );
  const chooseKind = (next: "single" | "bulk") => {
    setKind(next);
    onStepChange?.("form");
  };
  const goToChoice = () => {
    setKind("choose");
    onStepChange?.("choose");
  };
  const backFromForm = onBack ?? goToChoice;
  if (kind === "single")
    return (
      <QuickSingleTransferForm
        initialProductId={initialProductId}
        onClose={onClose}
        onBack={backFromForm}
        embedded={embedded}
      />
    );
  if (kind === "bulk")
    return (
      <QuickBulkTransferForm
        initialProductId={initialProductId}
        onClose={onClose}
        onBack={backFromForm}
        embedded={embedded}
      />
    );
  const choice = (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Choose what to transfer</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Use a simple transfer for one product or open the advanced flow for several products.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => chooseKind("single")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
            <ArrowRightLeft className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Single transfer</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Move one product with a quick quantity and destination.
          </p>
        </button>
        <button
          type="button"
          onClick={() => chooseKind("bulk")}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
            <Boxes className="size-4" />
          </span>
          <p className="mt-3 text-sm font-semibold">Bulk transfer</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Search, select multiple products, and review quantities together.
          </p>
        </button>
      </div>
    </div>
  );
  if (embedded) return <div className="flex min-h-full flex-1 flex-col">{choice}</div>;
  return (
    <Dialog
      title="Transfer stock"
      description={`Choose how you want to move stock from ${sourceLabel}.`}
      onClose={onClose}
      onBack={onBack}
    >
      {choice}
    </Dialog>
  );
}

type TransferProductSort = "recent" | "name" | "stock-high" | "stock-low";

function TransferProductOption({
  product,
  selected,
  onChoose,
  compact = false,
}: {
  product: Product;
  selected: boolean;
  onChoose: (product: Product) => void;
  compact?: boolean;
}) {
  const status = productStockStatus(product);
  const outOfStock = product.stock === 0;
  return (
    <button
      type="button"
      disabled={outOfStock}
      aria-pressed={selected}
      onClick={() => onChoose(product)}
      className={cn(
        compact
          ? "flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/20"
          : "group flex min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors",
        !compact &&
          (selected
            ? "border-primary/70 bg-primary/5"
            : "border-border/60 bg-card hover:border-primary/60 hover:bg-muted/20"),
        compact && selected && "bg-primary/5",
        outOfStock && "cursor-not-allowed opacity-60",
      )}
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground",
          selected && "text-primary",
        )}
      >
        <Boxes className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{product.name}</span>
        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
          {productMetaLabel(product)}
        </span>
        <span className="mt-1 block truncate text-[11px] text-muted-foreground">
          {product.location}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-right text-[10px] font-semibold",
          outOfStock || product.stock <= product.threshold
            ? "text-primary"
            : "text-muted-foreground",
        )}
      >
        {outOfStock ? "Out of stock" : selected ? "Selected" : "In stock"}
        <span className="mt-1 block text-[11px] font-medium tabular-nums text-foreground">
          {product.stock.toLocaleString()} units
        </span>
      </span>
    </button>
  );
}

function TransferProductTable({
  products,
  selectedIds,
  onChoose,
}: {
  products: Product[];
  selectedIds: string[];
  onChoose: (product: Product) => void;
}) {
  return (
    <div className="max-h-[430px] overflow-auto rounded-2xl border border-border/60">
      <table className="ommarce-responsive-table w-full min-w-[520px] text-left text-xs">
        <thead>
          <tr className="border-b border-border/60 bg-muted/20">
            <th className="px-3 py-2 font-semibold text-muted-foreground">Product</th>
            <th className="px-3 py-2 font-semibold text-muted-foreground">Location</th>
            <th className="px-3 py-2 text-right font-semibold text-muted-foreground">Stock</th>
            <th className="px-3 py-2 text-right font-semibold text-muted-foreground">Status</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const selected = selectedIds.includes(product.id);
            const outOfStock = product.stock === 0;
            return (
              <tr
                key={product.id}
                className={cn(
                  "border-b border-border/45 last:border-0",
                  selected && "bg-primary/5",
                )}
              >
                <td className="px-3 py-2.5">
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => onChoose(product)}
                    className="text-left disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="block font-semibold hover:text-primary">{product.name}</span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {productMetaLabel(product)}
                    </span>
                  </button>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{product.location}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                  {product.stock.toLocaleString()}
                </td>
                <td
                  className={cn(
                    "px-3 py-2.5 text-right font-medium",
                    outOfStock || product.stock <= product.threshold
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {outOfStock ? "Out of stock" : selected ? "Selected" : "In stock"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TransferProductSearchDialog({
  products,
  selectedIds,
  onSelect,
  onToggle,
  onClose,
  multiple = false,
}: {
  products: Product[];
  selectedIds: string[];
  onSelect: (productId: string) => void;
  onToggle: (productId: string) => void;
  onClose: () => void;
  multiple?: boolean;
}) {
  const { productView: view, selectedLocation } = useWorkspacePreferences();
  const sourceLabel =
    selectedLocation === "All locations"
      ? (products[0]?.location ?? "selected branch")
      : selectedLocation;
  const [query, setQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [sort, setSort] = useState<TransferProductSort>("recent");
  const [visibleCount, setVisibleCount] = useState(6);
  const filteredProducts = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matching = products
      .filter((product) => matchesStockFilter(product, stockFilter))
      .filter((product) => {
        const searchable = [product.name, product.code, product.category, product.location]
          .join(" ")
          .toLowerCase();
        return terms.every((term) => searchable.includes(term));
      });
    if (sort === "name") return matching.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "stock-high") return matching.sort((a, b) => b.stock - a.stock);
    if (sort === "stock-low") return matching.sort((a, b) => a.stock - b.stock);
    return matching;
  }, [products, query, sort, stockFilter]);
  useEffect(() => setVisibleCount(6), [query, sort, stockFilter]);
  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const choose = (product: Product) => {
    if (product.stock === 0) return;
    if (multiple) onToggle(product.id);
    else {
      onSelect(product.id);
      onClose();
    }
  };
  return (
    <Dialog
      title={`Search ${sourceLabel} products`}
      onClose={onClose}
      wide
      footer={
        multiple && (
          <Button type="button" onClick={onClose} className="rounded-full px-6">
            Done{selectedIds.length ? " · " + selectedIds.length + " selected" : ""}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-input bg-transparent px-3 focus-within:border-primary">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              aria-label="Transfer product search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by product name or code…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear transfer product search"
                onClick={() => setQuery("")}
                className="size-7 rounded-full p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </label>
          <ProductStockFilter value={stockFilter} onChange={setStockFilter} large />
          <label className="flex h-11 shrink-0 items-center rounded-xl border border-border/70 px-3">
            <span className="sr-only">Sort transfer products</span>
            <select
              aria-label="Sort transfer products"
              value={sort}
              onChange={(event) => setSort(event.target.value as TransferProductSort)}
              className="max-w-[112px] bg-transparent text-sm font-medium text-foreground outline-none"
            >
              <option value="recent">Recent</option>
              <option value="name">Name A–Z</option>
              <option value="stock-high">Stock: high to low</option>
              <option value="stock-low">Stock: low to high</option>
            </select>
          </label>
        </div>
        {visibleProducts.length ? (
          view === "grid" ? (
            <div className="grid max-h-[430px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {visibleProducts.map((product) => (
                <TransferProductOption
                  key={product.id}
                  product={product}
                  selected={selectedIds.includes(product.id)}
                  onChoose={choose}
                />
              ))}
            </div>
          ) : view === "list" ? (
            <div className="max-h-[430px] overflow-y-auto divide-y divide-border/45 rounded-2xl border border-border/60">
              {visibleProducts.map((product) => (
                <TransferProductOption
                  key={product.id}
                  product={product}
                  selected={selectedIds.includes(product.id)}
                  onChoose={choose}
                  compact
                />
              ))}
            </div>
          ) : (
            <TransferProductTable
              products={visibleProducts}
              selectedIds={selectedIds}
              onChoose={choose}
            />
          )
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center">
            <Search className="mx-auto size-5 text-muted-foreground/70" />
            <p className="mt-2 text-sm font-semibold">No products found</p>
            <p className="mt-1 text-xs text-muted-foreground">Try the product name or code.</p>
          </div>
        )}
        {visibleProducts.length < filteredProducts.length && (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setVisibleCount((current) => Math.min(current + 6, filteredProducts.length))
              }
              className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
            >
              Load more
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
function TransferProductQuickSelect({
  products,
  selectedId,
  onExpand,
}: {
  products: Product[];
  selectedId: string;
  onExpand: () => void;
}) {
  const selectedProduct = products.find((product) => product.id === selectedId);
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold">
        Product at {products[0]?.location ?? "selected branch"}
      </span>
      <Button
        type="button"
        variant="outline"
        aria-label="Search selected branch products"
        title="Search selected branch products"
        onClick={onExpand}
        className="flex h-10 w-full items-center justify-between rounded-md border-input bg-background px-3 text-left font-normal hover:bg-muted/20"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {selectedProduct
              ? `${selectedProduct.name} · ${selectedProduct.code}`
              : "Search name or code"}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Button>
    </div>
  );
}

function QuickSingleTransferForm({
  initialProductId,
  onClose,
  onBack,
  embedded = false,
}: {
  initialProductId?: string;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const { products, branches, transferBranches, createTransfer, notify } = useOmmarce();
  const { role: transferRole } = useAccess();
  const { selectedLocation: transferLocation } = useWorkspacePreferences();
  const [chosenSource, setChosenSource] = useState(
    transferLocation === "All locations" ? (branches[0]?.name ?? "") : transferLocation,
  );
  const sourceLocation =
    transferLocation === "All locations"
      ? transferRole === "Manager"
        ? transferLocation
        : chosenSource
      : transferLocation;
  const availableProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          product.active !== false && product.location === sourceLocation && product.stock > 0,
      ),
    [products, sourceLocation],
  );
  const branchOptions = useMemo(
    () =>
      transferBranches
        .filter((branch) => branch.active && branch.name !== sourceLocation)
        .map((branch) => branch.name),
    [transferBranches, sourceLocation],
  );
  const preferredProduct =
    availableProducts.find((item) => item.id === initialProductId) ?? availableProducts[0];
  const [productId, setProductId] = useState(preferredProduct?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [destination, setDestination] = useState(branchOptions[0] ?? "");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Not paid");
  const [expandedProductSearch, setExpandedProductSearch] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ title: string; detail: string } | null>(null);
  useEffect(() => {
    if (!productId && availableProducts[0]) setProductId(availableProducts[0].id);
  }, [availableProducts, productId]);
  useEffect(() => {
    if (branchOptions.length && !branchOptions.includes(destination)) {
      setDestination(branchOptions[0] ?? "");
    }
  }, [branchOptions, destination]);
  const product = availableProducts.find((item) => item.id === productId);
  const count = Number(quantity || 0);
  const estimatedTotal = product ? product.price * (1 - product.discount / 100) * count : 0;
  const balance = Math.max(0, estimatedTotal - Number(paid || 0));
  const dismiss = onBack ?? onClose;
  const save = async () => {
    if (saving) return;
    const paidAmount = Number(paid);
    if (
      !product ||
      product.location !== sourceLocation ||
      !Number.isInteger(count) ||
      count <= 0 ||
      count > product.stock
    ) {
      notify(`Choose an in-stock ${sourceLocation} product and valid quantity`);
      return;
    }
    if (!destination || destination === sourceLocation) {
      notify("Choose a branch destination");
      return;
    }
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > estimatedTotal) {
      notify("Amount paid cannot exceed the estimated sale value");
      return;
    }
    if (paidAmount > 0 && paymentMethod === "Not paid") {
      notify("Choose a payment method for the amount paid");
      return;
    }
    setSaving(true);
    if (
      !(await createTransfer(product.id, count, destination, sourceLocation, {
        transferValue: product.buy * count,
        estimatedValue: estimatedTotal,
        paid: paidAmount,
        paymentMethod: paidAmount > 0 ? paymentMethod : undefined,
      }))
    ) {
      setSaving(false);
      return;
    }
    setSaved({
      title: "Transfer completed",
      detail: `${product.name} was transferred to ${destination}. ${money(paidAmount)} paid · ${balance ? money(balance) + " remaining" : "Cleared"}.`,
    });
  };
  const content = (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ArrowRightLeft className="size-4 shrink-0" />
        <span>
          Transferring from{" "}
          <strong className="font-semibold text-foreground">{sourceLocation}</strong>
        </span>
      </div>
      {transferRole !== "Manager" && transferLocation === "All locations" && (
        <Select
          label="Source branch"
          value={sourceLocation}
          options={branches.map((branch) => branch.name)}
          onChange={setChosenSource}
        />
      )}
      {availableProducts.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <TransferProductQuickSelect
              products={availableProducts}
              selectedId={productId}
              onExpand={() => setExpandedProductSearch(true)}
            />
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Destination branch</span>
              <Select
                className="h-10 w-full"
                label="Destination branch"
                value={destination}
                onChange={setDestination}
                options={branchOptions}
              />
              <span className="mt-1.5 block text-[11px] text-muted-foreground">
                {sourceLocation} → {destination}
              </span>
            </label>
          </div>
          {product && (
            <>
              <Field
                label="Quantity"
                type="number"
                min={1}
                max={product.stock}
                value={quantity}
                onChange={setQuantity}
              />
              <TransferFactTable
                rows={[
                  [
                    "Available stock",
                    product.stock.toLocaleString() + " units",
                    "Remaining after transfer",
                    Math.max(0, product.stock - count).toLocaleString() + " units",
                  ],
                  [
                    "Transfer value",
                    money(product.buy * count),
                    "Estimated sale value",
                    money(estimatedTotal),
                  ],
                ]}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  label="Amount paid (UGX)"
                  type="number"
                  min={0}
                  max={estimatedTotal}
                  value={paid}
                  onChange={setPaid}
                />
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
                  <Select
                    className="h-10 w-full"
                    label="Payment method"
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    options={transferPaymentMethods}
                  />
                </label>
              </div>
            </>
          )}
        </>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          There is no available {sourceLocation} stock to transfer.
        </p>
      )}
    </div>
  );
  const footer = availableProducts.length ? (
    <Button
      type="button"
      onClick={save}
      loading={saving}
      loadingText="Transferring…"
      className="h-11 min-w-[9rem] rounded-full px-6"
    >
      <ArrowRightLeft className="size-4" />
      {embedded ? "Transfer" : "Transfer stock"}
    </Button>
  ) : undefined;
  if (saved) {
    const success = (
      <InlineSaveSuccess title={saved.title} detail={saved.detail} onDone={dismiss} />
    );
    if (embedded) return success;
    return (
      <Dialog title="Single transfer" onClose={onClose} onBack={onBack}>
        {success}
      </Dialog>
    );
  }
  const backControl = onBack && (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Back"
      title="Back"
      onClick={onBack}
      className="mb-3 size-9 self-start rounded-full p-0 text-muted-foreground hover:bg-muted"
    >
      <ChevronLeft className="size-4" />
    </Button>
  );
  const picker = expandedProductSearch && (
    <TransferProductSearchDialog
      products={availableProducts}
      selectedIds={productId ? [productId] : []}
      onSelect={setProductId}
      onToggle={() => {}}
      onClose={() => setExpandedProductSearch(false)}
    />
  );
  if (embedded)
    return (
      <>
        <div className="flex min-h-full flex-1 flex-col">
          {backControl}
          {content}
          <div className="mt-auto flex justify-center pt-5">
            <div className="flex items-stretch justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={dismiss}
                className="h-11 min-w-[7rem] rounded-full px-5"
              >
                Cancel
              </Button>
              {footer}
            </div>
          </div>
        </div>
        {picker}
      </>
    );
  return (
    <>
      <Dialog
        title="Single transfer"
        description={`Move one product from ${sourceLocation}.`}
        onClose={onClose}
        onBack={onBack}
        footer={footer}
      >
        {content}
      </Dialog>
      {picker}
    </>
  );
}

function QuickBulkTransferForm({
  initialProductId,
  onClose,
  onBack,
  embedded = false,
}: {
  initialProductId?: string;
  onClose: () => void;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const { products, branches, transferBranches, createTransfer, notify } = useOmmarce();
  const { role: transferRole } = useAccess();
  const { selectedLocation: transferLocation } = useWorkspacePreferences();
  const [chosenSource, setChosenSource] = useState(
    transferLocation === "All locations" ? (branches[0]?.name ?? "") : transferLocation,
  );
  const sourceLocation = transferRole === "Manager" ? transferLocation : chosenSource;
  const branchOptions = useMemo(
    () =>
      transferBranches
        .filter((branch) => branch.active && branch.name !== sourceLocation)
        .map((branch) => branch.name),
    [transferBranches, sourceLocation],
  );
  const allProducts = useMemo(
    () =>
      products.filter((product) => product.active !== false && product.location === sourceLocation),
    [products, sourceLocation],
  );
  const availableProducts = useMemo(
    () => allProducts.filter((product) => product.stock > 0),
    [allProducts],
  );
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialProductId ? [initialProductId] : [],
  );
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [destination, setDestination] = useState(branchOptions[0] ?? "");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Not paid");
  const [expandedProductSearch, setExpandedProductSearch] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ title: string; detail: string } | null>(null);
  useEffect(() => {
    if (branchOptions.length && !branchOptions.includes(destination)) {
      setDestination(branchOptions[0] ?? "");
    }
  }, [branchOptions, destination]);
  useEffect(() => {
    if (
      initialProductId &&
      selectedIds.length === 0 &&
      availableProducts.some((product) => product.id === initialProductId)
    )
      setSelectedIds([initialProductId]);
  }, [initialProductId, availableProducts, selectedIds.length]);
  const filteredProducts = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return allProducts.filter((product) =>
      terms.every((term) =>
        `${product.name} ${product.code} ${product.category}`.toLowerCase().includes(term),
      ),
    );
  }, [allProducts, query]);
  const visibleProducts = filteredProducts.slice(0, 10);
  const hasMoreProducts = filteredProducts.length > 10;
  const selectedProducts = useMemo(
    () => availableProducts.filter((product) => selectedIds.includes(product.id)),
    [availableProducts, selectedIds],
  );
  const lines = useMemo(
    () =>
      selectedProducts.map((product) => ({
        product,
        quantity: Number(quantities[product.id] ?? "1"),
        weight: Number(weights[product.id] || 0),
      })),
    [selectedProducts, quantities, weights],
  );
  const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
  const transferValue = lines.reduce((sum, line) => sum + line.quantity * line.product.buy, 0);
  const estimatedValue = lines.reduce(
    (sum, line) => sum + line.quantity * line.product.price * (1 - line.product.discount / 100),
    0,
  );
  const balance = Math.max(0, estimatedValue - Number(paid || 0));
  const allVisibleSelected =
    filteredProducts.some((product) => product.stock > 0) &&
    filteredProducts
      .filter((product) => product.stock > 0)
      .every((product) => selectedIds.includes(product.id));
  const dismiss = onBack ?? onClose;
  const toggleProduct = (id: string, checked: boolean) =>
    setSelectedIds((current) =>
      checked ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  const toggleAllVisible = () =>
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter(
            (id) => !filteredProducts.some((product) => product.stock > 0 && product.id === id),
          )
        : [
            ...new Set([
              ...current,
              ...filteredProducts
                .filter((product) => product.stock > 0)
                .map((product) => product.id),
            ]),
          ],
    );
  const save = async () => {
    if (saving) return;
    const paidAmount = Number(paid);
    if (!selectedProducts.length) {
      notify(`Select at least one ${sourceLocation} product`);
      return;
    }
    if (!destination || destination === sourceLocation) {
      notify("Choose a branch destination");
      return;
    }
    if (
      lines.some(
        (line) =>
          !Number.isInteger(line.quantity) ||
          line.quantity < 1 ||
          line.quantity > line.product.stock,
      )
    ) {
      notify("Check each selected quantity against available stock");
      return;
    }
    if (lines.some((line) => line.weight < 0)) {
      notify("Weight cannot be negative");
      return;
    }
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > estimatedValue) {
      notify("Amount paid cannot exceed the estimated sale value");
      return;
    }
    if (paidAmount > 0 && paymentMethod === "Not paid") {
      notify("Choose a payment method for the amount paid");
      return;
    }
    setSaving(true);
    let remainingPaid = paidAmount;
    for (const line of lines) {
      const lineEstimatedValue =
        line.quantity * line.product.price * (1 - line.product.discount / 100);
      const linePaid = Math.min(lineEstimatedValue, remainingPaid);
      if (
        !(await createTransfer(line.product.id, line.quantity, destination, sourceLocation, {
          transferValue: line.quantity * line.product.buy,
          estimatedValue: lineEstimatedValue,
          paid: linePaid,
          paymentMethod: linePaid > 0 ? paymentMethod : undefined,
        }))
      ) {
        setSaving(false);
        return;
      }
      remainingPaid -= linePaid;
    }
    setSaved({
      title: "Transfer completed",
      detail: `${lines.length} product${lines.length === 1 ? "" : "s"} transferred to ${destination}. ${money(paidAmount)} paid · ${balance ? money(balance) + " remaining" : "Cleared"}.`,
    });
  };
  const content = (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ArrowRightLeft className="size-4 shrink-0" />
        <span>
          Transferring from{" "}
          <strong className="font-semibold text-foreground">{sourceLocation}</strong>
        </span>
      </div>
      {transferRole !== "Manager" && transferLocation === "All locations" && (
        <Select
          label="Source branch"
          value={sourceLocation}
          options={branches.map((branch) => branch.name)}
          onChange={setChosenSource}
        />
      )}
      {allProducts.length ? (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.55fr)]">
            <div className="block">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Find products</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Expand product search"
                  title="Expand product search"
                  onClick={() => setExpandedProductSearch(true)}
                  className="h-7 gap-1 rounded-full px-2 text-[11px] font-semibold text-primary hover:bg-transparent hover:text-primary/80"
                >
                  <SlidersHorizontal className="size-3.5" />
                  Advanced
                </Button>
              </div>
              <label className="flex h-10 items-center gap-2 rounded-md border border-input bg-card px-3">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input
                  aria-label="Search transfer products"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name or code"
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Destination branch</span>
              <Select
                className="h-10 w-full"
                label="Destination branch"
                value={destination}
                onChange={setDestination}
                options={branchOptions}
              />
            </label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Products at {sourceLocation}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {selectedProducts.length} selected · {filteredProducts.length} matching
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleAllVisible}
              className="h-8 shrink-0 rounded-full px-3 text-xs"
            >
              {allVisibleSelected ? "Clear selection" : "Select all matching"}
            </Button>
          </div>
          <div className="space-y-2">
            {filteredProducts.length ? (
              visibleProducts.map((item) => {
                const checked = selectedIds.includes(item.id);
                const outOfStock = item.stock === 0;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${checked ? "border-primary/60 bg-muted/20" : "border-border/60"}`}
                  >
                    <label className="flex min-w-0 items-start gap-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.name} for transfer`}
                        checked={checked}
                        disabled={outOfStock}
                        onChange={(event) => toggleProduct(item.id, event.target.checked)}
                        className="mt-1 size-4 accent-primary"
                      />
                      <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                        <ImageThumbnail
                          src={item.imageUrls?.[0]}
                          alt={`${item.name} image`}
                          className="rounded-lg"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{item.name}</span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {item.code} ·{" "}
                          {outOfStock ? "Out of stock" : `${item.stock.toLocaleString()} available`}{" "}
                          · buy {money(item.buy)} · sell {money(item.price)}
                        </span>
                      </span>
                      {outOfStock && (
                        <span className="shrink-0 text-[10px] font-semibold text-primary">
                          Out of stock
                        </span>
                      )}
                    </label>
                    {checked && (
                      <>
                        <div className="mt-3 grid gap-2 pl-7 sm:grid-cols-2">
                          <Field
                            label={`${item.name} quantity`}
                            type="number"
                            min={1}
                            value={quantities[item.id] || "1"}
                            onChange={(value) =>
                              setQuantities((current) => ({ ...current, [item.id]: value }))
                            }
                          />
                          <Field
                            label={`${item.name} weight / unit (kg)`}
                            type="number"
                            min={0}
                            value={weights[item.id] || ""}
                            onChange={(value) =>
                              setWeights((current) => ({ ...current, [item.id]: value }))
                            }
                            placeholder="Optional"
                          />
                        </div>
                        <p className="mt-2 pl-7 text-[11px] text-muted-foreground">
                          Remaining after transfer:{" "}
                          <span
                            className={cn(
                              "font-semibold",
                              Number(quantities[item.id] || 1) > item.stock && "text-primary",
                            )}
                          >
                            {Math.max(
                              0,
                              item.stock - Number(quantities[item.id] || 1),
                            ).toLocaleString()}{" "}
                            units
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                No {sourceLocation} products match “{query}”.
              </p>
            )}
          </div>
          {hasMoreProducts && (
            <p className="text-[10px] text-muted-foreground">
              {hasMoreProducts
                ? `Showing the first 10 of ${filteredProducts.length} products. Use Advanced to browse the full list.`
                : "Showing all matching products."}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-muted/20 px-3 py-2">
              <p className="text-[10px] text-muted-foreground">Units</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">
                {totalUnits.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-muted/20 px-3 py-2">
              <p className="text-[10px] text-muted-foreground">Transfer value</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{money(transferValue)}</p>
            </div>
            <div className="rounded-xl bg-muted/20 px-3 py-2">
              <p className="text-[10px] text-muted-foreground">Estimated sale value</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{money(estimatedValue)}</p>
            </div>
            <div className="rounded-xl bg-muted/20 px-3 py-2">
              <p className="text-[10px] text-muted-foreground">Balance</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{money(balance)}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="Amount paid (UGX)"
              type="number"
              min={0}
              max={estimatedValue}
              value={paid}
              onChange={setPaid}
            />
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
              <Select
                className="h-10 w-full"
                label="Payment method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={transferPaymentMethods}
              />
            </label>
          </div>
        </>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          There are no {sourceLocation} products to transfer.
        </p>
      )}
    </div>
  );
  const footer = allProducts.length ? (
    <Button
      type="button"
      onClick={save}
      loading={saving}
      loadingText="Transferring…"
      disabled={!selectedProducts.length}
      className="h-11 min-w-[9rem] rounded-full px-6"
    >
      <ArrowRightLeft className="size-4" />
      {embedded
        ? "Transfer"
        : `Transfer ${selectedProducts.length ? `${selectedProducts.length} product${selectedProducts.length === 1 ? "" : "s"}` : "products"}`}
    </Button>
  ) : undefined;
  if (saved) {
    const success = (
      <InlineSaveSuccess title={saved.title} detail={saved.detail} onDone={dismiss} />
    );
    if (embedded) return success;
    return (
      <Dialog title="Transfer stock" onClose={onClose} onBack={onBack}>
        {success}
      </Dialog>
    );
  }
  const backControl = onBack && (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Back"
      title="Back"
      onClick={onBack}
      className="mb-3 size-9 self-start rounded-full p-0 text-muted-foreground hover:bg-muted"
    >
      <ChevronLeft className="size-4" />
    </Button>
  );
  const toggleAdvancedProduct = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  const picker = expandedProductSearch && (
    <TransferProductSearchDialog
      products={allProducts}
      selectedIds={selectedIds}
      onSelect={() => {}}
      onToggle={toggleAdvancedProduct}
      onClose={() => setExpandedProductSearch(false)}
      multiple
    />
  );
  if (embedded)
    return (
      <>
        <div className="flex min-h-full flex-1 flex-col">
          {backControl}
          {content}
          <div className="mt-auto flex justify-center pt-5">
            <div className="flex items-stretch justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={dismiss}
                className="h-11 min-w-[7rem] rounded-full px-5"
              >
                Cancel
              </Button>
              {footer}
            </div>
          </div>
        </div>
        {picker}
      </>
    );
  return (
    <>
      <Dialog title="Transfer stock" onClose={onClose} onBack={onBack} advanced footer={footer}>
        {content}
      </Dialog>
      {picker}
    </>
  );
}

function ModeSwitcher({
  mode,
  onModeChange,
  canClear = false,
  onClear,
}: {
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  canClear?: boolean;
  onClear?: () => void;
}) {
  const { defaultMode, setDefaultMode } = useViewMode();
  const [expandedMode, setExpandedMode] = useState<ViewMode | null>(null);
  if (!BROWSE_MODE_ENABLED) return null;

  const options: [ViewMode, string, ComponentType<{ className?: string }>][] = [
    ["chat", "Chat", MessageSquare],
    ["app", "Browse", AppWindow],
  ];
  const iconClass = (active: boolean) =>
    active
      ? "grid size-7 place-items-center rounded-full bg-black text-white"
      : "grid size-7 place-items-center rounded-full bg-muted text-foreground";
  const toggleDefault = (nextMode: ViewMode) =>
    setDefaultMode(defaultMode === nextMode ? null : nextMode);
  return (
    <div className="ommarce-mode-switcher pointer-events-none fixed inset-x-0 bottom-0 z-40 flex h-[60px] items-end border-t border-border/60 bg-background/95 px-4 pb-3 backdrop-blur md:left-[var(--ommarce-sidebar-width)] md:h-[76px] md:px-5 md:pb-5">
      <div className="pointer-events-auto relative mx-auto flex w-full max-w-3xl items-center justify-center">
        <div className="relative flex w-fit max-w-full items-center">
          <div
            className="flex w-fit max-w-[calc(100vw-2rem)] shrink-0 items-center gap-2 overflow-x-auto"
            role="group"
            aria-label="View selection"
          >
            {options.map(([value, label, Icon]) => {
              const expanded = expandedMode === value;
              const active = mode === value;
              const isDefault = defaultMode === value;
              return (
                <div
                  key={value}
                  className={cn(
                    "flex shrink-0 items-center overflow-hidden rounded-full border border-border bg-transparent transition-[max-width,border-color] duration-200",
                    expanded ? "max-w-[320px] border-foreground/30" : "max-w-[160px]",
                  )}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    aria-pressed={active}
                    onClick={() => {
                      onModeChange(value);
                      if (expandedMode && expandedMode !== value) setExpandedMode(null);
                    }}
                    className="h-9 shrink-0 rounded-full bg-transparent pl-1.5 pr-2.5 text-[13px] font-semibold text-foreground shadow-none hover:bg-transparent"
                  >
                    <span className={iconClass(active)}>
                      <Icon className="size-3" />
                    </span>
                    <span className="text-[12px] text-foreground/70">{label}</span>
                  </Button>
                  {active && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={
                        expanded ? "Collapse " + label + " options" : "Expand " + label + " options"
                      }
                      aria-expanded={expanded}
                      onClick={() => setExpandedMode(expanded ? null : value)}
                      className="size-8 shrink-0 rounded-full bg-transparent text-muted-foreground/70 shadow-none hover:bg-transparent"
                    >
                      {expanded ? (
                        <ChevronLeft className="size-3.5" />
                      ) : (
                        <ChevronRight className="size-3.5" />
                      )}
                    </Button>
                  )}
                  {active && expanded && (
                    <div className="flex shrink-0 items-center border-l border-border/70 pl-1 pr-2 text-[11px]">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => toggleDefault(value)}
                        className="h-7 rounded-full px-2.5 text-[11px] font-medium text-foreground opacity-80 hover:bg-muted"
                      >
                        {isDefault ? (
                          <>
                            <span>Default</span>
                            <span aria-hidden>✓</span>
                          </>
                        ) : (
                          <span>Set as default</span>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {canClear && (
            <div className="absolute right-full mr-5 hidden md:block">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Clear chat"
                title="Clear chat"
                onClick={onClear}
                className="h-9 gap-1.5 rounded-full border border-border/70 bg-transparent px-3 text-[12px] font-medium text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground"
              >
                <X className="size-3.5" />
                <span>Clear</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OverviewMetrics({
  products,
  sales,
}: {
  products: OmmarceData["products"];
  sales: OmmarceData["sales"];
}) {
  const activeProducts = products.filter((product) => product.active !== false);
  const metrics = [
    { Icon: Boxes, label: "Products", value: String(activeProducts.length) },
    {
      Icon: PackageCheck,
      label: "Current stock",
      value: activeProducts.reduce((sum, p) => sum + p.stock, 0).toLocaleString(),
    },
    {
      Icon: ChartNoAxesCombined,
      label: "Stock value",
      value: money(activeProducts.reduce((sum, product) => sum + productStockValue(product), 0)),
    },
    {
      Icon: ShoppingBag,
      label: "Today's sales",
      value: money(
        sales
          .filter((s) => saleIsActive(s) && isToday(s.createdAt))
          .reduce((sum, s) => sum + s.total, 0),
      ),
    },
  ];
  return (
    <div className="mt-5 grid grid-cols-2 items-start gap-x-4 gap-y-5 md:mt-0 md:flex md:flex-wrap md:items-center md:gap-x-8 md:gap-y-3">
      {metrics.map(({ Icon, label, value }) => (
        <div
          key={label}
          className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-start gap-2.5 md:flex md:items-center"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full text-primary md:size-9">
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] leading-4 text-muted-foreground md:truncate">{label}</p>
            <p className="break-words text-sm font-bold leading-5 tabular-nums">
              <MoneyValue value={value} />
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function OverviewChart({
  sales,
  payments,
}: {
  sales: OmmarceData["sales"];
  payments: OmmarceData["payments"];
}) {
  const data = sales
    .slice(0, 6)
    .reverse()
    .map((s) => ({ label: s.date, revenue: s.total }));
  const collected = payments.reduce((sum, p) => sum + p.amount, 0);
  return (
    <section aria-label="Recent sales trend" className="mt-4 hidden rounded-[22px] p-1 md:block">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">Sales trend</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Recent revenue across your latest sales
          </p>
        </div>
        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-primary">
          {money(collected)} collected
        </span>
      </div>
      {data.length ? (
        <div className="mt-3 h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="overview-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                dy={6}
              />
              <YAxis hide domain={[0, "auto"]} />
              <Tooltip
                cursor={{ stroke: "var(--primary)", strokeOpacity: 0.25 }}
                contentStyle={{
                  border: "none",
                  borderRadius: 12,
                  background: "var(--background)",
                  boxShadow: "none",
                  fontSize: 12,
                }}
                formatter={(value) => [money(Number(value)), "Revenue"]}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--primary)"
                strokeWidth={2.5}
                fill="url(#overview-fill)"
                dot={{ r: 3, fill: "var(--primary)", stroke: "var(--background)", strokeWidth: 2 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-3 flex h-20 items-center justify-center rounded-xl text-xs text-muted-foreground">
          No sales recorded yet.
        </div>
      )}
    </section>
  );
}

function InventoryOverview({
  data,
  loading = false,
  onProduct,
  onTransfer,
  onBranches,
}: {
  data: OmmarceData;
  loading?: boolean;
  onProduct: () => void;
  onTransfer: () => void;
  onBranches: () => void;
}) {
  const activeProducts = data.products.filter((product) => product.active !== false);
  const low = activeProducts.filter((product) => product.stock <= product.threshold);
  const metrics = [
    { Icon: Boxes, label: "Products", value: String(activeProducts.length) },
    {
      Icon: PackageCheck,
      label: "Current stock",
      value: activeProducts.reduce((sum, product) => sum + product.stock, 0).toLocaleString(),
    },
    { Icon: ChartNoAxesCombined, label: "Low stock", value: String(low.length) },
    {
      Icon: WalletCards,
      label: "Stock value",
      value: money(activeProducts.reduce((sum, product) => sum + productStockValue(product), 0)),
    },
  ];
  return (
    <div className="mt-5 space-y-5">
      {loading ? (
        <ChatMetricSkeleton className="mt-0" />
      ) : (
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {metrics.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full text-primary">
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] text-muted-foreground">{label}</p>
                <p className="break-words text-sm font-bold tabular-nums">
                  <MoneyValue value={value} />
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="hidden md:block">
        {loading ? (
          <ChatChartSkeleton className="mt-0" />
        ) : (
          <InlineFlowChart section="inventory" data={data} />
        )}
      </div>
      <div>
        <p className="mb-2 !text-[10px] font-semibold text-foreground">Quick action</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onProduct}
            className="h-9 justify-start rounded-xl border border-border/70 bg-transparent px-3 !text-sm font-semibold text-foreground hover:bg-muted/45"
          >
            <Boxes className="size-4" />
            New product
            <Plus className="ml-auto size-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onTransfer}
            className="h-9 justify-start rounded-xl border border-border/70 bg-transparent px-3 !text-sm font-semibold text-foreground hover:bg-muted/45"
          >
            <PackageCheck className="size-4" />
            Transfer stock
            <ArrowRightLeft className="ml-auto size-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onBranches}
            className="h-9 justify-start rounded-xl border border-border/70 bg-transparent px-3 !text-sm font-semibold text-foreground hover:bg-muted/45"
          >
            <Store className="size-4" />
            Branches
            <MapPin className="ml-auto size-4 text-muted-foreground" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function CustomersOverview({ data, loading = false }: { data: OmmarceData; loading?: boolean }) {
  const { selectedLocation } = useWorkspacePreferences();
  const scopedSales = data.sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedCustomers = data.customers.filter(
    (customer) => selectedLocation === "All locations" || customer.location === selectedLocation,
  );
  const balances = scopedCustomers.map((customer) =>
    scopedSales
      .filter((sale) => sale.customer === customer.name)
      .reduce((sum, sale) => sum + Math.max(0, sale.total - sale.paid), 0),
  );
  const owing = balances.filter((balance) => balance > 0).length;
  const purchases = scopedSales.length;
  const spent = scopedSales.reduce((sum, sale) => sum + sale.total, 0);
  const outstanding = balances.reduce((sum, balance) => sum + balance, 0);
  const metrics = [
    { Icon: UsersRound, label: "Customers", value: String(scopedCustomers.length) },
    { Icon: WalletCards, label: "With balance", value: String(owing) },
    { Icon: ShoppingBag, label: "Purchases", value: String(purchases) },
    { Icon: ChartNoAxesCombined, label: "Outstanding", value: money(outstanding) },
  ];
  return (
    <div className="mt-5 space-y-5">
      {loading ? (
        <ChatMetricSkeleton className="mt-0" />
      ) : (
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {metrics.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full text-primary">
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] text-muted-foreground">{label}</p>
                <p className="break-words text-sm font-bold tabular-nums">
                  <MoneyValue value={value} />
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="hidden md:block">
        {loading ? (
          <ChatChartSkeleton className="mt-0" />
        ) : (
          <InlineFlowChart
            section="customers"
            data={data}
            revenuePoint={selectedLocation === "All locations" ? "All branches" : selectedLocation}
          />
        )}
      </div>
      {loading ? (
        <ChatSkeleton className="h-3 w-72 max-w-full" />
      ) : (
        <p className="text-xs text-muted-foreground">
          Customer purchases currently total{" "}
          <span className="font-semibold text-foreground">{money(spent)}</span>. Use the balance
          view to prioritize follow-up.
        </p>
      )}
    </div>
  );
}

function SalesOverview({
  data,
  salesPoint,
  loading = false,
}: {
  data: OmmarceData;
  salesPoint: string;
  loading?: boolean;
}) {
  const activeSales = data.sales.filter(saleIsActive);
  const sales =
    salesPoint === "All branches"
      ? activeSales
      : activeSales.filter((sale) => sale.location === salesPoint);
  const today = sales.filter((sale) => isToday(sale.createdAt));
  const collected = sales.reduce((sum, sale) => sum + sale.paid, 0);
  const outstanding = sales.reduce((sum, sale) => sum + sale.total - sale.paid, 0);
  const metrics = [
    {
      Icon: ShoppingBag,
      label: "Today's sales",
      value: money(today.reduce((sum, sale) => sum + sale.total, 0)),
    },
    { Icon: ChartNoAxesCombined, label: "Transactions", value: String(sales.length) },
    { Icon: WalletCards, label: "Collected", value: money(collected) },
    { Icon: PackageCheck, label: "Outstanding", value: money(outstanding) },
  ];
  return (
    <div className="mt-5 space-y-5">
      {loading ? (
        <ChatMetricSkeleton className="mt-0" />
      ) : (
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {metrics.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full text-primary">
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] text-muted-foreground">{label}</p>
                <p className="break-words text-sm font-bold tabular-nums">
                  <MoneyValue value={value} />
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="hidden md:block">
        {loading ? (
          <ChatChartSkeleton className="mt-0" />
        ) : (
          <InlineFlowChart section="sales" data={data} revenuePoint={salesPoint} />
        )}
      </div>
    </div>
  );
}

type OmmarceData = ReturnType<typeof useOmmarce>;
type SummaryMetric = { label: string; value: string; Icon: ComponentType<{ className?: string }> };
function searchOmmarce(query: string, data: OmmarceData, scope?: "products"): SearchResult {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = (...values: Array<string | number>) =>
    terms.every((term) => values.join(" ").toLocaleLowerCase().includes(term));
  return {
    query,
    scope,
    products: data.products.filter(
      (product) =>
        product.active !== false &&
        matches(product.id, product.name, product.code, product.category, product.location),
    ),
    customers:
      scope === "products"
        ? []
        : data.customers.filter((customer) =>
            matches(customer.id, customer.name, customer.phone, customer.email, customer.location),
          ),
    sales:
      scope === "products"
        ? []
        : data.sales.filter((sale) => saleIsActive(sale)).filter((sale) =>
            matches(
              sale.id,
              sale.customer,
              sale.location,
              sale.paymentStatus,
              sale.fulfillment,
              sale.date,
              sale.items.map((item) => item.name).join(" "),
            ),
          ),
    payments:
      scope === "products"
        ? []
        : data.payments.filter((payment) =>
            matches(payment.id, payment.saleId ?? "", payment.customer, payment.method, payment.date),
          ),
    transfers:
      scope === "products"
        ? []
        : data.transfers.filter((transfer) =>
            matches(
              transfer.id,
              transfer.product,
              transfer.from,
              transfer.to,
              transfer.status,
              transfer.date,
            ),
          ),
  };
}
function searchAnswer(results: SearchResult): string {
  const total =
    results.products.length +
    results.customers.length +
    results.sales.length +
    results.payments.length +
    results.transfers.length;
  if (!total)
    return `I couldn’t find ${results.scope === "products" ? "a product" : "a record"} matching **${results.query}**.`;
  if (results.scope === "products")
    return `I found **${total} matching product${total === 1 ? "" : "s"}** for “${results.query}”.`;
  const groups = [
    results.products.length &&
      `${results.products.length} product${results.products.length === 1 ? "" : "s"}`,
    results.customers.length &&
      `${results.customers.length} customer${results.customers.length === 1 ? "" : "s"}`,
    results.sales.length && `${results.sales.length} sale${results.sales.length === 1 ? "" : "s"}`,
    results.payments.length &&
      `${results.payments.length} payment${results.payments.length === 1 ? "" : "s"}`,
    results.transfers.length &&
      `${results.transfers.length} transfer${results.transfers.length === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(", ");
  return `I found **${total} matching record${total === 1 ? "" : "s"}** for “${results.query}”: ${groups}.`;
}
function buildRichReply(
  input: string,
  section: ChatSection,
  data: OmmarceData,
): PendingRichReply | undefined {
  const q = input.toLowerCase();
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
  const due = data.sales.filter((sale) => saleIsActive(sale) && saleBalance(sale) > 0);
  const low = data.products.filter(
    (product) => product.active !== false && product.stock <= product.threshold,
  );
  const customer = data.customers.find(
    (item) =>
      q.includes(item.name.toLowerCase()) ||
      q.includes((item.name.split(" ")[0] ?? item.name).toLowerCase()),
  );
  const product = data.products.find(
    (item) =>
      q.includes(item.name.toLowerCase()) ||
      q.includes(item.code.toLowerCase()) ||
      q.includes((item.name.split(" ")[0] ?? item.name).toLowerCase()),
  );
  const location = [...new Set(data.products.map((item) => item.location))].find((item) =>
    q.includes(item.toLowerCase()),
  );
  const outstanding = total(due.map(saleBalance));
  if (customer) {
    const sales = data.sales.filter(
      (sale) => sale.customer === customer.name && saleIsActive(sale),
    );
    return {
      kind: "customer",
      title: `${customer.name} account`,
      summary: `${customer.name} has ${sales.length} recorded purchase${sales.length === 1 ? "" : "s"} and ${money(total(sales.map(saleBalance)))} outstanding.`,
      Icon: UsersRound,
      entity: customer.name,
    };
  }
  if (product)
    return {
      kind: "product",
      title: product.name,
      summary: `${product.name} has ${product.stock} units at ${product.location}.${product.active === false ? " It is Not available." : ""}`,
      Icon: Boxes,
      entity: product.id,
    };
  if (location)
    return {
      kind: "locations",
      title: location,
      summary: `Here is the current stock and sales picture for ${location}.`,
      Icon: MapPin,
      location,
    };
  if (/out of stock|no stock|sold out/.test(q))
    return {
      kind: "inventory",
      title: "Out-of-stock products",
      summary: (() => {
        const count = data.products.filter(
          (product) => product.active !== false && product.stock === 0,
        ).length;
        return `${count} product${count === 1 ? " is" : "s are"} currently out of stock.`;
      })(),
      Icon: Boxes,
      filter: "out",
    };
  if (/low|replenish|restock|attention|alert/.test(q))
    return {
      kind: "inventory",
      title: "Stock needing attention",
      summary: `${low.length} product${low.length === 1 ? "" : "s"} need${low.length === 1 ? "s" : ""} attention right now.`,
      Icon: Boxes,
      filter: "low",
    };
  if (/stock movement|movement|stock history|stock activity|adjustment|received stock/.test(q))
    return {
      kind: "movements",
      title: "Recent stock movements",
      summary: `${Math.min(data.movements.length, 6)} recent stock movement${data.movements.length === 1 ? "" : "s"} are ready to review.`,
      Icon: PackageCheck,
    };
  if (/transfer|transit|pending/.test(q))
    return {
      kind: "transfers",
      title: "Transfers",
      summary: `${data.transfers.length} transfer${data.transfers.length === 1 ? "" : "s"} are in the current records.`,
      Icon: MapPin,
    };
  if (/stock by location|sales by location|distribution|stores|branches/.test(q))
    return {
      kind: "locations",
      title: "Branches",
      summary: "Here is the current stock and sales picture by branch.",
      Icon: MapPin,
    };
  if (/stock value|inventory value/.test(q))
    return {
      kind: "inventory",
      title: "Inventory",
      summary: `Current inventory is worth ${money(total(data.products.filter((product) => product.active !== false).map(productStockValue)))} at current selling price.`,
      Icon: Boxes,
      filter: "all",
    };
  if (/unpaid|partially paid/.test(q)) {
    const unpaid = data.sales.filter((sale) => saleIsActive(sale) && saleBalance(sale) > 0);
    return {
      kind: "sales",
      title: "Unpaid sales",
      summary: `${unpaid.length} sale${unpaid.length === 1 ? "" : "s"} still ${unpaid.length === 1 ? "has" : "have"} a balance of ${money(total(unpaid.map(saleBalance)))}.`,
      Icon: WalletCards,
      filter: "unpaid",
    };
  }
  if (/unpaid|partial|outstanding|owe|debt|balance|due/.test(q))
    return {
      kind: "outstanding",
      title: "Outstanding balances",
      summary: `${money(outstanding)} is outstanding across ${due.length} sale${due.length === 1 ? "" : "s"}.`,
      Icon: WalletCards,
    };
  if (/not collected|partially collected|fulfillment|collection/.test(q))
    return {
      kind: "sales",
      title: "Collection status",
      summary: "These are the sales that still need collection follow-up.",
      Icon: ShoppingBag,
      filter: "uncollected",
    };
  if (/payment|revenue|collected|received/.test(q))
    return {
      kind: "payments",
      title: "Payments",
      summary: `${money(total(data.payments.filter((payment) => !payment.voidedAt).map((payment) => payment.amount)))} has been collected across ${data.payments.filter((payment) => !payment.voidedAt).length} payments.`,
      Icon: WalletCards,
    };
  if (/today.*(sale|revenue|sell)|((sale|revenue|sell).*today)/.test(q)) {
    const today = data.sales.filter(
      (sale) => saleIsActive(sale) && isToday(sale.createdAt),
    );
    return {
      kind: "sales",
      title: "Today's sales",
      summary: `${today.length} sale${today.length === 1 ? "" : "s"} total ${money(total(today.map((sale) => sale.total)))} today.`,
      Icon: ShoppingBag,
      filter: "today",
    };
  }
  if (/today|business|performance|overview|summary|report/.test(q))
    return {
      kind: "report",
      title: "Current report",
      summary: `Here is a concise ${chatSections[section].label.toLowerCase()} report from your current records.`,
      Icon: ChartNoAxesCombined,
    };
  if (/customer|purchase/.test(q))
    return {
      kind: "customers",
      title: "Customers",
      summary: `${data.customers.length} customers are currently in your directory.`,
      Icon: UsersRound,
    };
  if (/sale|sold|collection|fulfill/.test(q))
    return {
      kind: "sales",
      title: "Sales",
      summary: `Here are the ${Math.min(data.sales.filter(saleIsActive).length, 6)} most recent sales records.`,
      Icon: ShoppingBag,
      filter: "all",
    };
  if (/product|inventory|stock/.test(q))
    return {
      kind: "inventory",
      title: "Inventory",
      summary: `${data.products.filter((product) => product.active !== false).length} product records contain ${total(data.products.filter((product) => product.active !== false).map((product) => product.stock))} units in stock.`,
      Icon: Boxes,
      filter: "all",
    };
  return undefined;
}
function workspaceMetrics(
  section: ChatSection,
  data: OmmarceData,
  extraLocations: string[] = [],
  selectedLocation = "All locations",
): SummaryMetric[] {
  const scopedProducts = data.products.filter(
    (product) => selectedLocation === "All locations" || product.location === selectedLocation,
  );
  const activeProducts = scopedProducts.filter((p) => p.active !== false);
  const scopedSales = data.sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedPayments = data.payments.filter((payment) => {
    const sale = data.sales.find((item) => item.id === payment.saleId);
    const transfer = data.transfers.find((item) => item.id === payment.transferId);
    return (
      selectedLocation === "All locations" ||
      sale?.location === selectedLocation ||
      transfer?.from === selectedLocation ||
      transfer?.to === selectedLocation ||
      (!payment.saleId &&
        !payment.transferId &&
        scopedSales.some((sale) => sale.customer === payment.customer))
    );
  });
  const scopedCustomers = data.customers.filter(
    (customer) =>
      selectedLocation === "All locations" ||
      scopedSales.some((sale) => sale.customer === customer.name),
  );
  const totalStock = activeProducts.reduce((sum, p) => sum + p.stock, 0);
  const totalSales = scopedSales.reduce((sum, s) => sum + s.total, 0);
  const collected = scopedPayments.reduce((sum, p) => sum + p.amount, 0);
  const outstanding = scopedSales.reduce((sum, s) => sum + s.total - s.paid, 0);
  const low = activeProducts.filter((p) => p.stock <= p.threshold).length;
  const owing = new Set(scopedSales.filter((s) => s.total > s.paid).map((s) => s.customer)).size;
  const locationCount =
    selectedLocation === "All locations"
      ? new Set([...data.branches.filter((branch) => branch.active).map((branch) => branch.name)])
          .size
      : 1;
  const visibleLocationCount = selectedLocation === "All locations" ? locationCount : 1;
  const transfers = data.transfers.filter(
    (t) =>
      (t.status === "Pending" || t.status === "In Transit") &&
      (selectedLocation === "All locations" ||
        t.from === selectedLocation ||
        t.to === selectedLocation),
  ).length;
  const profit = scopedSales.reduce(
    (sum, s) =>
      sum +
      s.items.reduce((lineTotal, item) => {
        const product = data.products.find((p) => p.id === item.productId);
        return lineTotal + (item.price - (product?.buy || 0)) * item.qty;
      }, 0),
    0,
  );
  switch (section) {
    case "inventory":
      return [
        { label: "Products", value: String(activeProducts.length), Icon: Boxes },
        { label: "In stock", value: totalStock.toLocaleString(), Icon: PackageCheck },
        { label: "Attention", value: String(low), Icon: ChartNoAxesCombined },
      ];
    case "sales":
      return [
        { label: "Sales", value: String(scopedSales.length), Icon: ShoppingBag },
        { label: "Collected", value: money(collected), Icon: WalletCards },
        { label: "Outstanding", value: money(outstanding), Icon: ChartNoAxesCombined },
      ];
    case "customers":
      return [
        { label: "Customers", value: String(scopedCustomers.length), Icon: UsersRound },
        { label: "With balance", value: String(owing), Icon: WalletCards },
        { label: "Outstanding", value: money(outstanding), Icon: ChartNoAxesCombined },
      ];
    case "payments":
      return [
        { label: "Collected", value: money(collected), Icon: WalletCards },
        { label: "Payments", value: String(scopedPayments.length), Icon: ShoppingBag },
        { label: "Still due", value: money(outstanding), Icon: ChartNoAxesCombined },
      ];
    case "distribution":
      return [
        { label: "Branches", value: String(visibleLocationCount), Icon: MapPin },
        { label: "Units", value: totalStock.toLocaleString(), Icon: PackageCheck },
        { label: "Transfers", value: String(transfers), Icon: ArrowRight },
      ];
    case "reports":
      return [
        { label: "Revenue", value: money(totalSales), Icon: ShoppingBag },
        { label: "Collected", value: money(collected), Icon: WalletCards },
        { label: "Profit", value: money(profit), Icon: ChartNoAxesCombined },
      ];
    default:
      return [
        { label: "Products", value: String(activeProducts.length), Icon: Boxes },
        { label: "Sales", value: money(totalSales), Icon: ShoppingBag },
        { label: "Collected", value: money(collected), Icon: WalletCards },
      ];
  }
}
function workspaceSummary(
  section: ChatSection,
  data: OmmarceData,
  extraLocations: string[] = [],
  selectedLocation = "All locations",
): string[] {
  const scopedProducts = data.products.filter(
    (product) => selectedLocation === "All locations" || product.location === selectedLocation,
  );
  const activeProducts = scopedProducts.filter((p) => p.active !== false);
  const scopedSales = data.sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedPayments = data.payments.filter((payment) => {
    const sale = data.sales.find((item) => item.id === payment.saleId);
    const transfer = data.transfers.find((item) => item.id === payment.transferId);
    return (
      selectedLocation === "All locations" ||
      sale?.location === selectedLocation ||
      transfer?.from === selectedLocation ||
      transfer?.to === selectedLocation ||
      (!payment.saleId &&
        !payment.transferId &&
        scopedSales.some((sale) => sale.customer === payment.customer))
    );
  });
  const scopedCustomers = data.customers.filter(
    (customer) =>
      selectedLocation === "All locations" ||
      scopedSales.some((sale) => sale.customer === customer.name),
  );
  const totalStock = activeProducts.reduce((sum, p) => sum + p.stock, 0);
  const totalSales = scopedSales.reduce((sum, s) => sum + s.total, 0);
  const collected = scopedPayments.reduce((sum, p) => sum + p.amount, 0);
  const outstanding = scopedSales.reduce((sum, s) => sum + s.total - s.paid, 0);
  const low = activeProducts.filter((p) => p.stock <= p.threshold);
  const due = scopedSales.filter((s) => s.total > s.paid);
  const locationCount =
    selectedLocation === "All locations"
      ? new Set([...data.branches.filter((branch) => branch.active).map((branch) => branch.name)])
          .size
      : 1;
  const profit = scopedSales.reduce(
    (sum, s) =>
      sum +
      s.items.reduce((lineTotal, item) => {
        const product = data.products.find((p) => p.id === item.productId);
        return lineTotal + (item.price - (product?.buy || 0)) * item.qty;
      }, 0),
    0,
  );
  switch (section) {
    case "inventory":
      return [
        `${activeProducts.length} products are active, with ${totalStock.toLocaleString()} units in stock.`,
        `${low.length} ${low.length === 1 ? "product needs" : "products need"} attention${
          low.length
            ? `: ${low
                .slice(0, 3)
                .map((p) => p.name)
                .join(", ")}`
            : "."
        }`,
        `Stock is spread across ${locationCount} branch${locationCount === 1 ? "" : "es"}.`,
      ];
    case "sales":
      return [
        `${scopedSales.length} sales currently total ${money(totalSales)}.`,
        `Collected so far: ${money(collected)}.`,
        `${due.length} ${due.length === 1 ? "sale still has" : "sales still have"} an outstanding balance of ${money(outstanding)}.`,
      ];
    case "customers": {
      const owing = scopedCustomers
        .map((customer) => ({
          name: customer.name,
          balance: scopedSales
            .filter((s) => s.customer === customer.name)
            .reduce((sum, s) => sum + s.total - s.paid, 0),
        }))
        .filter((customer) => customer.balance > 0)
        .sort((a, b) => b.balance - a.balance);
      return [
        `${scopedCustomers.length} customers are in the directory.`,
        `${owing.length} ${owing.length === 1 ? "customer has" : "customers have"} an outstanding balance.`,
        owing[0]
          ? `Largest current balance: ${owing[0].name} · ${money(owing[0].balance)}.`
          : "No customer balances are currently outstanding.",
      ];
    }
    case "payments":
      return [
        `${money(collected)} has been collected across ${scopedPayments.length} recorded payments.`,
        `There are ${due.length} sales with balances still due.`,
        `Current outstanding balance: ${money(outstanding)}.`,
      ];
    case "distribution":
      return [
        `${locationCount} branches currently hold ${totalStock.toLocaleString()} units.`,
        `There are ${data.transfers.filter((t) => (t.status === "Pending" || t.status === "In Transit") && (selectedLocation === "All locations" || t.from === selectedLocation || t.to === selectedLocation)).length} transfers in progress.`,
        `The current stock value across branches is ${money(activeProducts.reduce((sum, p) => sum + productStockValue(p), 0))}.`,
      ];
    case "reports":
      return [
        `Sales currently total ${money(totalSales)} across ${scopedSales.length} transactions.`,
        `Revenue collected is ${money(collected)}, with ${money(outstanding)} still outstanding.`,
        `Estimated gross profit is ${money(profit)}.`,
      ];
    default:
      return [
        `${activeProducts.length} products and ${totalStock.toLocaleString()} units are currently recorded.`,
        `Sales total ${money(totalSales)}; ${money(collected)} has been collected.`,
        `Current outstanding balance: ${money(outstanding)}.`,
        `${low.length} ${low.length === 1 ? "product needs" : "products need"} replenishing.`,
      ];
  }
}
function answerQuestion(input: string, section: ChatSection, data: OmmarceData): string {
  const q = input.toLowerCase();
  const { products, payments, customers, transfers } = data;
  const sales = data.sales.filter(saleIsActive);
  const activeProducts = products.filter((p) => p.active !== false);
  const due = sales.filter((s) => s.total > s.paid);
  const low = products.filter((p) => p.active !== false && p.stock <= p.threshold);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const customer = customers.find(
    (c) =>
      q.includes(c.name.toLowerCase()) ||
      q.includes((c.name.split(" ")[0] ?? c.name).toLowerCase()),
  );
  const product = products.find(
    (p) =>
      q.includes(p.name.toLowerCase()) ||
      q.includes(p.code.toLowerCase()) ||
      q.includes((p.name.split(" ")[0] ?? p.name).toLowerCase()),
  );
  const knownLocations = [
    ...new Set([
      ...products.map((product) => product.location),
      ...sales.map((sale) => sale.location),
    ]),
  ];
  const location = knownLocations.find((l) => q.includes(l.toLowerCase()));
  if (customer) {
    const own = sales.filter((s) => s.customer === customer.name);
    return `**${customer.name}** · ${customer.phone}\n\n${own.length} purchase${own.length === 1 ? "" : "s"} totaling **${money(sum(own.map((s) => s.total)))}**. Paid: **${money(sum(own.map((s) => s.paid)))}**. Outstanding: **${money(sum(own.map((s) => s.total - s.paid)))}**.\n\n${own.length ? own.map((s) => `- ${s.date} · ${money(s.total - s.paid)} due · ${s.paymentStatus} · ${s.fulfillment}`).join("\n") : "No sales recorded yet."}`;
  }
  if (product)
    return `**${product.name}** (${product.code})\n\n- ${product.stock} units at ${product.location} · ${product.active === false ? "Not available" : product.stock === 0 ? "Out of stock" : product.stock <= product.threshold ? "Low stock" : "In stock"}\n- Selling price: **${money(product.price * (1 - product.discount / 100))}**${product.discount ? ` after ${product.discount}% discount` : ""}\n- Low stock alert level: ${product.threshold} units`;
  if (location) {
    const stock = products.filter((p) => p.active !== false && p.location === location);
    const localSales = sales.filter((s) => s.location === location);
    return `**${location}**\n\n- ${sum(stock.map((p) => p.stock))} units across ${stock.length} products\n- Stock value: **${money(sum(stock.map(productStockValue)))}** at current selling price\n- Sales: ${localSales.length}, totaling **${money(sum(localSales.map((s) => s.total)))}**\n- Transfers involving this location: ${transfers.filter((t) => t.from === location || t.to === location).length}`;
  }
  if (/low|out of stock|replenish|attention|alert/.test(q))
    return `**${low.length} products need attention**\n\n${low.length ? low.map((p) => `- ${p.name} · ${p.stock} left at ${p.location} (low stock alert at ${p.threshold})`).join("\n") : "No products are below their low stock alert level."}\n\nOutstanding customer balance: **${money(sum(due.map((s) => s.total - s.paid)))}**.`;
  if (/transfer|transit|pending/.test(q))
    return `**Transfers**\n\n${transfers.length ? transfers.map((t) => `- ${t.qty} × ${t.product}, ${t.from} → ${t.to} · **${t.status}**`).join("\n") : "No transfers recorded."}`;
  if (/stock by location|sales by location|distribution|stores|branches/.test(q))
    return `**Branches**\n\n${knownLocations.map((l) => `- ${l}: ${sum(products.filter((p) => p.location === l && p.active !== false).map((p) => p.stock))} units · ${money(sum(sales.filter((s) => s.location === l).map((s) => s.total)))} in sales`).join("\n") || "No branch records."}`;
  if (/stock value|inventory value/.test(q))
    return `Current stock is worth **${money(sum(activeProducts.map(productStockValue)))}** at current selling price, across ${sum(activeProducts.map((p) => p.stock))} units and ${activeProducts.length} product records.`;
  if (/unpaid|partial|outstanding|owe|debt|balance|due/.test(q))
    return `**${money(sum(due.map(saleBalance)))} outstanding** across ${due.length} sales.\n\n${due.map((s) => `- ${s.customer} · ${s.location}: **${money(saleBalance(s))}** due (${s.paymentStatus}; collection: ${s.fulfillment})`).join("\n") || "No balances outstanding."}`;
  if (/not collected|partially collected|fulfillment|collection/.test(q))
    return `**Collection status**\n\n${
      sales
        .filter((s) => s.fulfillment !== "Collected")
        .map((s) => `- ${s.customer} · ${s.location}: **${s.fulfillment}** · payment: ${s.paymentStatus}`)
        .join("\n") || "Every sale has been collected."
    }\n\nCollection is tracked separately from payment.`;
  if (/payment|revenue|collected|received/.test(q))
    return `**${money(sum(payments.filter((p) => !p.voidedAt).map((p) => p.amount)))} collected** across ${payments.filter((p) => !p.voidedAt).length} payments.\n\n${
      payments
        .filter((p) => !p.voidedAt)
        .slice(0, 5)
        .map((p) => `- ${p.customer} · ${p.date}: ${money(p.amount)} via ${p.method}`)
        .join("\n") || "No payments recorded."
    }`;
  if (/today|business|performance|overview|summary|report/.test(q))
    return `**At a glance**\n\n- ${products.length} products · ${sum(products.map((p) => p.stock))} units in stock\n- ${sales.filter(saleIsActive).length} sales totaling **${money(sum(sales.filter(saleIsActive).map((s) => s.total)))}**\n- Collected: **${money(sum(payments.filter((p) => !p.voidedAt).map((p) => p.amount)))}**\n- Outstanding: **${money(sum(due.map(saleBalance)))}**\n- ${low.length} products need replenishing\n\nThese figures reflect your saved records.`;
  if (/customer|purchase/.test(q))
    return `**${customers.length} customers** in the directory.\n\n${customers.map((c) => `- ${c.name}: ${money(sum(sales.filter((s) => s.customer === c.name).map((s) => s.total - s.paid)))} outstanding`).join("\n")}`;
  if (/sale|sold|collection|fulfill/.test(q))
    return `**Recent sales**\n\n${
      sales
        .slice(0, 5)
        .map(
          (s) =>
            `- ${s.date} · ${s.customer}: ${money(s.total)} · ${s.paymentStatus} · ${s.fulfillment}`,
        )
        .join("\n") || "No sales recorded."
    }\n\nPayment and physical collection are tracked separately.`;
  if (/product|inventory|stock/.test(q))
    return `**${products.length} product records** · ${sum(products.map((p) => p.stock))} units in stock.\n\n${products.map((p) => `- ${p.name}: ${p.stock} units at ${p.location}`).join("\n")}`;
  return `I can look up ${section === "overview" ? "your sales, stock, customers, payments and locations" : chatSections[section].label.toLowerCase() + " "}. Try one of the suggested questions or use the available actions to make changes. I can't interpret open-ended requests or change records from chat yet.`;
}
