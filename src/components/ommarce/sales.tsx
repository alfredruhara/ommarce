import { useEffect, useMemo, useState } from "react";
import { Banknote, ChevronRight, CircleAlert, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access-context";
import { useAuth } from "@/lib/auth-context";
import { useOmmarce } from "@/lib/ommarce-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { readBrandedPreference } from "@/lib/branding-storage";
import { collectionStatus, money, saleBalance, saleIsActive, userDisplayName, type Sale } from "@/lib/ommarce-data";
import {
  DateFilter,
  allDates,
  formatRecordDate,
  matchesDateFilter,
  recordDate,
  type DateFilterValue,
} from "./date-filter";
import {
  Badge,
  Cell,
  DataTable,
  Dialog,
  Empty,
  Field,
  MoneyValue,
  Panel,
  SearchField,
  Select,
  MobilePageAction,
  MobileHeaderSearch,
  QuantityStepper,
} from "./shared";

type SaleFilter = "All payments" | "Unpaid" | "Partially Paid" | "Paid";
type CollectionFilter = "All collection" | "Collected" | "Partially Collected" | "Not Collected";
type SaleStatusFilter = "Active sales" | "Cancelled sales" | "All sales";

const sellingPrice = (product: { price: number; discount: number }) =>
  product.price * (1 - product.discount / 100);

export function Sales({
  startWith,
  createSignal = 0,
}: { startWith?: "create" | undefined; createSignal?: number } = {}) {
  const { sales, products, customers, payments, notify, branches, createSale, cancelSale } =
    useOmmarce();
  const { role } = useAccess();
  const { user } = useAuth();
  const canSeeFinancials = role === "Super Admin" || role === "Admin";
  const { selectedLocation, productView } = useWorkspacePreferences();
  const [saleStatusFilter, setSaleStatusFilter] = useState<SaleStatusFilter>("Active sales");
  const [paymentFilter, setPaymentFilter] = useState<SaleFilter>("All payments");
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>("All collection");
  const [dates, setDates] = useState<DateFilterValue>(allDates);
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [visible, setVisible] = useState(8);
  const [dialog, setDialog] = useState<"new" | "detail" | null>(
    startWith === "create" ? "new" : null,
  );
  const [selected, setSelected] = useState<Sale | null>(null);
  const [customer, setCustomer] = useState(customers[0]?.name || "");
  const [cart, setCart] = useState<{ productId: string; qty: number }[]>([]);
  const [productId, setProductId] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("Mobile Money");
  const [fulfillment, setFulfillment] = useState("Not Collected");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  const branchRecords = branches;
  const branchOptions = useMemo(
    () => [
      ...new Set([
        ...branchRecords
          .filter(
            (branch) =>
              branch.active &&
              (selectedLocation === "All locations" || branch.name === selectedLocation),
          )
          .map((branch) => branch.name),
      ]),
    ],
    [branchRecords, selectedLocation],
  );
  const defaultSaleLocation =
    selectedLocation === "All locations" ? branchOptions[0] || "" : selectedLocation;
  const scopedSales = sales.filter(
    (sale) => selectedLocation === "All locations" || sale.location === selectedLocation,
  );
  const activeScopedSales = scopedSales.filter(saleIsActive);
  const statusSales = scopedSales.filter((sale) =>
    saleStatusFilter === "All sales"
      ? true
      : saleStatusFilter === "Cancelled sales"
        ? sale.status === "Cancelled"
        : saleIsActive(sale),
  );
  const scopedCustomers = customers.filter(
    (customer) =>
      selectedLocation === "All locations" ||
      scopedSales.some((sale) => sale.customer === customer.name),
  );
  const rows = statusSales
    .filter((sale) => paymentFilter === "All payments" || sale.paymentStatus === paymentFilter)
    .filter(
      (sale) => collectionFilter === "All collection" || sale.fulfillment === collectionFilter,
    );
  const searchedRows = rows
    .filter((sale) => matchesDateFilter(sale.createdAt, dates))
    .filter((sale) =>
      `${sale.customer} ${sale.location} ${sale.items.map((item) => item.name).join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) => recordDate(b.createdAt).getTime() - recordDate(a.createdAt).getTime());

  useEffect(() => {
    setVisible(8);
  }, [saleStatusFilter, paymentFilter, collectionFilter, dates, search, selectedLocation]);

  const availableProducts = products.filter(
    (product) => product.active !== false && product.stock > 0 && product.location === location,
  );
  const productOptions = availableProducts.filter((product) =>
    `${product.name} ${product.code} ${product.category}`
      .toLowerCase()
      .includes(productQuery.toLowerCase()),
  );
  const subtotal = cart.reduce((sum, item) => {
    const product = products.find((row) => row.id === item.productId);
    return sum + (product ? sellingPrice(product) * item.qty : 0);
  }, 0);
  const total = Math.max(0, subtotal * (1 - Math.min(100, Math.max(0, Number(discount))) / 100));

  useEffect(() => {
    if (!scopedCustomers.some((item) => item.name === customer))
      setCustomer(scopedCustomers[0]?.name || "");
    if (!branchOptions.includes(location)) setLocation(branchOptions[0] || "");
  }, [customer, location, branchOptions, scopedCustomers]);

  const resetSale = () => {
    setCustomer(scopedCustomers[0]?.name || "");
    setCart([]);
    setProductId("");
    setProductQuery("");
    setDiscount("0");
    setPaid("0");
    setMethod("Mobile Money");
    setFulfillment("Not Collected");
    setLocation(defaultSaleLocation);
  };
  useEffect(() => {
    let createFromOverview = false;
    try {
      createFromOverview = readBrandedPreference(window.sessionStorage, "ommarce.browse-create-sale") === "1";
      if (createFromOverview) window.sessionStorage.removeItem("ommarce.browse-create-sale");
    } catch {
      // Session storage can be unavailable in private or restricted contexts.
    }
    if (createSignal > 0 || createFromOverview) {
      resetSale();
      setDialog("new");
    }
    // The signal intentionally opens the existing sale dialog from Browse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSignal]);
  const addToCart = () => {
    const product = products.find((row) => row.id === productId);
    if (
      !product ||
      product.active === false ||
      product.location !== location ||
      product.stock < 1
    ) {
      notify("Select an available product");
      return;
    }
    setCart((items) =>
      items.some((item) => item.productId === productId)
        ? items.map((item) =>
            item.productId === productId
              ? { ...item, qty: Math.min(product.stock, item.qty + 1) }
              : item,
          )
        : [...items, { productId, qty: 1 }],
    );
    setProductId("");
    setProductQuery("");
  };
  const complete = async () => {
    if (saving) return;
    if (!customer) {
      notify("Choose a customer");
      return;
    }
    if (!cart.length) {
      notify("Add at least one product");
      return;
    }
    if (Number(paid) < 0 || Number(paid) > total) {
      notify("Initial payment must be between zero and the total");
      return;
    }
    const invalid = cart.some((item) => {
      const product = products.find((row) => row.id === item.productId);
      return !product || product.active === false || item.qty < 1 || item.qty > product.stock;
    });
    if (invalid) {
      notify("Check the available stock for each product");
      return;
    }
    const lineDiscount = 1 - Math.min(100, Math.max(0, Number(discount))) / 100;
    const items = cart.map((item) => {
      const product = products.find((row) => row.id === item.productId);
      return {
        productId: item.productId,
        name: product?.name || "",
        qty: item.qty,
        price: sellingPrice(product || { price: 0, discount: 0 }) * lineDiscount,
      };
    });
    const amount = Number(paid);
    setSaving(true);
    try {
      const saleId = await createSale({
        customer,
        items,
        amountPaid: amount,
        method,
        location,
        staff: userDisplayName(user),
      });
      if (!saleId) return;
      setDialog(null);
      resetSale();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <MobilePageAction>
        <MobileHeaderSearch
          open={mobileSearchOpen}
          onOpenChange={setMobileSearchOpen}
          value={search}
          onChange={(value) => {
            setSearch(value);
          }}
          placeholder="Search sales"
          ariaLabel="Search sales"
        />
      </MobilePageAction>
      <div className="mb-6 hidden grid-cols-3 gap-6 md:grid">
        {[
          {
            Icon: ShoppingBag,
            label: "Active sales",
            value: String(activeScopedSales.length),
            detail: "Recorded transactions",
          },
          canSeeFinancials
            ? {
                Icon: Banknote,
                label: "Sales value",
                value: money(activeScopedSales.reduce((total, sale) => total + sale.total, 0)),
                detail: selectedLocation === "All locations" ? "Across all branches" : selectedLocation,
              }
            : {
                Icon: Banknote,
                label: "Paid sales",
                value: String(activeScopedSales.filter((sale) => saleBalance(sale) <= 0).length),
                detail: "Settled transactions",
              },
          canSeeFinancials
            ? {
                Icon: CircleAlert,
                label: "Outstanding balance",
                value: money(activeScopedSales.reduce((total, sale) => total + saleBalance(sale), 0)),
                detail: "Balance to collect",
              }
            : {
                Icon: CircleAlert,
                label: "Open balances",
                value: String(activeScopedSales.filter((sale) => saleBalance(sale) > 0).length),
                detail: "Follow-up needed",
              },
        ].map(({ Icon, label, value, detail }) => (
          <div
            key={label}
            className="grid min-w-0 grid-cols-[40px_minmax(0,1fr)] items-center gap-3"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-transparent text-primary">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="break-words text-sm font-bold tabular-nums">
                <MoneyValue value={value} />
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
        ))}
      </div>
      <Panel
        title="All sales"
        className="ommarce-sales-panel bg-transparent"
        aside={
          <span className="text-xs text-muted-foreground">
            {searchedRows.length} matching transactions
            {selectedLocation !== "All locations" ? ` · ${selectedLocation}` : ""}
          </span>
        }
      >
        <div className="grid grid-cols-3 gap-2 border-b border-border p-4 md:flex md:flex-wrap md:items-center md:justify-between md:gap-2 md:border-b-0 md:px-0 md:py-3 xl:flex-nowrap">
          <div className="hidden md:block md:min-w-[220px] md:flex-1">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search sales"
              desktopWide
              className="h-10 rounded-full px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/20"
            />
          </div>
          <Select
            label="Sale status"
            value={saleStatusFilter}
            onChange={(value) => setSaleStatusFilter(value as SaleStatusFilter)}
            options={["Active sales", "Cancelled sales", "All sales"]}
            className="w-full rounded-full px-2 text-xs md:w-auto md:min-w-[125px]"
          />
          <Select
            label="Payment status"
            value={paymentFilter}
            onChange={(value) => setPaymentFilter(value as SaleFilter)}
            options={["All payments", "Unpaid", "Partially Paid", "Paid"]}
            className="w-full rounded-full px-2 text-xs md:w-auto md:min-w-[130px]"
          />
          <Select
            label="Collection status"
            value={collectionFilter}
            onChange={(value) => setCollectionFilter(value as CollectionFilter)}
            options={["All collection", "Collected", "Partially Collected", "Not Collected"]}
            className="w-full rounded-full px-2 text-xs md:w-auto md:min-w-[150px]"
          />
          <DateFilter
            value={dates}
            onChange={setDates}
            className="h-10 w-full justify-center rounded-full px-2 md:w-auto md:min-w-[120px]"
          />
        </div>
        <div className="md:hidden">
          <MobileSaleList
            rows={searchedRows.slice(0, visible)}
            onSelect={(sale) => {
              setSelected(sale);
              setDialog("detail");
            }}
          />
        </div>
        <div className="hidden md:block">
          {searchedRows.length ? (
            productView === "table" ? (
              <DataTable
                headers={[
                  "Date",
                  "Product",
                  "Customer",
                  "Branch",
                  "Qty",
                  "Payment status",
                  "Collection",
                  ...(canSeeFinancials ? ["Total", "Paid", "Balance"] : []),
                ]}
              >
                {searchedRows.slice(0, visible).map((sale) => (
                  <tr
                    key={sale.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Open sale from ${formatRecordDate(sale.createdAt)}`}
                    onClick={() => {
                      setSelected(sale);
                      setDialog("detail");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(sale);
                        setDialog("detail");
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-muted/20 focus:outline-none focus-visible:bg-muted/30"
                  >
                    <Cell className="text-muted-foreground">
                      {formatRecordDate(sale.createdAt)}
                    </Cell>
                    <Cell className="max-w-[240px] whitespace-normal font-medium">
                      {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
                    </Cell>
                    <Cell>{sale.customer}</Cell>
                    <Cell>{sale.location}</Cell>
                    <Cell>{sale.items.reduce((sum, item) => sum + item.qty, 0)}</Cell>
                    <Cell>
                      <Badge>
                        {sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}
                      </Badge>
                    </Cell>
                    <Cell>
                      <Badge>{sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment}</Badge>
                    </Cell>
                    {canSeeFinancials && (
                      <>
                        <Cell className="font-semibold tabular-nums">{money(sale.total)}</Cell>
                        <Cell className="tabular-nums">{money(sale.paid)}</Cell>
                        <Cell className="font-medium tabular-nums">{money(saleBalance(sale))}</Cell>
                      </>
                    )}
                  </tr>
                ))}
              </DataTable>
            ) : productView === "list" ? (
              <div className="divide-y divide-border/60 rounded-xl border border-border/60">
                {searchedRows.slice(0, visible).map((sale) => (
                  <DesktopSaleListItem
                    key={sale.id}
                    sale={sale}
                    canSeeFinancials={canSeeFinancials}
                    onSelect={() => {
                      setSelected(sale);
                      setDialog("detail");
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-3 p-4 md:px-0 lg:grid-cols-2 2xl:grid-cols-3">
                {searchedRows.slice(0, visible).map((sale) => (
                  <DesktopSaleCard
                    key={sale.id}
                    sale={sale}
                    canSeeFinancials={canSeeFinancials}
                    onSelect={() => {
                      setSelected(sale);
                      setDialog("detail");
                    }}
                  />
                ))}
              </div>
            )
          ) : (
            <Empty text="No sales match your filters" />
          )}
        </div>
        <div className="flex flex-col items-center gap-2 border-t border-border px-5 py-4 text-xs text-muted-foreground">
          <span>
            Showing {searchedRows.length ? Math.min(visible, searchedRows.length) : 0} of{" "}
            {searchedRows.length} sales
          </span>
          {visible < searchedRows.length && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisible((current) => Math.min(current + 8, searchedRows.length))}
              className="rounded-full px-4 text-xs font-semibold"
            >
              Load more sales
            </Button>
          )}
        </div>
      </Panel>

      {dialog === "new" && (
        <Dialog
          title="New sale"
          description="Add items, take an initial payment, and set collection status."
          onClose={() => setDialog(null)}
          wide
          footer={
            <Button
              type="button"
              onClick={() => void complete()}
              loading={saving}
              loadingText="Recording…"
              className="rounded-full px-6"
            >
              <ShoppingBag />
              Complete sale
            </Button>
          }
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-xs font-semibold">Customer</span>
                <Select
                  className="w-full"
                  value={customer}
                  onChange={setCustomer}
                  options={scopedCustomers.map((item) => item.name)}
                />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold">Branch</span>
                <Select
                  className="w-full"
                  value={location}
                  onChange={(value) => {
                    setLocation(value);
                    setCart([]);
                    setProductId("");
                    setProductQuery("");
                  }}
                  options={branchOptions}
                />
              </label>
            </div>
            <div className="border-t border-border pt-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">Products</p>
                <span className="text-xs text-muted-foreground">
                  {cart.length} line{cart.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <SearchField
                  value={productQuery}
                  onChange={setProductQuery}
                  placeholder="Search product or code"
                />
                <select
                  aria-label="Choose product"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  className="h-9 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">Choose a product</option>
                  {productOptions.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} · {money(sellingPrice(product))} · {product.stock} available
                    </option>
                  ))}
                </select>
                <Button variant="outline" onClick={addToCart}>
                  <Plus />
                  Add
                </Button>
              </div>
              <div className="mt-3 divide-y divide-border">
                {cart.map((item) => {
                  const product = products.find((row) => row.id === item.productId);
                  if (!product) return null;
                  return (
                    <div key={item.productId} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{product.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {money(sellingPrice(product))} each · {product.stock} available
                        </p>
                      </div>
                      <QuantityStepper
                        label="Quantity"
                        value={item.qty}
                        min={0}
                        max={product.stock}
                        onChange={(value) =>
                          setCart((all) =>
                            all.map((row) =>
                              row.productId === item.productId
                                ? {
                                    ...row,
                                    qty: Math.min(product.stock, Math.max(0, Number(value) || 0)),
                                  }
                                : row,
                            ),
                          )
                        }
                        className="w-[152px] shrink-0"
                      />
                      <span className="w-24 text-right text-sm font-semibold">
                        {money(item.qty * sellingPrice(product))}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${product.name}`}
                        onClick={() =>
                          setCart((all) => all.filter((row) => row.productId !== item.productId))
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  );
                })}
                {!cart.length && <Empty text="Search and add a product to start this sale" />}
              </div>
            </div>
            <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <Field
                label="Discount (%)"
                type="number"
                min={0}
                max={100}
                value={discount}
                onChange={setDiscount}
              />
              <div className="rounded bg-muted p-3 text-right">
                <span className="text-xs text-muted-foreground">Total due</span>
                <p className="text-xl font-semibold tabular-nums">{money(total)}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">Subtotal {money(subtotal)}</p>
              </div>
              <Field
                label="Initial payment (UGX)"
                type="number"
                min={0}
                value={paid}
                onChange={setPaid}
              />
              <label>
                <span className="mb-1.5 block text-xs font-semibold">Payment method</span>
                <Select
                  className="w-full"
                  value={method}
                  onChange={setMethod}
                  options={["Mobile Money", "Cash", "Bank Transfer", "Card"]}
                />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-semibold">Collection status</span>
                <Select
                  className="w-full"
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
              <div className="flex items-end justify-between text-sm">
                <span className="text-muted-foreground">Remaining balance</span>
                <strong>{money(Math.max(0, total - Number(paid)))}</strong>
              </div>
            </div>
          </div>
        </Dialog>
      )}
      {dialog === "detail" && selected && (
        <Dialog
          title="Sale details"
          description={`${selected.customer} · ${selected.date}`}
          onClose={() => setDialog(null)}
          wide
        >
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            {[
              ...(canSeeFinancials
                ? [
                    ["Total", money(selected.total)],
                    ["Amount paid", money(selected.paid)],
                    [
                      "Balance",
                      money(selected.status === "Cancelled" ? 0 : selected.total - selected.paid),
                    ],
                  ]
                : []),
              ["Payment", selected.status === "Cancelled" ? "Cancelled" : selected.paymentStatus],
              ["Collection", selected.fulfillment],
              ["Branch", selected.location],
              ["Recorded by", selected.staff],
              ...(selected.status === "Cancelled" ? [["Status", "Cancelled"]] : []),
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <h3 className="mb-2 mt-7 text-sm font-semibold">Products</h3>
          {selected.items.map((item) => (
            <div
              key={item.productId}
              className="flex justify-between border-t border-border py-3 text-sm"
            >
              <span>
                {item.name} × {item.qty}
                {products.find((product) => product.id === item.productId)?.active === false && (
                  <span className="ml-1 text-xs font-semibold text-primary">· Not available</span>
                )}
              </span>
              <strong>{money(item.qty * item.price)}</strong>
            </div>
          ))}
          {canSeeFinancials && (
            <>
              <h3 className="mb-2 mt-5 text-sm font-semibold">Payments</h3>
              {payments
                .filter((payment) => payment.saleId === selected.id)
                .map((payment) => (
                  <div
                    key={payment.id}
                    className="flex justify-between border-t border-border py-3 text-sm"
                  >
                    <span>
                      {payment.method} · {payment.date}
                      {payment.voidedAt ? " · Reversed" : ""}
                    </span>
                    <strong
                      className={
                        payment.voidedAt ? "text-muted-foreground line-through" : undefined
                      }
                    >
                      {money(payment.amount)}
                    </strong>
                  </div>
                ))}
              {!payments.some((payment) => payment.saleId === selected.id) && (
                <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
              )}
              {selected.status !== "Cancelled" && selected.total > selected.paid && (
                <p className="mt-4 text-xs text-muted-foreground">
                  Record additional payments from Payments & Debts.
                </p>
              )}
            </>
          )}
          {role === "Super Admin" && selected.status !== "Cancelled" && (
            <div className="mt-6 flex justify-center">
              <Button
                type="button"
                variant="destructive"
                loadingText="Cancelling…"
                onClick={async () => {
                  if (!window.confirm("Cancel this sale and reverse its stock and payments?"))
                    return;
                  if (await cancelSale(selected.id)) {
                    setSelected(null);
                    setDialog(null);
                  }
                }}
              >
                Cancel sale
              </Button>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

function DesktopSaleCard({
  sale,
  canSeeFinancials,
  onSelect,
}: {
  sale: Sale;
  canSeeFinancials: boolean;
  onSelect: () => void;
}) {
  const quantity = sale.items.reduce((sum, item) => sum + item.qty, 0);
  const paymentStatus = sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus;
  const fulfillment = sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`View sale for ${sale.customer}, ${formatRecordDate(sale.createdAt)}`}
      className="group flex min-h-48 w-full flex-col justify-between gap-4 rounded-xl border border-border/60 bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{formatRecordDate(sale.createdAt)}</p>
          <p className="mt-1 truncate text-sm font-semibold">{sale.location}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Badge>{paymentStatus}</Badge>
          <Badge>{fulfillment}</Badge>
        </div>
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-semibold">
          {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {sale.customer} · {quantity} item{quantity === 1 ? "" : "s"}
        </p>
      </div>
      <div className="flex items-end justify-between gap-3 border-t border-border/60 pt-3">
        {canSeeFinancials ? (
          <div>
            <p className="text-[11px] text-muted-foreground">Sale total</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums">{money(sale.total)}</p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Sale details</span>
        )}
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
          View <ChevronRight className="size-3.5" />
        </span>
      </div>
    </button>
  );
}

function DesktopSaleListItem({
  sale,
  canSeeFinancials,
  onSelect,
}: {
  sale: Sale;
  canSeeFinancials: boolean;
  onSelect: () => void;
}) {
  const quantity = sale.items.reduce((sum, item) => sum + item.qty, 0);
  const paymentStatus = sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus;
  const fulfillment = sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`View sale for ${sale.customer}, ${formatRecordDate(sale.createdAt)}`}
      className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 text-left transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="min-w-[14rem] flex-1">
        <p className="truncate text-sm font-semibold">
          {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {sale.customer} · {sale.location} · {formatRecordDate(sale.createdAt)} · {quantity} item
          {quantity === 1 ? "" : "s"}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge>{paymentStatus}</Badge>
        <Badge>{fulfillment}</Badge>
      </div>
      {canSeeFinancials && (
        <div className="min-w-24 text-right">
          <p className="text-sm font-semibold tabular-nums">{money(sale.total)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{money(saleBalance(sale))} due</p>
        </div>
      )}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

function SalesByBranch({ sales }: { sales: Sale[] }) {
  const points = [...new Set(sales.map((sale) => sale.location))].map((location) => {
    const rows = sales.filter((sale) => sale.location === location);
    return {
      location,
      count: rows.length,
      total: rows.reduce((sum, sale) => sum + sale.total, 0),
      paid: rows.reduce((sum, sale) => sum + sale.paid, 0),
      balance: rows.reduce((sum, sale) => sum + saleBalance(sale), 0),
    };
  });
  return (
    <div className="mt-6">
      <Panel
        title="Sales by branch"
        aside={<span className="text-xs text-muted-foreground">Compare performance by branch</span>}
      >
        <div className="space-y-2 p-4 md:hidden">
          {points.length ? (
            points.map((point) => (
              <div key={point.location} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{point.location}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {point.count} transaction{point.count === 1 ? "" : "s"}
                  </p>
                </div>
                <p className="shrink-0 text-right text-sm font-semibold tabular-nums">
                  {money(point.total)}
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {money(point.balance)} due
                  </span>
                </p>
              </div>
            ))
          ) : (
            <Empty text="No sales branches yet" />
          )}
        </div>
        <div className="hidden md:block">
          <DataTable
            headers={["Sales branch", "Transactions", "Sales value", "Collected", "Outstanding"]}
            empty="No sales branches yet"
          >
            {points.length
              ? points.map((point) => (
                  <tr key={point.location}>
                    <Cell className="font-semibold">{point.location}</Cell>
                    <Cell>{point.count}</Cell>
                    <Cell className="font-semibold tabular-nums">{money(point.total)}</Cell>
                    <Cell className="tabular-nums">{money(point.paid)}</Cell>
                    <Cell className="font-semibold tabular-nums">{money(point.balance)}</Cell>
                  </tr>
                ))
              : null}
          </DataTable>
        </div>
      </Panel>
    </div>
  );
}

function MobileSaleList({ rows, onSelect }: { rows: Sale[]; onSelect: (sale: Sale) => void }) {
  if (!rows.length) return <Empty text="No sales match your filters" />;
  return (
    <div className="divide-y divide-border/60">
      {rows.map((sale) => (
        <button
          key={sale.id}
          type="button"
          onClick={() => onSelect(sale)}
          className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {formatRecordDate(sale.createdAt)}
            </span>
            <div className="flex items-center gap-1.5">
              <Badge>{sale.status === "Cancelled" ? "Cancelled" : sale.paymentStatus}</Badge>
              <Badge>{sale.status === "Cancelled" ? "Cancelled" : sale.fulfillment}</Badge>
            </div>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {sale.items.map((item) => `${item.name} × ${item.qty}`).join(", ")}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {sale.location} · {sale.items.reduce((sum, item) => sum + item.qty, 0)} item
                {sale.items.reduce((sum, item) => sum + item.qty, 0) === 1 ? "" : "s"} ·{" "}
                {sale.customer}
              </p>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
