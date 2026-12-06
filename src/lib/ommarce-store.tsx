import { useCallback, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { defaultBranchName, type Product, type Sale, type Payment, type Customer, type Transfer, type Member, type Movement, type Branch } from './ommarce-data';
import { useAccess } from './access-context';
import { StoreContext } from './ommarce-context';
import { userFacingError } from './user-facing-error';
import { feedback, feedbackForNotice, type FeedbackKind } from './feedback';
import { readBrandedPreference } from './branding-storage';
import { previewBranches, previewCustomers, previewPayments, previewProducts, previewSales } from './workspace-preview';
import { applyMutation, createMutation, isNetworkFailure, readCachedRows, readPendingMutations, writeCachedRows, writePendingMutations, type MutationDraft, type PendingMutation } from './offline-sync';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
type Mapper<T> = { table: string; toDb: (r: T) => Row; fromDb: (r: Row) => T };

// Shows saved times in the same labels the pages already understand.
const label = (iso: unknown) => {
  const d = new Date(String(iso)); const now = new Date();
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const n = (v: unknown) => Number(v ?? 0);
const strip = <T extends { date?: string; createdAt?: string }>(r: T) => { const { date: _d, createdAt: _c, ...rest } = r; return rest as Row; };
const iso = (r: Row) => (r.created_at ? String(r.created_at) : undefined);
const movementMatches = (movement: Row, history: Row) =>
  movement.product === history.product &&
  movement.location === history.location &&
  movement.qty === history.qty &&
  Math.abs(new Date(String(movement.created_at)).getTime() - new Date(String(history.created_at)).getTime()) <= 5000;
const productToDb = (r: Product): Row => ({
  id: r.id,
  name: r.name,
  code: r.code,
  category: r.category,
  stock: r.stock,
  buy: r.buy,
  price: r.price,
  discount: r.discount,
  location: r.location,
  threshold: r.threshold,
  image_urls: r.imageUrls ?? [],
  active: r.active !== false,
});
const productFromDb = (r: Row): Product => ({
  id: String(r.id),
  name: String(r.name ?? ''),
  code: String(r.code ?? ''),
  category: String(r.category ?? ''),
  stock: n(r.stock),
  buy: n(r.buy),
  price: n(r.price),
  discount: n(r.discount),
  location: String(r.location ?? ''),
  threshold: n(r.threshold),
  active: r.active !== false,
  createdAt: iso(r),
  imageUrls: Array.isArray(r.image_urls) ? r.image_urls.filter((value: unknown): value is string => typeof value === 'string' && value.length > 0) : [],
});

const branchToDb = (r: Branch): Row => ({ id: r.id, name: r.name, active: r.active, image_urls: r.imageUrls ?? [] });
const branchFromDb = (r: Row): Branch => ({ id: String(r.id), name: String(r.name ?? ''), active: r.active !== false, imageUrls: Array.isArray(r.image_urls) ? r.image_urls.filter((value: unknown): value is string => typeof value === 'string' && value.length > 0) : [] });

const maps = {
  products: { table: 'products', toDb: productToDb, fromDb: productFromDb } as Mapper<Product>,
  customers: { table: 'customers', toDb: (r: Customer) => strip(r), fromDb: r => ({ id: String(r.id), name: String(r.name ?? ''), phone: String(r.phone ?? ''), email: String(r.email ?? ''), location: String(r.location ?? ''), createdAt: iso(r) }) as Customer } as Mapper<Customer>,
  sales: { table: 'sales', toDb: (r: Sale) => { const { paymentStatus: ps, paymentDate, paymentReference, deliveryAddress, notes, cancelledAt, cancellationReason, ...rest } = strip(r) as Row & { paymentStatus: string; paymentDate?: string; paymentReference?: string; deliveryAddress?: string; notes?: string; cancelledAt?: string; cancellationReason?: string }; return { ...rest, payment_status: ps, payment_date: paymentDate || null, payment_reference: paymentReference || null, delivery_address: deliveryAddress || null, notes: notes || null, cancelled_at: cancelledAt || null, cancellation_reason: cancellationReason || null }; }, fromDb: r => ({ id: r.id, createdAt: iso(r), status: r.status ?? 'Recorded', ...(r.cancelled_at == null ? {} : { cancelledAt: String(r.cancelled_at) }), ...(r.cancellation_reason == null ? {} : { cancellationReason: String(r.cancellation_reason) }), customer: r.customer, items: r.items, total: n(r.total), paid: n(r.paid), paymentStatus: r.payment_status, fulfillment: r.fulfillment, location: r.location, staff: r.staff, date: label(r.created_at), ...(r.payment_date == null ? {} : { paymentDate: String(r.payment_date) }), ...(r.payment_reference == null ? {} : { paymentReference: String(r.payment_reference) }), ...(r.delivery_address == null ? {} : { deliveryAddress: String(r.delivery_address) }), ...(r.notes == null ? {} : { notes: String(r.notes) }) }) as Sale } as Mapper<Sale>,
  payments: { table: 'payments', toDb: (r: Payment) => { const { saleId, transferId, voidedAt, voidedReason, ...rest } = strip(r) as Row & { saleId?: string; transferId?: string; voidedAt?: string; voidedReason?: string }; return { ...rest, sale_id: saleId ?? null, transfer_id: transferId ?? null, voided_at: voidedAt ?? null, voided_reason: voidedReason ?? null }; }, fromDb: r => ({ id: r.id, createdAt: iso(r), ...(r.sale_id == null ? {} : { saleId: String(r.sale_id) }), ...(r.transfer_id == null ? {} : { transferId: String(r.transfer_id) }), ...(r.voided_at == null ? {} : { voidedAt: String(r.voided_at) }), ...(r.voided_reason == null ? {} : { voidedReason: String(r.voided_reason) }), customer: r.customer, amount: n(r.amount), method: r.method, date: label(r.created_at) }) as Payment } as Mapper<Payment>,
  transfers: { table: 'transfers', toDb: (r: Transfer) => { const { date: _d, createdAt: _c, transferValue, estimatedValue, paid, paymentMethod, expectedClearanceDate, ...rest } = r; return { ...rest, ...(transferValue === undefined ? {} : { transfer_value: transferValue }), ...(estimatedValue === undefined ? {} : { estimated_value: estimatedValue }), ...(paid === undefined ? {} : { paid }), ...(paymentMethod === undefined ? {} : { payment_method: paymentMethod }), ...(expectedClearanceDate === undefined ? {} : { expected_clearance_date: expectedClearanceDate }) }; }, fromDb: r => ({ id: r.id, createdAt: iso(r), product: r.product, qty: n(r.qty), from: r.from, to: r.to, status: r.status, date: label(r.created_at), ...(r.transfer_value == null ? {} : { transferValue: n(r.transfer_value) }), ...(r.estimated_value == null ? {} : { estimatedValue: n(r.estimated_value) }), ...(r.paid == null ? {} : { paid: n(r.paid) }), ...(r.payment_method == null ? {} : { paymentMethod: String(r.payment_method) }), ...(r.expected_clearance_date == null ? {} : { expectedClearanceDate: String(r.expected_clearance_date) }) }) as Transfer } as Mapper<Transfer>,
  members: { table: 'members', toDb: (r: Member) => ({ ...r }), fromDb: r => ({ id: r.id, name: r.name, email: r.email, role: r.role, location: r.location, active: Boolean(r.active) }) as Member } as Mapper<Member>,
  movements: { table: 'stock_movements', toDb: (r: Movement) => strip(r), fromDb: r => ({ id: r.id, createdAt: iso(r), product: r.product, type: r.type, qty: n(r.qty), location: r.location, date: label(r.created_at) }) as Movement } as Mapper<Movement>,
  branches: { table: 'branches', toDb: branchToDb, fromDb: branchFromDb } as Mapper<Branch>,
};

// State that mirrors a database table: every change is saved by comparing old and new rows.
function useTable<T extends { id: string }>(m: Mapper<T>, persist: (mutation: MutationDraft) => void, initialRows: T[] = []): [T[], Dispatch<SetStateAction<T[]>>, (rows: T[]) => void] {
  const [rows, setRows] = useState(initialRows);
  const ref = useRef(rows);
  const load = useCallback((r: T[]) => { ref.current = r; setRows(r); }, []);
  const set: Dispatch<SetStateAction<T[]>> = useCallback((action) => {
    const prev = ref.current;
    const next = typeof action === 'function' ? (action as (p: T[]) => T[])(prev) : action;
    ref.current = next; setRows(next);
    writeCachedRows(m.table, next);
    const before = new Map(prev.map(r => [r.id, r]));
    const after = new Set(next.map(r => r.id));
    const inserts = next.filter(r => !before.has(r.id)).map(m.toDb);
    const updates = next.filter(r => before.has(r.id) && before.get(r.id) !== r).map(m.toDb);
    const deletes = prev.filter(r => !after.has(r.id)).map(r => r.id);
    if (inserts.length) persist({ table: m.table, type: 'insert', rows: inserts });
    updates.forEach(u => persist({ table: m.table, type: 'update', row: u, rowId: u.id }));
    if (deletes.length) persist({ table: m.table, type: 'delete', ids: deletes });
  }, [m, persist]);
  return [rows, set, load];
}

export function OmmarceProvider({children}:{children:ReactNode}) {
  const { role, assignments } = useAccess();
  const preview = role === null;
  const [transferBranches, setTransferBranches] = useState<Branch[]>([]);
  const [reload, setReload] = useState(0);
  const refreshData = useCallback(() => setReload(v => v + 1), []);
  const workspaceLoadedRef = useRef(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(!preview);
  const [notice,setNotice] = useState('');
  const noticeTimer = useRef<number | null>(null);
  const dismissNotice = useCallback(() => { if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current); noticeTimer.current = null; setNotice(''); }, []);
  const notify = useCallback((message: string, kind?: FeedbackKind) => {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    setNotice(message);
    if (!message) { noticeTimer.current = null; return; }
    feedback.play(kind ?? feedbackForNotice(message));
    noticeTimer.current = window.setTimeout(() => {
      noticeTimer.current = null;
      setNotice('');
    }, 6000);
  }, []);
  useEffect(() => () => { if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current); }, []);
  const queueRef = useRef<PendingMutation[]>(readPendingMutations());
  const [pendingSync, setPendingSync] = useState(queueRef.current.length);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const syncingRef = useRef(false);
  const pendingWritesRef = useRef(0);
  const updateQueue = useCallback((next: PendingMutation[]) => {
    queueRef.current = next;
    setPendingSync(next.length);
    writePendingMutations(next);
  }, []);
  const enqueue = useCallback((draft: MutationDraft) => {
    updateQueue([...queueRef.current, createMutation(draft)]);
    notify('Saved offline — changes will sync when the network returns.');
  }, [notify, updateQueue]);
  const syncNow = useCallback(async () => {
    if (preview || typeof navigator === 'undefined' || !navigator.onLine || syncingRef.current || !queueRef.current.length) return;
    syncingRef.current = true;
    setSyncing(true);
    let synced = false;
    try {
      while (queueRef.current.length) {
        const current = queueRef.current[0];
        if (!current) break;
        const { error } = await applyMutation(current);
        if (error) {
          if (isNetworkFailure(error)) { setIsOnline(false); break; }
          console.error(current.table, error);
          notify(userFacingError(error, "Couldn't sync changes. Please try again."));
          break;
        }
        synced = true;
        updateQueue(queueRef.current.slice(1));
      }
      if (synced && !queueRef.current.length) notify('Offline changes synced successfully.');
    } catch (error: unknown) {
      if (isNetworkFailure(error)) setIsOnline(false);
      else notify(userFacingError(error, "Couldn't sync changes. Please try again."));
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [notify, preview, updateQueue]);
  const persistMutation = useCallback((draft: MutationDraft) => {
    if (preview) return;
    if (role === 'Admin' && draft.table === 'products') {
      if (draft.row && typeof draft.row === 'object') { const { buy: _buy, ...row } = draft.row as Row; draft = {...draft,row}; }
      if (draft.rows) draft = {...draft,rows:draft.rows.map(value => { const { buy: _buy, ...row } = value as Row; return row; })};
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      enqueue(draft);
      return;
    }
    pendingWritesRef.current += 1;
    const settleWrite = (refresh: boolean) => {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      if (refresh && pendingWritesRef.current === 0) refreshData();
    };
    void Promise.resolve(applyMutation(createMutation(draft))).then(({ error }) => {
      if (!error) { settleWrite(true); return; }
      settleWrite(false);
      if (isNetworkFailure(error)) {
        setIsOnline(false);
        enqueue(draft);
        return;
      }
      console.error(draft.table, error);
      notify(userFacingError(error, "Couldn't save changes. Please try again."));
    }).catch((error: unknown) => {
      settleWrite(false);
      if (isNetworkFailure(error)) {
        setIsOnline(false);
        enqueue(draft);
      } else {
        notify(userFacingError(error, "Couldn't save changes. Please try again."));
      }
    });
  }, [enqueue, notify, preview, refreshData, role]);
  useEffect(() => {
    const handleOffline = () => { setIsOnline(false); notify('You are offline — saved data is still available.'); };
    const handleOnline = () => { setIsOnline(true); void syncNow(); };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (navigator.onLine) void syncNow();
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [notify, syncNow]);
  const [products,setProducts,loadProducts] = useTable(maps.products, persistMutation, preview ? previewProducts : undefined);
  const [sales,setSales,loadSales] = useTable(maps.sales, persistMutation, preview ? previewSales : undefined);
  const [payments,setPayments,loadPayments] = useTable(maps.payments, persistMutation, preview ? previewPayments : undefined);
  const [customers,setCustomers,loadCustomers] = useTable(maps.customers, persistMutation, preview ? previewCustomers : undefined);
  const [transfers,setTransfers,loadTransfers] = useTable(maps.transfers, persistMutation);
  const [members,setMembers,loadMembers] = useTable(maps.members, persistMutation);
  const [movements,setMovements,loadMovements] = useTable(maps.movements, persistMutation);
  const [branches,setBranches,loadBranches] = useTable(maps.branches, persistMutation, preview ? previewBranches : undefined);

  useEffect(() => {
    if (preview) return;
    let alive = true;
    if (!workspaceLoadedRef.current) setWorkspaceLoading(true);
    void Promise.resolve(supabase.rpc('ommarce_workspace')).then(({data,error}) => {
      if (!alive) return;
      if (error || !data) { notify("Couldn't load authorized workspace records"); return; }
      const workspace = data as Record<string, unknown>;
      const load = <T,>(mapper: Mapper<T>, setter: (rows:T[])=>void) => setter((Array.isArray(workspace[mapper.table]) ? workspace[mapper.table] as Row[] : []).map(mapper.fromDb));
      load(maps.products,loadProducts); load(maps.sales,loadSales); load(maps.customers,loadCustomers); load(maps.payments,loadPayments); load(maps.transfers,loadTransfers); load(maps.movements,loadMovements);
      const history = Array.isArray(workspace['stock_history']) ? workspace['stock_history'] as Row[] : [];
      if (history.length) {
        const rawMovements = Array.isArray(workspace["stock_movements"]) ? workspace["stock_movements"] as Row[] : [];
        const explicitSales = rawMovements.filter(m => m.type === "Sale");
        const historyRows = history.filter(h => !(h.type === "Adjustment" && explicitSales.some(m => movementMatches(m, h))));
        const directRows = rawMovements.filter(m => m.type === "Sale" ? !history.some(h => h.type === "Sale" && movementMatches(m, h)) : !history.some(h => h.product === m.product && h.location === m.location && new Date(String(m.created_at)).getTime() >= new Date(String(h.created_at)).getTime()));
        loadMovements([
          ...directRows.map(maps.movements.fromDb),
          ...historyRows.map(h => ({ id: h.id, productId: h.product_id, product: h.product, type: h.type, qty: n(h.qty), location: h.location, date: label(h.created_at), createdAt: h.created_at, sourceBranch: h.source_branch, destinationBranch: h.destination_branch, referenceId: h.reference_id, stockBefore: h.stock_before, stockAfter: h.stock_after })),
        ]);
      }
      setTransferBranches((Array.isArray(workspace['transfer_branches']) ? workspace['transfer_branches'] as Row[] : []).map(branchFromDb)); load(maps.members,loadMembers); load(maps.branches,loadBranches);
    }).catch((error: unknown) => {
      if (alive) {
        console.error('Could not load workspace records', error);
        notify("Couldn't load authorized workspace records");
      }
    }).finally(() => {
      if (alive) {
        workspaceLoadedRef.current = true;
        setWorkspaceLoading(false);
      }
    });
    return () => { alive = false; };
  }, [reload,role,assignments,preview]);
  const requireWorkspaceAccess = <T extends false | null>(result: T) => {
    notify('Sign in with workspace access to complete this action.', 'error');
    return result;
  };
  const createTransfer = async (productId:string, quantity:number, destination:string, sourceBranch?:string, financials?: { transferValue?: number; estimatedValue?: number; paid?: number; paymentMethod?: string; expectedClearanceDate?: string }) => {
    if (preview) return requireWorkspaceAccess(false);
    const product = products.find(p => p.id === productId);
    const currentBranch = sourceBranch ?? (typeof window !== "undefined" ? readBrandedPreference(window.localStorage, "ommarce.workspace.location") : null);
    // All Branches is a view scope, not a valid RPC source branch. When an
    // operation targets a specific product from that consolidated view, use
    // the product's actual branch while the database still enforces access.
    const source = currentBranch === "All locations" || currentBranch === "All branches"
      ? product?.location
      : role === "Manager" ? currentBranch : sourceBranch ?? product?.location;
    if (!product || !source || source !== product.location) { notify("Choose a product from your current source branch"); return false; }
    const { error } = await supabase.rpc('ommarce_create_transfer', { product_id: productId, quantity, destination, source_branch: source, transfer_value: financials?.transferValue ?? null, estimated_value: financials?.estimatedValue ?? null, paid: financials?.paid ?? 0, payment_method: financials?.paymentMethod ?? null, expected_clearance_date: financials?.expectedClearanceDate || null });
    if (error) { console.error('Could not create transfer', error); notify(userFacingError(error, 'Could not save transfer. Please try again.')); return false; }
    refreshData(); notify('Transfer saved'); return true;
  };
  const createCustomer = async (input: {
    name: string;
    phone: string;
    email?: string;
    location: string;
  }): Promise<Customer | null> => {
    const location = input.location.trim() || defaultBranchName(branches);
    const customer: Customer = {
      id: `C-${crypto.randomUUID()}`,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() ?? '',
      location,
    };
    if (!customer.name || !customer.phone || !customer.location) {
      notify('Name, phone, and branch are required');
      return null;
    }
    if (preview || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setCustomers((all) => [customer, ...all]);
      return customer;
    }
    try {
      const { data, error } = await supabase
        .from('customers')
        .insert(maps.customers.toDb(customer))
        .select()
        .single();
      if (error) {
        if (isNetworkFailure(error)) {
          setIsOnline(false);
          setCustomers((all) => [customer, ...all]);
          return customer;
        }
        console.error('Could not create customer', error);
        notify(userFacingError(error, "Couldn't save customer. Please try again."));
        return null;
      }
      const savedCustomer = data ? maps.customers.fromDb(data) : customer;
      // Keep the newly created customer in the live directory immediately. The
      // insert already persisted it, so loading the local table avoids a second
      // mutation and prevents a refresh race from making it disappear.
      loadCustomers([
        savedCustomer,
        ...customers.filter((row) => row.id !== savedCustomer.id),
      ]);
      notify('Customer added successfully');
      return savedCustomer;
    } catch (error: unknown) {
      if (isNetworkFailure(error)) {
        setIsOnline(false);
        setCustomers((all) => [customer, ...all]);
        return customer;
      }
      console.error('Could not create customer', error);
      notify(userFacingError(error, "Couldn't save customer. Please try again."));
      return null;
    }
  };
  const createSale = async (input: {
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
  }) => {
    if (preview) return requireWorkspaceAccess(null);
    try {
      const { data, error } = await supabase.rpc('ommarce_create_sale', {
        p_customer: input.customer,
        p_sale_items: input.items,
        p_amount_paid: input.amountPaid,
        p_payment_method: input.amountPaid > 0 ? input.method ?? null : null,
        p_location: input.location,
        p_staff: input.staff ?? '',
        p_payment_date: input.paymentDate || null,
        p_payment_reference: input.paymentReference || null,
        p_delivery_address: input.deliveryAddress || null,
        p_notes: input.notes || null,
      });
      if (error || !data) {
        console.error('Could not create sale', error);
        notify(userFacingError(error, 'Could not record sale. Stock was not changed.'));
        return null;
      }
      refreshData();
      notify('Sale recorded successfully');
      return String(data);
    } catch (error) {
      console.error('Could not create sale', error);
      notify(userFacingError(error, 'Could not record sale. Stock was not changed.'));
      return null;
    }
  };
  const adjustStock = async (productId:string, delta:number, eventType:string) => {
    if (preview) return requireWorkspaceAccess(false);
    try {
      const {error} = await supabase.rpc('ommarce_adjust_stock', {product_id:productId,delta,event_type:eventType});
      if (error) {
        console.error('Could not adjust stock', error);
        notify(userFacingError(error, 'Could not update stock. Please try again.'));
        return false;
      }
      refreshData();
      return true;
    } catch (error) {
      console.error('Could not adjust stock', error);
      notify(userFacingError(error, 'Could not update stock. Please try again.'));
      return false;
    }
  };
  const changeTransferStatus = async (transferId:string, status:string) => {
    if (preview) return requireWorkspaceAccess(false);
    const { error } = await supabase.rpc('ommarce_transfer_status', {transfer_id:transferId,new_status:status});
    if (error) { console.error('Could not update transfer', error); notify(userFacingError(error, 'Could not update transfer. Please try again.')); return false; }
    refreshData(); notify('Transfer updated'); return true;
  };

  const recordPayment = async (customer:string, amount:number, method:string, saleId?:string) => {
    if (preview) return requireWorkspaceAccess(false);
    const { error } = await supabase.rpc('ommarce_record_payment', { sale_id: saleId ?? null, transfer_id: null, account_customer: customer, amount, method });
    if (error) { console.error('Could not record payment', error); notify(userFacingError(error, 'Could not record payment. Please try again.')); return false; }
    refreshData();
    notify('Payment recorded successfully');
    return true;
  };
  const recordTransferPayment = async (transferId:string, amount:number, method:string) => {
    if (preview) return requireWorkspaceAccess(false);
    const { error } = await supabase.rpc('ommarce_record_payment', { sale_id: null, transfer_id: transferId, account_customer: null, amount, method });
    if (error) { console.error('Could not record transfer payment', error); notify(userFacingError(error, 'Could not record payment. Please try again.')); return false; }
    refreshData();
    notify('Transfer payment recorded successfully');
    return true;
  };
  const cancelSale = async (saleId:string, reason?:string) => {
    if (preview) return requireWorkspaceAccess(false);
    const { error } = await supabase.rpc('ommarce_cancel_sale', { sale_id: saleId, reason: reason || null });
    if (error) { console.error('Could not cancel sale', error); notify(userFacingError(error, 'Could not cancel sale. Please try again.')); return false; }
    refreshData();
    notify('Sale cancelled and its stock/payment effects were reversed');
    return true;
  };
  return <StoreContext.Provider value={{products,setProducts,sales,setSales,payments,setPayments,customers,setCustomers,createCustomer,transfers,setTransfers,members,setMembers,movements,setMovements,branches,transferBranches: preview ? branches : transferBranches,setBranches,notice,notify,dismissNotice,workspaceLoading,isOnline,pendingSync,syncing,syncNow,recordPayment,recordTransferPayment,cancelSale,refreshData,createTransfer,createSale,adjustStock,changeTransferStatus}}>{children}</StoreContext.Provider>;
}
