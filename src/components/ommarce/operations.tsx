import { useEffect, useRef, useState } from "react";
import {
  Plus,
  ChevronRight,
  ArrowRightLeft,
  MoreHorizontal,
  Search,
  UsersRound,
  CircleAlert,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access-context";
import { useOmmarce } from "@/lib/ommarce-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { readBrandedPreference } from "@/lib/branding-storage";
import {
  money,
  customerAccountBalance,
  saleBalance,
  saleIsActive,
  transferBalance,
  transferPaymentLabel,
  transferRouteLabel,
  roles,
  defaultBranchName,
  type Customer,
  type Member,
  type Payment,
  type Transfer,
  type Branch,
} from "@/lib/ommarce-data";
import { uploadProductImages } from "@/lib/cloudinary";
import {
  PageHeader,
  Metric,
  Panel,
  Badge,
  DataTable,
  Cell,
  SearchField,
  Select,
  Field,
  Dialog,
  Pager,
  MobilePageAction,
  MobileHeaderSearch,
  Empty,
} from "./shared";
import { ImageThumbnail, ProductImagePicker, type ProductImageDraft } from "./inventory";

const transferPaymentMethods = ["Not paid", "Cash", "Mobile Money", "Bank Transfer", "Card", "Other"];
export function Payments({ createSignal = 0 }: { createSignal?: number } = {}) {
  const { sales, transfers, payments, customers, recordPayment, recordTransferPayment, notify } = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const [tab, setTab] = useState("Outstanding");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(false);
  const [target, setTarget] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Mobile Money");
  const [page, setPage] = useState(1);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const scopedSales = sales.filter(
    (sale) =>
      sale.status !== "Cancelled" &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedTransfers = transfers.filter(
    (transfer) =>
      selectedLocation === "All locations" ||
      transfer.from === selectedLocation ||
      transfer.to === selectedLocation,
  );
  const scopedCustomers = customers.filter(
    (customer) =>
      selectedLocation === "All locations" || customer.location === selectedLocation,
  );
  const dueTransfers = scopedTransfers.filter((transfer) => transferBalance(transfer) > 0);
  const scopedPayments = payments.filter((payment) => {
    if (selectedLocation === "All locations") return true;
    return (
      scopedSales.some((sale) => sale.id === payment.saleId) ||
      scopedTransfers.some((transfer) => transfer.id === payment.transferId) ||
      (payment.saleId == null && payment.transferId == null &&
        scopedSales.some((sale) => sale.customer === payment.customer))
    );
  });
  const activePayments = scopedPayments.filter((payment) => !payment.voidedAt);
  const paymentContext = (payment: Payment) => {
    if (payment.transferId) {
      const transfer = scopedTransfers.find((item) => item.id === payment.transferId);
      return transfer ? `Transfer · ${transferRouteLabel(transfer)}` : "Transfer payment";
    }
    if (payment.saleId) {
      const sale = scopedSales.find((item) => item.id === payment.saleId);
      return sale ? `Sale · ${sale.customer} · ${sale.location}` : "Sale payment";
    }
    return "Account payment";
  };
  const accountNames = [...new Set([
    ...scopedCustomers.map((customer) => customer.name),
    ...scopedSales.map((sale) => sale.customer),
    ...activePayments.map((payment) => payment.customer),
  ])].filter(Boolean).sort();
  const accountBalance = (name: string) => customerAccountBalance(scopedSales, activePayments, name);
  const filtered = scopedSales
    .filter((s) =>
      tab === "Outstanding"
        ? s.total > s.paid && s.status !== "Cancelled"
        : tab === "Partially Paid"
          ? s.paymentStatus === "Partially Paid"
          : tab === "Fully Paid"
            ? s.paymentStatus === "Paid"
            : false,
    )
    .filter((s) => `${s.id} ${s.customer}`.toLowerCase().includes(search.toLowerCase()));
  const history = scopedPayments.filter((p) =>
    `${p.saleId ?? ""} ${p.transferId ?? ""} ${p.customer} ${p.method}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const [targetKind, ...targetParts] = target.split(":");
  const targetId = targetParts.join(":");
  const due = targetKind === "sale" ? scopedSales.find((s) => s.id === targetId) : undefined;
  const dueTransfer = targetKind === "transfer" ? dueTransfers.find((t) => t.id === targetId) : undefined;
  const accountCustomer = targetKind === "account" ? targetId : due?.customer ?? undefined;
  const targetOptions = [
    ...accountNames.map((name) => ({ value: "account:" + name, label: name })),
    ...scopedSales
      .filter((s) => saleIsActive(s) && saleBalance(s) > 0)
      .map((s) => ({ value: "sale:" + s.id, label: `Sale · ${s.customer} · ${s.location} · ${money(saleBalance(s))} due` })),
    ...dueTransfers.map((t) => ({ value: "transfer:" + t.id, label: transferPaymentLabel(t) })),
  ];
  const open = (id?: string, kind: "sale" | "transfer" = "sale") => {
    const defaultTarget = targetOptions[0]?.value ?? "";
    setTarget(id ? kind + ":" + id : defaultTarget);
    setAmount("");
    setDialog(true);
  };
  useEffect(() => {
    let createFromBrowse = false;
    try {
      createFromBrowse = readBrandedPreference(window.sessionStorage, "ommarce.browse-create-payment") === "1";
      if (createFromBrowse) window.sessionStorage.removeItem("ommarce.browse-create-payment");
    } catch {
      // Session storage can be unavailable in private or restricted previews.
    }
    if (createSignal > 0 || createFromBrowse) open();
    // The signal intentionally opens the existing payment dialog from Browse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSignal]);
  return (
    <>
      <PageHeader
        eyebrow="Receivables"
        title="Payments & Debts"
        description="Track every payment and keep customer balances clear."
        action={
          <Button onClick={() => open()}>
            <Plus />
            Record payment
          </Button>
        }
      />
      <MobilePageAction>
        <MobileHeaderSearch
          open={mobileSearchOpen}
          onOpenChange={setMobileSearchOpen}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search customer or reference"
          ariaLabel="Search payments"
        />
      </MobilePageAction>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric
          label="Outstanding balance"
          value={money(scopedSales.reduce((n, s) => n + saleBalance(s), 0))}
          detail="Across unpaid and partial sales"
        />
        <Metric
          label="Partially paid sales"
          value={String(scopedSales.filter((s) => s.paymentStatus === "Partially Paid").length)}
          detail="Payments still due"
        />
        <Metric
          label="Total received"
          value={money(activePayments.reduce((n, p) => n + p.amount, 0))}
          detail={`${activePayments.length} recorded payments`}
        />
      </div>
      <Panel title="Payment records">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            {["Outstanding", "Partially Paid", "Fully Paid", "History"].map((t) => (
              <Button
                key={t}
                variant={tab === t ? "secondary" : "ghost"}
                size="sm"
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
              >
                {t}
              </Button>
            ))}
          </div>
          <div className="hidden md:block">
            <SearchField
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search customer or payment"
            />
          </div>
        </div>
        {tab === "History" ? (
          <>
            <div className="divide-y divide-border/60 md:hidden">
              {history.length ? (
                history.slice((page - 1) * 8, page * 8).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{p.date}</p>
                      <p className="mt-1 truncate text-sm font-semibold">{p.customer}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {paymentContext(p)} · {p.method}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-success">
                      {money(p.amount)}
                    </p>
                  </div>
                ))
              ) : (
                <Empty text="No payment history matches your search" />
              )}
            </div>
            <div className="hidden md:block">
              <DataTable headers={["Applies to", "Customer", "Method", "Amount", "Date"]}>
                {history.slice((page - 1) * 8, page * 8).map((p) => (
                  <tr key={p.id}>
                    <Cell>{paymentContext(p)}</Cell>
                    <Cell>{p.customer}</Cell>
                    <Cell>{p.method}</Cell>
                    <Cell className={p.voidedAt ? "font-semibold text-muted-foreground line-through" : "font-semibold text-success"}>
                      {money(p.amount)}{p.voidedAt ? " · Reversed" : ""}
                    </Cell>
                    <Cell className="text-muted-foreground">{p.date}</Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
            <Pager total={history.length} page={page} setPage={setPage} />
          </>
        ) : (
          <>
            <div className="divide-y divide-border/60 md:hidden">
              {filtered.length ? (
                filtered.slice((page - 1) * 8, page * 8).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => open(s.id)}
                    className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">{s.date}</span>
                      <Badge>{s.paymentStatus}</Badge>
                    </div>
                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{s.customer}</p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {s.items.map((item) => `${item.name} × ${item.qty}`).join(", ")} · {s.location}
                        </p>
                      </div>
                      <p className="shrink-0 text-right text-sm font-semibold tabular-nums">
                        {money(s.total - s.paid)}
                        <span className="mt-1 block text-xs font-normal text-muted-foreground">
                          outstanding
                        </span>
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <Empty text="No matching balances" />
              )}
            </div>
            <div className="hidden md:block">
              <DataTable
                headers={[
                  "Product",
                  "Customer",
                  "Total",
                  "Paid",
                  "Outstanding",
                  "Payment status",
                  "Collection",
                  "Action",
                ]}
                empty="No matching balances"
              >
                {filtered.slice((page - 1) * 8, page * 8).map((s) => (
                  <tr key={s.id}>
                    <Cell className="max-w-[240px] whitespace-normal font-medium">
                      {s.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                    </Cell>
                    <Cell>{s.customer}</Cell>
                    <Cell>{money(s.total)}</Cell>
                    <Cell>{money(s.paid)}</Cell>
                    <Cell className="font-semibold tabular-nums">{money(s.total - s.paid)}</Cell>
                    <Cell>
                      <Badge>{s.paymentStatus}</Badge>
                    </Cell>
                    <Cell>
                      <Badge>{s.fulfillment}</Badge>
                    </Cell>
                    <Cell>
                      {s.total > s.paid && (
                        <Button variant="outline" size="sm" onClick={() => open(s.id)}>
                          Record
                        </Button>
                      )}
                    </Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
            <Pager total={filtered.length} page={page} setPage={setPage} />
          </>
        )}
      </Panel>
      {dialog && (
        <Dialog
          title="Record payment"
          description="Apply a payment to a sale or transfer account."
          onClose={() => setDialog(false)}
          footer={
            <Button
              type="button"
              className="rounded-full px-6"
              onClick={() => {
                const balance = due ? saleBalance(due) : dueTransfer ? transferBalance(dueTransfer) : 0;
                if (accountCustomer) {
                  if (Number(amount) <= 0) {
                    notify("Enter a positive payment amount");
                    return;
                  }
                } else if ((!due && !dueTransfer) || Number(amount) <= 0 || Number(amount) > balance) {
                  notify("Enter an amount within the remaining balance");
                  return;
                }
                void (accountCustomer
                  ? recordPayment(accountCustomer, Number(amount), method, due?.id)
                  : recordTransferPayment(dueTransfer!.id, Number(amount), method)
                ).then((saved) => {
                  if (saved) setDialog(false);
                });
              }}
            >
              Save payment
            </Button>
          }
        >
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Payment for</span>
              <Select
                className="w-full"
                label="Payment for"
                value={target}
                onChange={(v) => {
                  setTarget(v);
                  setAmount("");
                }}
                options={targetOptions}
              />
            </label>
            {accountCustomer && (
              <div className="rounded bg-muted p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span>{accountCustomer}</span>
                  <strong>{money(accountBalance(accountCustomer))}</strong>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Account balance · positive means amount due, negative means customer credit.
                </p>
              </div>
            )}
            {due && (
              <div className="rounded bg-muted p-4 text-sm">
                <div className="flex justify-between">
                  <span>{due.customer}</span>
                  <strong>{money(saleBalance(due))} due</strong>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Collection: {due.fulfillment}</p>
              </div>
            )}
            {dueTransfer && (
              <div className="rounded bg-muted p-4 text-sm">
                <div className="flex justify-between">
                  <span>Transfer payment</span>
                  <strong>{money(transferBalance(dueTransfer))} due</strong>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {transferRouteLabel(dueTransfer)}
                </p>
              </div>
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
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Customers({ createSignal = 0 }: { createSignal?: number } = {}) {
  const { customers, createCustomer, sales, payments, notify, branches } = useOmmarce();
  const { selectedLocation, productView } = useWorkspacePreferences();
  const branchOptions = branches.filter((branch) => branch.active).map((branch) => branch.name);
  const defaultCustomerBranch =
    selectedLocation === "All locations" ? defaultBranchName(branches) : selectedLocation;
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [dialog, setDialog] = useState<"add" | "detail" | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", location: "" });
  const [page, setPage] = useState(1);
  const own = (name: string) =>
    sales.filter(
      (sale) =>
        saleIsActive(sale) &&
        sale.customer === name &&
        (selectedLocation === "All locations" || sale.location === selectedLocation),
    );
  const locationCustomers = customers.filter(
    (customer) => selectedLocation === "All locations" || customer.location === selectedLocation,
  );
  const rows = locationCustomers.filter((c) =>
    `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  useEffect(() => {
    let createFromBrowse = false;
    try {
      createFromBrowse = readBrandedPreference(window.sessionStorage, "ommarce.browse-create-customer") === "1";
      if (createFromBrowse) window.sessionStorage.removeItem("ommarce.browse-create-customer");
    } catch {
      // Session storage can be unavailable in private or restricted previews.
    }
    if (createSignal > 0 || createFromBrowse) {
      setForm({ name: "", phone: "", email: "", location: defaultCustomerBranch });
      setDialog("add");
    }
  }, [createSignal, defaultCustomerBranch]);
  return (
    <>
      <PageHeader
        eyebrow="Relationships"
        title="Customers"
        description="View purchases, payments, and customer credit in one place."
        action={
          <Button
            variant="default"
            onClick={() => {
              setForm({ name: "", phone: "", email: "", location: defaultCustomerBranch });
              setDialog("add");
            }}
            className="md:rounded-full md:px-5 md:font-semibold md:shadow-sm"
          >
            <Plus />
            Add customer
          </Button>
        }
      />
      <MobilePageAction>
        <MobileHeaderSearch
          open={mobileSearchOpen}
          onOpenChange={setMobileSearchOpen}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search customers"
          ariaLabel="Search customers"
        />
      </MobilePageAction>
      <div className="ommarce-customer-metrics mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:hidden">
        <Metric
          label="Total customers"
          value={String(locationCustomers.length)}
          detail="Customer accounts"
        />
        <Metric
          label="With outstanding balance"
          value={String(
            locationCustomers.filter((c) => own(c.name).some((s) => s.total > s.paid)).length,
          )}
          detail="Follow-up needed"
        />
        <Metric
          label="Total customer purchases"
          value={money(
            sales
              .filter(
                (sale) => selectedLocation === "All locations" || sale.location === selectedLocation,
              )
              .reduce((n, s) => n + s.total, 0),
          )}
          detail="Recorded sales"
        />
      </div>
      <div className="mb-6 hidden flex-wrap items-center gap-x-8 gap-y-3 md:flex">
        {[
          {
            Icon: UsersRound,
            label: "Total customers",
            value: String(locationCustomers.length),
            detail: "Customer accounts",
          },
          {
            Icon: CircleAlert,
            label: "With outstanding balance",
            value: String(
              locationCustomers.filter((c) => own(c.name).some((s) => s.total > s.paid)).length,
            ),
            detail: "Follow-up needed",
          },
          {
            Icon: ShoppingBag,
            label: "Total customer purchases",
            value: money(
              sales
                .filter(
                  (sale) => selectedLocation === "All locations" || sale.location === selectedLocation,
                )
                .reduce((n, s) => n + s.total, 0),
            ),
            detail: "Recorded sales",
          },
        ].map(({ Icon, label, value, detail }) => (
          <div key={label} className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full text-primary">
              <Icon className="size-4.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] text-muted-foreground">{label}</p>
              <p className="break-words text-sm font-bold tabular-nums">{value}</p>
              <p className="truncate text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
        ))}
      </div>
      <section className="ommarce-customer-directory ommarce-panel min-w-0 overflow-hidden rounded-lg bg-card">
        <div className="hidden items-center gap-4 px-4 pb-3 pt-0 md:flex md:px-0">
          <label className="flex h-11 w-full items-center gap-3 rounded-xl border border-input bg-background px-3.5 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/20">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              aria-label="Search customers"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by customer, phone, or email"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Clear customer search"
                className="shrink-0 text-xs font-medium text-primary"
              >
                Clear
              </button>
            )}
          </label>
        </div>
        <div className="divide-y divide-border/60 md:hidden">
          {rows.length ? (
            rows.slice((page - 1) * 8, page * 8).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelected(c);
                  setDialog("detail");
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">
                    {c.phone} · {own(c.name).length} purchase{own(c.name).length === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold tabular-nums">
                    {money(own(c.name).reduce((n, s) => n + s.total - s.paid, 0))}
                  </span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    outstanding
                  </span>
                </span>
              </button>
            ))
          ) : (
            <Empty text="No customers match your search" />
          )}
        </div>
        <div className="hidden md:block">
          {rows.length ? productView === "table" ? (
            <DataTable headers={["Customer", "Contact", "Purchases", "Total spent", "Outstanding", "Branch"]}>
              {rows.slice((page - 1) * 8, page * 8).map((c) => {
                const customerSales = own(c.name);
                return (
                  <tr
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Open customer ${c.name}`}
                    onClick={() => {
                      setSelected(c);
                      setDialog("detail");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(c);
                        setDialog("detail");
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-muted/20 focus:outline-none focus-visible:bg-muted/30"
                  >
                    <Cell><span className="font-semibold">{c.name}</span></Cell>
                    <Cell>
                      <span>{c.phone}</span>
                      {c.email && <p className="mt-0.5 text-xs text-muted-foreground">{c.email}</p>}
                    </Cell>
                    <Cell>{customerSales.length}</Cell>
                    <Cell>{money(customerSales.reduce((n, s) => n + s.total, 0))}</Cell>
                    <Cell className="font-semibold">{money(customerSales.reduce((n, s) => n + s.total - s.paid, 0))}</Cell>
                    <Cell>{c.location}</Cell>
                  </tr>
                );
              })}
            </DataTable>
          ) : productView === "list" ? (
            <div className="divide-y divide-border/60">
              {rows.slice((page - 1) * 8, page * 8).map((c) => {
                const customerSales = own(c.name);
                return (
                  <button key={c.id} type="button" onClick={() => { setSelected(c); setDialog("detail"); }} className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-muted/20 md:px-0">
                    <div className="min-w-[14rem] flex-1">
                      <p className="truncate text-sm font-semibold">{c.name}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{c.phone}{c.email ? ` · ${c.email}` : ""}</p>
                    </div>
                    <span className="text-sm text-muted-foreground">{customerSales.length} purchase{customerSales.length === 1 ? "" : "s"}</span>
                    <span className="text-sm font-semibold tabular-nums">{money(customerSales.reduce((n, s) => n + s.total - s.paid, 0))} due</span>
                    <span className="max-w-40 truncate text-sm text-muted-foreground">{c.location}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-3 p-4 md:px-0 lg:grid-cols-2 2xl:grid-cols-3">
              {rows.slice((page - 1) * 8, page * 8).map((c) => {
                const customerSales = own(c.name);
                const spent = customerSales.reduce((n, s) => n + s.total, 0);
                const balance = customerSales.reduce((n, s) => n + s.total - s.paid, 0);
                return (
                  <button key={c.id} type="button" onClick={() => { setSelected(c); setDialog("detail"); }} className="flex min-h-40 flex-col justify-between gap-4 rounded-xl border border-border/60 bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-muted/20">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><p className="truncate text-base font-semibold">{c.name}</p><p className="mt-1 truncate text-sm text-muted-foreground">{c.phone}</p>{c.email && <p className="mt-0.5 truncate text-xs text-muted-foreground">{c.email}</p>}</div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </div>
                    <div className="flex items-end justify-between gap-3 pt-1">
                      <div><p className="text-xs text-muted-foreground">{customerSales.length} purchase{customerSales.length === 1 ? "" : "s"} · {c.location}</p><p className="mt-1 text-xs text-muted-foreground">Total spent {money(spent)}</p></div>
                      <p className="shrink-0 text-right"><span className="block text-xs text-muted-foreground">Outstanding</span><strong className="mt-1 block text-sm tabular-nums">{money(balance)}</strong></p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : <Empty text="No customers match your search" />}
        </div>
        <Pager total={rows.length} page={page} setPage={setPage} />
      </section>
      {dialog === "add" && (
        <Dialog
          title="Add customer"
          onClose={() => setDialog(null)}
          footer={
            <Button type="submit" form="customer-form" className="rounded-full px-6">
              Save customer
            </Button>
          }
        >
          <form
            id="customer-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!form.name.trim() || !form.phone.trim() || !form.location) return;
              if (
                customers.some(
                  (customer) =>
                    customer.phone.trim().toLowerCase() === form.phone.trim().toLowerCase(),
                )
              ) {
                notify("A customer with that phone already exists");
                return;
              }
              const saved = await createCustomer({
                name: form.name,
                phone: form.phone,
                email: form.email,
                location: form.location,
              });
              if (saved) setDialog(null);
            }}
            className="space-y-4"
          >
            <Field
              label="Full name"
              required
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
            />
            <Field
              label="Phone"
              required
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
            />
            <Field
              label="Email"
              type="email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />
            <label className="block space-y-1 text-sm">
              <span>Branch</span>
              <Select
                label="Branch"
                value={form.location}
                options={branchOptions}
                onChange={(v) => setForm({ ...form, location: v })}
                className="w-full"
              />
            </label>
          </form>
        </Dialog>
      )}
      {dialog === "detail" && selected && (
        <Dialog
          title={selected.name}
          description={`${selected.phone} · ${selected.email}`}
          onClose={() => setDialog(null)}
          wide
        >
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric
              label="Purchases"
              value={money(own(selected.name).reduce((n, s) => n + s.total, 0))}
            />
            <Metric
              label="Payments"
              value={money(
                payments
                  .filter(
                    (p) =>
                      p.customer === selected.name && !p.voidedAt,
                  )
                  .filter((p) => !p.voidedAt)
                  .reduce((n, p) => n + p.amount, 0),
              )}
            />
            <Metric
              label="Account balance"
              value={money(customerAccountBalance(own(selected.name), payments, selected.name))}
            />
          </div>
          <h3 className="mb-2 text-sm font-semibold">Transaction & credit history</h3>
          <div className="divide-y divide-border/60 md:hidden">
            {own(selected.name).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {s.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {s.location} · {s.paymentStatus}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums">{money(s.total)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {money(saleBalance(s))} due
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block">
            <DataTable headers={["Product", "Branch", "Total", "Paid", "Balance", "Status"]}>
              {own(selected.name).map((s) => (
                <tr key={s.id}>
                  <Cell className="max-w-[240px] whitespace-normal">
                    {s.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                  </Cell>
                  <Cell>{s.location}</Cell>
                  <Cell>{money(s.total)}</Cell>
                  <Cell>{money(s.paid)}</Cell>
                  <Cell>{money(saleBalance(s))}</Cell>
                  <Cell>
                    <Badge>{s.paymentStatus}</Badge>
                  </Cell>
                </tr>
              ))}
            </DataTable>
          </div>
          <h3 className="mb-2 mt-6 text-sm font-semibold">Payment history</h3>
          {payments
            .filter(
              (p) =>
                p.customer === selected.name,
            )
            .map((p) => (
              <div key={p.id} className="flex justify-between border-t border-border py-3 text-sm">
                <span>
                  {p.saleId ? "Sale payment" : p.transferId ? "Transfer payment" : "Account payment"} · {p.method} · {p.date}
                </span>
                <strong className={p.voidedAt ? "text-muted-foreground line-through" : undefined}>
                  {money(p.amount)}{p.voidedAt ? " · Reversed" : ""}
                </strong>
              </div>
            ))}
        </Dialog>
      )}
    </>
  );
}
export function Distribution({ createSignal = 0 }: { createSignal?: number } = {}) {
  const {
    products,
    transfers,
    setTransfers,
    setProducts,
    setMovements,
    notify,
    members,
    sales,
    branches,
    setBranches,
  } = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const { role: branchRole } = useAccess();
  const { transferBranches } = useOmmarce();
  const branchRecords = branches;
  const visibleBranchRecords = branchRecords.filter(
    (branch) => selectedLocation === "All locations" || branch.name === selectedLocation,
  );
  const activeBranchNames = branchRecords
    .filter((branch) => branch.active)
    .map((branch) => branch.name);
  const [dialog, setDialog] = useState<"new" | "detail" | null>(null);
  const [branchDialog, setBranchDialog] = useState<"new" | "detail" | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [branchName, setBranchName] = useState("");
  const [branchImages, setBranchImages] = useState<ProductImageDraft[]>([]);
  const [branchPreview, setBranchPreview] = useState<string | null>(null);
  const [savingBranch, setSavingBranch] = useState(false);
  const branchObjectUrls = useRef(new Set<string>());
  const branchImagePreviews = branchImages.map((draft) => draft.preview);
  useEffect(() => () => branchObjectUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  const clearBranchDraft = () => {
    branchObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    branchObjectUrls.current.clear();
    setBranchImages([]);
  };
  const chooseBranchImage = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    clearBranchDraft();
    const preview = URL.createObjectURL(file);
    branchObjectUrls.current.add(preview);
    setBranchImages([{ preview, file }]);
  };
  const closeBranchDialog = () => {
    clearBranchDraft();
    setSelectedBranch(null);
    setBranchPreview(null);
    setBranchDialog(null);
  };
  const openBranchDialog = (next: "new" | "detail", branch?: Branch) => {
    clearBranchDraft();
    setSelectedBranch(branch ?? null);
    setBranchName(branch?.name ?? "");
    setBranchImages(
      branch && next === "detail" ? (branch.imageUrls ?? []).map((preview) => ({ preview })) : [],
    );
    setBranchDialog(next);
  };
  const saveBranch = async () => {
    const name = branchName.trim();
    if (!name) {
      notify("Branch name is required");
      return;
    }
    if (
      branchRecords.some(
        (branch) =>
          branch.name.toLowerCase() === name.toLowerCase() && branch.id !== selectedBranch?.id,
      )
    ) {
      notify("That branch already exists");
      return;
    }
    setSavingBranch(true);
    const imageFiles = branchRole ? branchImages.flatMap((draft) => (draft.file ? [draft.file] : [])) : [];
    const existingImageUrls = branchImages
      .filter((draft) => !draft.file)
      .map((draft) => draft.preview);
    let imageUrls = existingImageUrls;
    let imageUploadFailed = false;
    let imageUploadConfigured = true;
    try {
      const upload = await uploadProductImages(imageFiles);
      imageUrls = [...existingImageUrls, ...upload.urls].slice(0, 1);
      imageUploadFailed = upload.failed > 0;
      imageUploadConfigured = upload.configured;
    } catch {
      imageUploadFailed = imageFiles.length > 0;
    }
    const branch: Branch = {
      id: selectedBranch?.id ?? `BR-${Date.now()}`,
      name,
      active: selectedBranch?.active ?? true,
      imageUrls,
    };
    setBranches((current) =>
      selectedBranch
        ? current.map((row) => (row.id === branch.id ? branch : row))
        : [branch, ...current],
    );
    setSavingBranch(false);
    setSelectedBranch(branch);
    setBranchDialog("detail");
    notify(
      imageUploadFailed
        ? imageUploadConfigured
          ? "Branch saved, but its image could not be uploaded."
          : "Branch saved. Configure Cloudinary to upload images."
        : selectedBranch
          ? "Branch updated"
          : "Branch created",
    );
  };
  const toggleBranch = (branch: Branch) => {
    const nextActive = !branch.active;
    setBranches((current) =>
      current.map((row) => (row.id === branch.id ? { ...row, active: nextActive } : row)),
    );
    notify(
      nextActive
        ? "Branch is available again"
        : "Branch turned off. Existing references will keep its name.",
    );
    closeBranchDialog();
  };
  const [selected, setSelected] = useState<Transfer | null>(null);
  const [statusDraft, setStatusDraft] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [to, setTo] = useState("");
  const [budget, setBudget] = useState("");
  const [transferPaid, setTransferPaid] = useState("0");
  const [transferPaymentMethod, setTransferPaymentMethod] = useState("Not paid");
  const [transferQuery, setTransferQuery] = useState("");
  const [transferVisibleCount, setTransferVisibleCount] = useState(8);
  const [chosenSource, setChosenSource] = useState(selectedLocation === "All locations" ? branches[0]?.name ?? "" : selectedLocation);
  useEffect(() => {
    if (selectedLocation !== "All locations") {
      setChosenSource(selectedLocation);
      return;
    }
    const available = activeBranchNames;
    if (!available.includes(chosenSource)) setChosenSource(available[0] ?? "");
  }, [activeBranchNames, chosenSource, selectedLocation]);
  const sourceBranch =
    selectedLocation === "All locations"
      ? chosenSource
      : selectedLocation;
  const destinationOptions = transferBranches
    .filter((branch) => branch.active && branch.name !== sourceBranch)
    .map((branch) => branch.name);
  useEffect(() => {
    if (destinationOptions.length && !destinationOptions.includes(to)) {
      setTo(destinationOptions[0] ?? "");
    }
  }, [destinationOptions, to]);
  const source = products.filter(
    (product) => product.location === sourceBranch && product.active !== false,
  );
  const filteredSource = source.filter((product) =>
    `${product.name} ${product.code} ${product.category}`
      .toLowerCase()
      .includes(transferQuery.toLowerCase().trim()),
  );
  const visibleSource = filteredSource.slice(0, transferVisibleCount);
  const availableIds = filteredSource
    .filter((product) => product.stock > 0)
    .map((product) => product.id);
  const allAvailableSelected =
    availableIds.length > 0 && availableIds.every((id) => selectedIds.includes(id));
  const selectedProducts = source.filter((product) => selectedIds.includes(product.id));
  const lines = selectedProducts.map((product) => ({
    product,
    quantity: Number(quantities[product.id] || 0),
    weight: Number(weights[product.id] || 0),
  }));
  const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
  const inventoryValue = lines.reduce((sum, line) => sum + line.quantity * line.product.buy, 0);
  const estimatedValue = lines.reduce(
    (sum, line) =>
      sum + line.quantity * line.product.price * (1 - line.product.discount / 100),
    0,
  );
  const transferBalance = Math.max(0, estimatedValue - Number(transferPaid || 0));
  const totalWeight = lines.reduce((sum, line) => sum + line.quantity * line.weight, 0);
  const openTransfer = () => {
    setSelectedIds([]);
    setQuantities(Object.fromEntries(source.map((product) => [product.id, "1"])));
    setWeights({});
    setBudget("");
    setTransferPaid("0");
    setTransferPaymentMethod("Not paid");
    setTransferQuery("");
    setTransferVisibleCount(8);
    setTo(destinationOptions[0] ?? "");
    setDialog("new");
  };
  useEffect(() => {
    let createTransferFromBrowse = false;
    let createBranchFromBrowse = false;
    try {
      createTransferFromBrowse =
        readBrandedPreference(window.sessionStorage, "ommarce.browse-create-transfer") === "1";
      createBranchFromBrowse = readBrandedPreference(window.sessionStorage, "ommarce.browse-create-branch") === "1";
      if (createTransferFromBrowse) window.sessionStorage.removeItem("ommarce.browse-create-transfer");
      if (createBranchFromBrowse) window.sessionStorage.removeItem("ommarce.browse-create-branch");
    } catch {
      // Session storage can be unavailable in private or restricted previews.
    }
    if (createTransferFromBrowse || (createSignal > 0 && !createBranchFromBrowse)) openTransfer();
    if (createBranchFromBrowse) openBranchDialog("new");
    // The signal intentionally opens the existing creation dialog from Browse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSignal]);
  const toggleProduct = (id: string, checked: boolean) =>
    setSelectedIds((current) =>
      checked ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  const toggleAllAvailable = () =>
    setSelectedIds((current) =>
      allAvailableSelected
        ? current.filter((id) => !availableIds.includes(id))
        : [...new Set([...current, ...availableIds])],
    );
  const transferStore = useOmmarce();
  const initiateTransfer = async () => {
    const paidAmount = Number(transferPaid);
    if (!selectedProducts.length) {
      notify(`Select at least one ${sourceBranch} product`);
      return;
    }
    if (!to || to === sourceBranch) {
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
    if (budget && Number(budget) < inventoryValue) {
      notify("Transfer budget is below the selected stock value");
      return;
    }
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > estimatedValue) {
      notify("Amount paid cannot exceed the estimated sale value");
      return;
    }
    if (paidAmount > 0 && transferPaymentMethod === "Not paid") {
      notify("Choose a payment method for the amount paid");
      return;
    }
    let remainingPaid = paidAmount;
    for (const line of lines) {
      const lineEstimatedValue = line.quantity * line.product.price * (1 - line.product.discount / 100);
      const linePaid = Math.min(lineEstimatedValue, remainingPaid);
      if (!await transferStore.createTransfer(line.product.id, line.quantity, to, sourceBranch, {
        transferValue: line.quantity * line.product.buy,
        estimatedValue: lineEstimatedValue,
        paid: linePaid,
        paymentMethod: linePaid > 0 ? transferPaymentMethod : undefined,
      })) return;
      remainingPaid -= linePaid;
    }
    setDialog(null);
  };
  const updateTransferStatus = async (nextStatus: string) => {
    if (!selected || nextStatus === selected.status) return;
    if (await transferStore.changeTransferStatus(selected.id,nextStatus)) setDialog(null);
  };
  const visibleTransfers = transfers.filter(
    (transfer) =>
      selectedLocation === "All locations" ||
      transfer.from === selectedLocation ||
      transfer.to === selectedLocation,
  );
  const openTransferDetails = (transfer: Transfer) => {
    setSelected(transfer);
    setStatusDraft(transfer.status);
    setDialog("detail");
  };
  return (
    <>
      <PageHeader
        eyebrow="Branches"
        title="Branches"
        description="Manage branches, branch images, and stock transfers."
        action={
          <div className="flex flex-wrap gap-2">
            {branchRole === "Super Admin" && <Button
              variant="outline"
              onClick={() => openBranchDialog("new")}
              className="rounded-full px-5"
            >
              <Plus />
              New branch
            </Button>}
            <Button onClick={openTransfer} className="rounded-full px-5">
              <ArrowRightLeft />
              Transfer products
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {visibleBranchRecords.map((branch, i) => {
          const l = branch.name;
          const ps = products.filter((p) => p.location === l && p.active !== false);
          return (
            <div
              key={branch.id}
              className="ommarce-branch-card rounded-2xl border border-border/60 p-5 transition-colors hover:border-border"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-primary">
                  {branch.name === "Main Branch" ? "MAIN BRANCH" : "OFFICIAL STORE"}
                </span>
                <Badge>{branch.active ? "Active" : "Not available"}</Badge>
              </div>
              <div className="mt-3 flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => branch.imageUrls?.[0] && setBranchPreview(branch.imageUrls[0])}
                  disabled={!branch.imageUrls?.[0]}
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted disabled:cursor-default"
                >
                  <ImageThumbnail src={branch.imageUrls?.[0]} alt={`${l} image`} />
                </button>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold">{l}</h2>
                  {!branch.active && (
                    <p className="mt-1 text-xs font-medium text-primary">
                      Not available for new activity
                    </p>
                  )}
                </div>
              </div>
              {branchRole !== "Admin" && <div className="mt-5 grid grid-cols-2 gap-4 pt-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Stock available</p>
                  <strong>{ps.reduce((n, p) => n + p.stock, 0)} units</strong>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Stock value</p>
                  <strong>{money(ps.reduce((n, p) => n + p.stock * p.buy, 0))}</strong>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Recent sales</p>
                  <strong>{sales.filter((s) => saleIsActive(s) && s.location === l).length}</strong>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Staff</p>
                  <strong>{members.filter((m) => m.location === l).length}</strong>
                </div>
              </div>
              }
            </div>
          );
        })}
      </div>
      <div className="mt-6">
        <Panel title="Stock transfers">
          <div className="divide-y divide-border/60 md:hidden">
            {visibleTransfers.length ? (
              visibleTransfers.map((transfer) => (
                <div key={transfer.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{transfer.product}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{transfer.date}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge>{transfer.status}</Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View transfer details"
                        onClick={() => openTransferDetails(transfer)}
                      >
                        <MoreHorizontal />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Quantity</p>
                      <p className="mt-1 font-semibold tabular-nums">{transfer.qty}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Route</p>
                      <p className="mt-1 break-words font-medium">
                        {transfer.from} → {transfer.to}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <Empty text="No stock transfers found" />
            )}
          </div>
          <div className="hidden md:block">
            <DataTable headers={["Product", "Quantity", "From", "To", "Status", "Date"]}>
              {visibleTransfers.map((transfer) => (
                <tr
                  key={transfer.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open transfer details for ${transfer.product}`}
                  onClick={() => openTransferDetails(transfer)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openTransferDetails(transfer);
                    }
                  }}
                  className="cursor-pointer transition-colors hover:bg-muted/20 focus:outline-none focus-visible:bg-muted/30"
                >
                  <Cell>{transfer.product}</Cell>
                  <Cell>{transfer.qty}</Cell>
                  <Cell>{transfer.from}</Cell>
                  <Cell>{transfer.to}</Cell>
                  <Cell>
                    <Badge>{transfer.status}</Badge>
                  </Cell>
                  <Cell className="text-muted-foreground">{transfer.date}</Cell>
                </tr>
              ))}
            </DataTable>
          </div>
        </Panel>
      </div>
      {branchDialog && (
        <Dialog
          title={branchDialog === "new" ? "New branch" : (selectedBranch?.name ?? "Branch")}
          description="Add a branch for products, staff, and stock activity."
          onClose={closeBranchDialog}
          wide
          footer={
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" loading={savingBranch} loadingText="Saving…" onClick={saveBranch}>
                Save branch
              </Button>
            </div>
          }
        >
          <div className="space-y-5">
            <Field
              label="Branch name"
              required
              value={branchName}
              onChange={setBranchName}
              placeholder="e.g. West End Store"
            />
            <ProductImagePicker
              label="Branch image"
              maxImages={1}
              multiple={false}
              images={branchImagePreviews}
              onSelect={chooseBranchImage}
              onRemove={() => clearBranchDraft()}
            />
            {selectedBranch && (
              <div className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 text-sm">
                <span className="text-muted-foreground">Status</span>
                <p className="mt-1 font-semibold">
                  {selectedBranch.active ? "Available for new activity" : "Not available"}
                </p>
              </div>
            )}
          </div>
        </Dialog>
      )}
      {branchPreview && (
        <Dialog title="Branch image preview" onClose={() => setBranchPreview(null)} compact>
          <img
            src={branchPreview}
            alt="Branch preview"
            className="max-h-[70vh] w-full rounded-xl object-contain"
          />
        </Dialog>
      )}
      {dialog === "new" && (
        <Dialog
          title="Transfer stock"
          onClose={() => setDialog(null)}
          advanced
          footer={
            <Button
              type="button"
              disabled={!selectedProducts.length}
              className="rounded-full px-6"
              onClick={initiateTransfer}
              loadingText="Transferring…"
            >
              <ArrowRightLeft />
              Initiate transfer{selectedProducts.length ? ` · ${selectedProducts.length}` : ""}
            </Button>
          }
        >
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Source
                </p>
                {branchRole === "Manager" ? <p className="mt-1 text-sm font-semibold">{sourceBranch}</p> : <Select value={sourceBranch} options={activeBranchNames} onChange={setChosenSource} />}
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {sourceBranch}
                </p>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Receiving branch</span>
                <Select
                  className="w-full"
                  value={to}
                  onChange={setTo}
                  options={destinationOptions}
                />
              </label>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Products to transfer</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select multiple products and set each quantity.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {selectedProducts.length} selected
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-full px-3 text-xs"
                    onClick={toggleAllAvailable}
                  >
                    {allAvailableSelected ? "Clear selection" : "Select all matching"}
                  </Button>
                </div>
              </div>
              <label className="mb-3 block">
                <span className="mb-1.5 block text-xs font-semibold">Find products</span>
                <span className="flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    aria-label="Search transfer products"
                    value={transferQuery}
                    onChange={(event) => setTransferQuery(event.target.value)}
                    placeholder="Search by product name or code"
                    className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />
                </span>
              </label>
              <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {visibleSource.length ? (
                  visibleSource.map((product) => {
                    const checked = selectedIds.includes(product.id);
                    const outOfStock = product.stock === 0;
                    return (
                      <div
                        key={product.id}
                        className={`rounded-xl border p-3 transition-colors ${checked ? "border-primary/60 bg-muted/20" : "border-border/60"}`}
                      >
                        <label className="flex min-w-0 items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={outOfStock}
                            onChange={(event) => toggleProduct(product.id, event.target.checked)}
                            className="mt-1 size-4 accent-primary"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {product.name}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-muted-foreground">
                              {product.code} · {product.stock.toLocaleString()} available · buy{" "}
                              {money(product.buy)} · sell {money(product.price)}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 text-[10px] font-semibold ${outOfStock ? "text-primary" : "text-muted-foreground"}`}
                          >
                            {outOfStock ? "Out of stock" : "Available"}
                          </span>
                        </label>
                        {checked && (
                          <div className="mt-3 grid gap-2 pl-7 sm:grid-cols-2">
                            <label className="block">
                              <span className="mb-1 block text-[10px] font-medium text-muted-foreground">
                                Quantity
                              </span>
                              <input
                                aria-label={`${product.name} transfer quantity`}
                                type="number"
                                min={1}
                                max={product.stock}
                                value={quantities[product.id] || "1"}
                                onChange={(event) =>
                                  setQuantities((current) => ({
                                    ...current,
                                    [product.id]: event.target.value,
                                  }))
                                }
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
                              />
                            </label>
                            <label className="block">
                              <span className="mb-1 block text-[10px] font-medium text-muted-foreground">
                                Weight / unit (kg)
                              </span>
                              <input
                                aria-label={`${product.name} weight per unit`}
                                type="number"
                                min={0}
                                step="0.01"
                                value={weights[product.id] || ""}
                                onChange={(event) =>
                                  setWeights((current) => ({
                                    ...current,
                                    [product.id]: event.target.value,
                                  }))
                                }
                                placeholder="Optional"
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
                              />
                            </label>
                            <p
                              className={cn(
                                "text-[11px] text-muted-foreground sm:col-span-2",
                                Number(quantities[product.id] || 1) > product.stock &&
                                  "text-primary",
                              )}
                            >
                              Remaining after transfer:{" "}
                              <span className="font-semibold">
                                {Math.max(
                                  0,
                                  product.stock - Number(quantities[product.id] || 1),
                                ).toLocaleString()}{" "}
                                units
                              </span>
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                    No products from the selected branch match “{transferQuery}”.
                  </p>
                )}
              </div>
              {visibleSource.length < filteredSource.length && (
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setTransferVisibleCount((current) =>
                        Math.min(current + 8, filteredSource.length),
                      )
                    }
                    className="h-8 rounded-full px-3 text-xs font-semibold text-primary hover:bg-transparent hover:text-primary/80"
                  >
                    Load more products
                  </Button>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-muted/20 px-3 py-2.5">
                <p className="text-[10px] text-muted-foreground">Units</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {totalUnits.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-muted/20 px-3 py-2.5">
                <p className="text-[10px] text-muted-foreground">Stock value</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">{money(inventoryValue)}</p>
              </div>
              <div className="rounded-xl bg-muted/20 px-3 py-2.5">
                <p className="text-[10px] text-muted-foreground">Estimated load</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {totalWeight ? `${totalWeight.toLocaleString()} kg` : "Add weights"}
                </p>
              </div>
            </div>
            <Field
              label="Transfer budget (UGX, optional)"
              type="number"
              min={0}
              value={budget}
              onChange={setBudget}
            />
            {budget && Number(budget) < inventoryValue && (
              <p className="text-xs font-medium text-primary">
                Budget is below the selected stock value.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label="Amount paid (UGX)"
                type="number"
                min={0}
                max={estimatedValue}
                value={transferPaid}
                onChange={setTransferPaid}
              />
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
                <Select
                  className="h-10 w-full"
                  label="Payment method"
                  value={transferPaymentMethod}
                  onChange={setTransferPaymentMethod}
                  options={transferPaymentMethods}
                />
              </label>
            </div>
            <div className="rounded-xl bg-muted/20 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Estimated sale value</span>
                <strong className="tabular-nums">{money(estimatedValue)}</strong>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Outstanding after payment</span>
                <strong className="tabular-nums">{money(transferBalance)}</strong>
              </div>
            </div>
          </div>
        </Dialog>
      )}
      {dialog === "detail" && selected && (
        <Dialog title="Transfer details" onClose={() => setDialog(null)}>
          <div className="space-y-3 text-sm">
            <p>
              <strong>
                {selected.qty} × {selected.product}
              </strong>
            </p>
            <p>
              {selected.from} → {selected.to}
            </p>
            <p>Created {selected.date}</p>
            <Badge>{selected.status}</Badge>
          </div>
          <div className="mt-6 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Update status</span>
              <Select
                className="w-full"
                value={statusDraft || selected.status}
                onChange={setStatusDraft}
                options={
                  selected.status === "Pending"
                    ? ["Pending", "In Transit", "Cancelled"]
                    : selected.status === "In Transit"
                      ? ["In Transit", "Received", "Cancelled"]
                      : [selected.status]
                }
              />
            </label>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                disabled={!statusDraft || statusDraft === selected.status}
                onClick={() => updateTransferStatus(statusDraft)}
                loadingText="Saving…"
              >
                Save status
              </Button>
              {selected.status === "Pending" && (
                <Button variant="outline" loadingText="Updating…" onClick={() => updateTransferStatus("In Transit")}>
                  Mark in transit
                </Button>
              )}
              {selected.status === "In Transit" && (
                <Button variant="outline" loadingText="Updating…" onClick={() => updateTransferStatus("Received")}>
                  Mark received
                </Button>
              )}
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
