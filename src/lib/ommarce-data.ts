export type Product = {
  id: string;
  createdAt?: string;
  name: string;
  code: string;
  category: string;
  stock: number;
  buy: number;
  price: number;
  discount: number;
  location: string;
  threshold: number;
  active?: boolean;
  imageUrls?: string[];
};

export function productMetaLabel(product: Pick<Product, "code" | "category">) {
  const category = product.category?.trim();
  return [product.code, category && category.toLowerCase() !== "uncategorized" ? category : ""]
    .filter(Boolean)
    .join(" · ");
}

export type Sale = {
  id: string;
  createdAt?: string;
  status?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  customer: string;
  items: { productId: string; name: string; qty: number; price: number }[];
  total: number;
  paid: number;
  paymentStatus: string;
  fulfillment: string;
  location: string;
  staff: string;
  date: string;
  paymentDate?: string;
  paymentReference?: string;
  deliveryAddress?: string;
  notes?: string;
};

export type Payment = {
  id: string;
  createdAt?: string;
  saleId?: string;
  transferId?: string;
  voidedAt?: string;
  voidedReason?: string;
  customer: string;
  amount: number;
  method: string;
  date: string;
};

export type Customer = {
  id: string;
  createdAt?: string;
  name: string;
  phone: string;
  email: string;
  location: string;
};

export type Transfer = {
  id: string;
  createdAt?: string;
  product: string;
  qty: number;
  from: string;
  to: string;
  status: string;
  date: string;
  transferValue?: number;
  estimatedValue?: number;
  paid?: number;
  paymentMethod?: string;
  expectedClearanceDate?: string;
};

export type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  location: string;
  active: boolean;
};

export type Movement = {
  productId?: string;
  sourceBranch?: string;
  destinationBranch?: string;
  referenceId?: string;
  stockBefore?: number;
  stockAfter?: number;
  id: string;
  createdAt?: string;
  product: string;
  type: string;
  qty: number;
  location: string;
  date: string;
};

export type Branch = { id: string; name: string; active: boolean; imageUrls?: string[] };

type UserRecord = {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

/** The authenticated account is the source of truth for the actor on new records. */
export function userDisplayName(user: UserRecord | null | undefined) {
  const metadata = user?.user_metadata;
  const name = [metadata?.["name"], metadata?.["full_name"], metadata?.["display_name"]].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
  return name?.trim() || user?.email?.trim() || "";
}

export function defaultBranchName(branches: Pick<Branch, "name" | "active">[]) {
  const activeBranches = branches.filter((branch) => branch.active);
  return (
    activeBranches.find((branch) => branch.name.trim().toLowerCase() === "main branch")?.name ??
    activeBranches[0]?.name ??
    ""
  );
}

export const productCategories = [
  "Uncategorized",
  "Food & Grocery",
  "Beverages",
  "Household",
  "Health & Beauty",
  "Electronics",
  "Clothing & Apparel",
  "Office & Stationery",
  "Home & Garden",
  "Agriculture",
  "Automotive",
  "Other",
];

export const roles = ["Super Admin", "Admin", "Manager"];
export const money = (n: number) =>
  "UGX " + n.toLocaleString("en-UG", { maximumFractionDigits: 0 });
export const productStockValue = (product: Product) =>
  product.stock * product.price * (1 - product.discount / 100);
export const paymentStatus = (total: number, paid: number) =>
  paid >= total ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid";
export const collectionStatus = (total: number, paid: number) =>
  paid >= total && total > 0 ? "Collected" : paid > 0 ? "Partially Collected" : "Not Collected";
export const saleIsActive = (sale: Sale) => sale.status !== "Cancelled";
export const saleBalance = (sale: Sale) =>
  saleIsActive(sale) ? Math.max(0, sale.total - sale.paid) : 0;
export const transferReceivable = (transfer: Transfer) =>
  transfer.estimatedValue ?? transfer.transferValue ?? 0;
export const transferBalance = (transfer: Transfer) =>
  Math.max(0, transferReceivable(transfer) - (transfer.paid ?? 0));
export const transferRouteLabel = (transfer: Transfer) =>
  `${transfer.from} → ${transfer.to}`;
export const transferPaymentLabel = (transfer: Transfer) =>
  `Transfer · ${transferRouteLabel(transfer)} · ${money(transferBalance(transfer))} due`;
export const customerAccountBalance = (
  sales: Sale[],
  payments: Payment[],
  customer: string,
) => {
  const customerSales = sales.filter((sale) => saleIsActive(sale) && sale.customer === customer);
  const customerPayments = payments.filter(
    (payment) => payment.customer === customer && !payment.voidedAt,
  );
  const allocatedPaid = new Map<string, number>();
  for (const payment of customerPayments) {
    if (payment.saleId) {
      allocatedPaid.set(payment.saleId, (allocatedPaid.get(payment.saleId) ?? 0) + payment.amount);
    }
  }
  const legacyUnpostedPaid = customerSales.reduce(
    (sum, sale) => sum + Math.max(0, sale.paid - (allocatedPaid.get(sale.id) ?? 0)),
    0,
  );
  return (
    customerSales.reduce((sum, sale) => sum + sale.total, 0) -
    customerPayments.reduce((sum, payment) => sum + payment.amount, 0) -
    legacyUnpostedPaid
  );
};
