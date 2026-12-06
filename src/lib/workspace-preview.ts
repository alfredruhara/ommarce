import type { Branch, Customer, Payment, Product, Sale } from "./ommarce-data";

const mainBranch = "Demo Main Branch";
const marketBranch = "Demo Market Branch";
const createdAt = new Date().toISOString();

export const previewBranches: Branch[] = [
  { id: "demo-main", name: mainBranch, active: true },
  { id: "demo-market", name: marketBranch, active: true },
];

export const previewProducts: Product[] = [
  {
    id: "demo-rice",
    name: "Rice 5 kg",
    code: "DEMO-RICE",
    category: "Food & Grocery",
    stock: 36,
    buy: 15000,
    price: 20000,
    discount: 0,
    location: mainBranch,
    threshold: 10,
    createdAt,
  },
  {
    id: "demo-coffee",
    name: "Ground coffee 500 g",
    code: "DEMO-COFFEE",
    category: "Beverages",
    stock: 4,
    buy: 9000,
    price: 14000,
    discount: 0,
    location: marketBranch,
    threshold: 10,
    createdAt,
  },
];

const customer: Customer = {
  id: "demo-customer",
  name: "Sample Grocery",
  phone: "",
  email: "",
  location: mainBranch,
  createdAt,
};

const sale: Sale = {
  id: "DEMO-SALE-01",
  customer: customer.name,
  items: [{ productId: "demo-rice", name: "Rice 5 kg", qty: 2, price: 20000 }],
  total: 40000,
  paid: 20000,
  paymentStatus: "Partially Paid",
  fulfillment: "Collected",
  location: mainBranch,
  staff: "Demo cashier",
  date: "Today",
  createdAt,
};

export const previewCustomers = [customer];
export const previewSales = [sale];
export const previewPayments: Payment[] = [
  {
    id: "DEMO-PAY-01",
    saleId: sale.id,
    customer: customer.name,
    amount: sale.paid,
    method: "Cash",
    date: "Today",
    createdAt,
  },
];
