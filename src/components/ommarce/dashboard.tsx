import { Link } from "@tanstack/react-router";
import {
  Boxes,
  PackageCheck,
  ShoppingBag,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOmmarce } from "@/lib/ommarce-context";
import { useViewMode } from "@/lib/view-mode-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { money, productStockValue, saleBalance, saleIsActive } from "@/lib/ommarce-data";
import { isToday, recordDate } from "./date-filter";
import { MobilePageAction, PageHeader, Panel, Badge, DataTable, Cell, MoneyValue } from "./shared";
export function Dashboard() {
  const { products, sales, payments, movements, transfers, branches } = useOmmarce();
  const { setMode } = useViewMode();
  const { selectedLocation } = useWorkspacePreferences();
  const scopedProducts = products.filter(
    (product) => selectedLocation === "All locations" || product.location === selectedLocation,
  );
  const scopedSales = sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedPayments = payments.filter((payment) => {
    if (selectedLocation === "All locations") return true;
    const sale = sales.find((item) => item.id === payment.saleId);
    const transfer = transfers.find((item) => item.id === payment.transferId);
    return (
      sale?.location === selectedLocation ||
      transfer?.from === selectedLocation ||
      transfer?.to === selectedLocation ||
      (payment.saleId == null && payment.transferId == null &&
        scopedSales.some((item) => item.customer === payment.customer))
    );
  });
  const scopedMovements = movements.filter(
    (movement) => selectedLocation === "All locations" || movement.location === selectedLocation,
  );
  const activeProducts = scopedProducts.filter((p) => p.active !== false);
  const branchNames = branches
    .map((branch) => branch.name)
    .filter((name) => selectedLocation === "All locations" || name === selectedLocation);
  const low = activeProducts.filter((p) => p.stock <= p.threshold);
  const activeSales = scopedSales.filter(saleIsActive);
  const outstanding = activeSales.reduce((n, s) => n + saleBalance(s), 0);
  const statusCounts = [
    {
      label: "Paid",
      count: activeSales.filter((s) => s.paymentStatus === "Paid").length,
      tone: "text-success",
      stroke: "stroke-success",
    },
    {
      label: "Partially paid",
      count: activeSales.filter((s) => s.paymentStatus === "Partially Paid").length,
      tone: "text-primary",
      stroke: "stroke-primary",
    },
    {
      label: "Unpaid",
      count: activeSales.filter((s) => s.paymentStatus === "Unpaid").length,
      tone: "text-warning",
      stroke: "stroke-warning",
    },
  ];
  const circumference = 2 * Math.PI * 42;
  const totalSales = Math.max(1, activeSales.length);
  const maxSale = Math.max(1, ...activeSales.map((s) => s.total));
  const latestSales = activeSales
    .slice()
    .sort(
      (left, right) =>
        recordDate(right.createdAt).getTime() - recordDate(left.createdAt).getTime(),
    );
  const desktopChartSales = latestSales.slice(0, 5).reverse();
  const mobileChartSales = latestSales.slice(0, 3).reverse();
  return (
    <div className="mx-auto w-full min-w-0">
      <PageHeader
        eyebrow="Business overview"
        title="Dashboard"
      />
      <MobilePageAction>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Search the business"
          title="Search the business"
          onClick={() => setMode("chat")}
          className="size-9 rounded-full border border-border/60"
        >
          <Search />
        </Button>
      </MobilePageAction>
      <div className="ommarce-dashboard-metrics mb-6 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {[
          { Icon: Boxes, label: "Products", value: String(activeProducts.length) },
          {
            Icon: PackageCheck,
            label: "Current stock",
            value: activeProducts.reduce((n, p) => n + p.stock, 0).toLocaleString(),
          },
          {
            Icon: ShoppingBag,
            label: "Today's sales",
            value: money(
              activeSales.filter((s) => isToday(s.createdAt)).reduce((n, s) => n + s.total, 0),
            ),
          },
          {
            Icon: Wallet,
            label: "Revenue collected",
          value: money(scopedPayments.filter((p) => !p.voidedAt).reduce((n, p) => n + p.amount, 0)),
          },
        ].map(({ Icon, label, value }) => (
          <div key={label} className="grid w-full min-w-0 grid-cols-[40px_minmax(0,1fr)] items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-transparent text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="break-words text-sm font-bold tabular-nums">
                <MoneyValue value={value} />
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="ommarce-dashboard-signal-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Stock value",
            value: money(activeProducts.reduce((n, p) => n + productStockValue(p), 0)),
            detail: "At current selling price",
          },
          {
            label: "Outstanding",
            value: money(outstanding),
            detail: "Customer balance",
          },
          {
            label: "Low stock",
            value: String(low.length),
            detail: "Items to review",
          },
          {
            label: "Stock in scope",
            value: activeProducts.reduce((n, p) => n + p.stock, 0).toLocaleString(),
            detail: selectedLocation === "All locations" ? "Across all branches" : selectedLocation,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="ommarce-dashboard-signal min-w-0 rounded-2xl border border-border/60 p-3.5 transition-colors hover:border-border sm:p-4"
          >
            <p className="truncate text-[11px] font-medium text-muted-foreground">{item.label}</p>
            <p className="mt-2 break-words text-base font-bold leading-tight tabular-nums sm:text-lg">
              <MoneyValue value={item.value} />
            </p>
            <p className="mt-1 truncate text-[10px] text-muted-foreground">{item.detail}</p>
          </div>
        ))}
      </div>
      <div className="ommarce-dashboard-visuals mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.7fr_1fr]">
        <Panel flat className="ommarce-dashboard-panel" title="Sales & revenue">
          <div className="hidden h-64 items-end gap-5 px-6 pb-5 pt-8 md:flex">
            {desktopChartSales.map((s) => (
              <div
                key={s.id}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              >
                <MoneyValue
                  value={money(s.total)}
                  className="max-w-full text-center text-[10px] font-semibold tabular-nums sm:text-xs"
                />
                <div
                  className="w-full max-w-16 rounded-t-md bg-primary/80 shadow-[0_6px_0_rgb(211_31_94/18%)]"
                  style={{ height: `${Math.max(10, (s.total / maxSale) * 75)}%` }}
                />
                <span className="text-[10px] text-muted-foreground sm:text-[11px]">
                  {s.date}
                </span>
              </div>
            ))}
          </div>
          <div className="flex h-48 items-end gap-2 px-4 pb-4 pt-5 md:hidden">
            {mobileChartSales.map((s) => (
              <div
                key={s.id}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              >
                <MoneyValue
                  value={money(s.total)}
                  className="max-w-full text-center text-[10px] font-semibold tabular-nums"
                />
                <div
                  className="w-full max-w-16 rounded-t-md bg-primary/80 shadow-[0_6px_0_rgb(211_31_94/18%)]"
                  style={{ height: `${Math.max(10, (s.total / maxSale) * 75)}%` }}
                />
                <span className="text-[10px] text-muted-foreground">{s.date}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel flat className="ommarce-dashboard-panel" title="Sales by payment status">
          <div className="flex flex-col items-center px-4 pb-4 pt-4 sm:px-5 sm:pb-5 sm:pt-6">
            <div className="relative h-32 w-32 sm:h-40 sm:w-40">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Sales by payment status"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="42"
                  fill="none"
                  className="stroke-muted"
                  strokeWidth="17"
                />
                {statusCounts.map((item, index) => (
                  <circle
                    key={item.label}
                    cx="60"
                    cy="60"
                    r="42"
                    fill="none"
                    className={item.stroke}
                    strokeWidth="17"
                    strokeDasharray={`${(item.count / totalSales) * circumference} ${circumference}`}
                    strokeDashoffset={
                      (-statusCounts.slice(0, index).reduce((n, s) => n + s.count, 0) /
                        totalSales) *
                      circumference
                    }
                  />
                ))}
              </svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center">
                <strong className="text-2xl">{activeSales.length}</strong>
                <span className="text-xs text-muted-foreground">sales</span>
              </span>
            </div>
            <div className="mt-4 w-full space-y-2 sm:mt-5">
              {statusCounts.map((item) => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full bg-current ${item.tone}`} />
                    {item.label}
                  </span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>
      <div className="mt-7 grid gap-5 2xl:grid-cols-[1.5fr_1fr]">
        <Panel
          flat
          className="ommarce-dashboard-panel"
          title="Recent sales"
          aside={
            <Link
              to="/sales"
              className="flex items-center gap-1 text-xs font-semibold text-primary"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="divide-y divide-border/60 md:hidden">
            {activeSales.slice(0, 4).map((s) => (
              <Link
                key={s.id}
                to="/sales"
                className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">{s.date}</span>
                  <span className="mt-1 block truncate text-sm font-semibold">{s.customer}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{s.location}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums">{money(s.total)}</span>
                  <Badge>{s.paymentStatus}</Badge>
                </span>
              </Link>
            ))}
          </div>
          <div className="hidden md:block">
            <DataTable headers={["Date", "Customer", "Total", "Payment", "Collection"]}>
              {activeSales.slice(0, 4).map((s) => (
                <tr key={s.id}>
                  <Cell className="text-muted-foreground">{s.date}</Cell>
                  <Cell>{s.customer}</Cell>
                  <Cell className="font-medium tabular-nums">{money(s.total)}</Cell>
                  <Cell>
                    <Badge>{s.paymentStatus}</Badge>
                  </Cell>
                  <Cell>
                    <Badge>{s.fulfillment}</Badge>
                  </Cell>
                </tr>
              ))}
            </DataTable>
          </div>
        </Panel>
        <Panel
          flat
          title="Stock alerts"
          aside={
            <Link to="/inventory" className="text-xs font-semibold text-primary">
              Manage stock
            </Link>
          }
        >
          <div className="divide-y divide-border">
            {low.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.code} · {p.location}
                  </p>
                </div>
                <div className="text-right">
                  <Badge>{p.stock === 0 ? "Out of Stock" : "Low Stock"}</Badge>
                  <p className="mt-1 text-xs text-muted-foreground">{p.stock} left</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel
          flat
          title="Outstanding payments"
          aside={
            <Link to="/payments" className="text-xs font-semibold text-primary">
              View all
            </Link>
          }
        >
          <div className="divide-y divide-border">
            {activeSales
              .filter((s) => s.total > s.paid)
              .slice(0, 3)
              .map((s) => (
                <div key={s.id} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium">{s.customer}</p>
                    <p className="text-xs text-muted-foreground">{s.location}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {money(s.total - s.paid)}
                  </span>
                </div>
              ))}
          </div>
        </Panel>
        <Panel
          flat
          title="Recent payments"
          aside={
            <Link to="/payments" className="text-xs font-semibold text-primary">
              View all
            </Link>
          }
        >
          <div className="divide-y divide-border">
            {scopedPayments.filter((p) => !p.voidedAt).slice(0, 3).map((p) => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3.5">
                <div>
                  <p className="text-sm font-medium">{p.customer}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.method} · {p.date}
                  </p>
                </div>
                <span className="text-sm font-semibold text-success tabular-nums">
                  +{money(p.amount)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          flat
          title="Stock movements"
          aside={
            <Link to="/inventory" className="text-xs font-semibold text-primary">
              View all
            </Link>
          }
        >
          <div className="divide-y divide-border">
            {scopedMovements.slice(0, 3).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{m.product}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.type} · {m.date}
                  </p>
                </div>
                <span className="flex items-center text-xs font-semibold tabular-nums">
                  {m.qty > 0 ? (
                    <ArrowUpRight className="h-4 w-4 text-success" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  {Math.abs(m.qty)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="mt-5">
        <Panel flat title="Branch performance">
          <div className="divide-y divide-border">
            {branchNames.map((name) => (
              <div key={name} className="flex items-center justify-between px-5 py-5">
                <div>
                  <p className="text-sm font-medium">{name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                  {branches.find((branch) => branch.name === name)?.id === "BR-MAIN"
                    ? "Main branch"
                    : "Official branch"}
                  </p>
                </div>
                <span className="text-sm font-semibold">
                  {money(
                    activeSales.filter((s) => s.location === name).reduce((sum, s) => sum + s.total, 0),
                  )}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-border px-5 py-3 text-right">
            <Link to="/distribution" className="text-xs font-semibold text-primary">
              View branches →
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
