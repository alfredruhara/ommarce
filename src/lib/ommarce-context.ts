import { createContext, useContext } from "react";
import type { FeedbackKind } from "./feedback";
import type { Dispatch, SetStateAction } from "react";
import type {
  Product,
  Sale,
  Payment,
  Customer,
  Transfer,
  Member,
  Movement,
  Branch,
} from "./ommarce-data";

export type Store = {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  sales: Sale[];
  setSales: Dispatch<SetStateAction<Sale[]>>;
  payments: Payment[];
  setPayments: Dispatch<SetStateAction<Payment[]>>;
  customers: Customer[];
  setCustomers: Dispatch<SetStateAction<Customer[]>>;
  createCustomer: (input: {
    name: string;
    phone: string;
    email?: string;
    location: string;
  }) => Promise<Customer | null>;
  transfers: Transfer[];
  setTransfers: Dispatch<SetStateAction<Transfer[]>>;
  members: Member[];
  setMembers: Dispatch<SetStateAction<Member[]>>;
  movements: Movement[];
  setMovements: Dispatch<SetStateAction<Movement[]>>;
  branches: Branch[];
  transferBranches: Branch[];
  setBranches: Dispatch<SetStateAction<Branch[]>>;
  notice: string;
  notify: (message: string, kind?: FeedbackKind) => void;
  dismissNotice: () => void;
  workspaceLoading: boolean;
  isOnline: boolean;
  pendingSync: number;
  syncing: boolean;
  syncNow: () => void;
  refreshData: () => void;
  createTransfer: (productId:string, quantity:number, destination:string, sourceBranch?:string, financials?: {
    transferValue?: number;
    estimatedValue?: number;
    paid?: number;
    paymentMethod?: string;
    expectedClearanceDate?: string;
  }) => Promise<boolean>;
  createSale: (input: {
    customer: string;
    items: Array<{ productId: string; qty: number; price?: number }>;
    amountPaid: number;
    method?: string;
    location: string;
    staff?: string;
    paymentDate?: string;
    paymentReference?: string;
    deliveryAddress?: string;
    notes?: string;
  }) => Promise<string | null>;
  adjustStock: (productId:string, delta:number, eventType:string) => Promise<boolean>;
  changeTransferStatus: (transferId:string, status:string) => Promise<boolean>;
  recordPayment: (customer: string, amount: number, method: string, saleId?: string) => Promise<boolean>;
  recordTransferPayment: (transferId: string, amount: number, method: string) => Promise<boolean>;
  cancelSale: (saleId: string, reason?: string) => Promise<boolean>;
};

// Keep the context object stable when the provider's implementation hot-reloads.
const storeHolder = globalThis as unknown as {
  __ommarceStoreContext__?: ReturnType<typeof createContext<Store | null>>;
};
export const StoreContext =
  storeHolder.__ommarceStoreContext__ ??
  (storeHolder.__ommarceStoreContext__ = createContext<Store | null>(null));
export function useOmmarce() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("OmmarceProvider missing");
  return store;
}
