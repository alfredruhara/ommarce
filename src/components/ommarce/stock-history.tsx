import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOmmarce } from "@/lib/ommarce-context";
import type { Movement, Product } from "@/lib/ommarce-data";
import { Dialog } from "./shared";
import { ImageThumbnail } from "./inventory";
import { formatRecordDate, recordDate } from "./date-filter";
import { cn } from "@/lib/utils";

const describe = (type: string, qty: number) => {
  if (type === "Sale") return "Sale · sold to a customer";
  if (type === "Transfer" || type.startsWith("Transfer")) return "Transfer · sent to another branch";
  if (type === "Received") return qty >= 0 ? "Received / purchased" : "Received (correction)";
  if (type === "Adjustment") return qty >= 0 ? "Added by adjustment" : "Removed by adjustment";
  return type;
};

/** Every movement for one product at one location, oldest first, with the running balance. */
export function stockHistory(product: Product, movements: Movement[]) {
  const rows = movements
    .filter((m) => (m.productId ? m.productId === product.id : m.product === product.name) && m.location === product.location)
    .sort((a, b) => recordDate(a.createdAt).getTime() - recordDate(b.createdAt).getTime());
  const net = rows.reduce((sum, m) => sum + m.qty, 0);
  const opening = product.stock - net;
  let balance = opening;
  const entries = rows.map((m) => {
    balance += m.qty;
    return { ...m, balance: m.stockAfter ?? balance };
  });
  return {
    opening,
    entries,
    received: rows.filter((m) => m.qty > 0).reduce((s, m) => s + m.qty, 0),
    out: rows.filter((m) => m.qty < 0).reduce((s, m) => s - m.qty, 0),
  };
}

export function StockHistoryDialog({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { movements } = useOmmarce();
  const { opening, entries, received, out } = useMemo(
    () => stockHistory(product, movements),
    [product, movements],
  );
  const newestFirst = [...entries].reverse();
  return (
    <Dialog
      title={`${product.name} — stock history`}
      description={`${product.code} · ${product.location}`}
      onClose={onClose}
      wide
    >
      <div className="flex items-center gap-3">
        <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
          <ImageThumbnail src={product.imageUrls?.[0]} alt={`${product.name} image`} />
        </span>
        <div className="grid flex-1 grid-cols-4 gap-2 text-center">
          {[
            ["Starting", opening],
            ["In", `+${received}`],
            ["Out", `-${out}`],
            ["Now", product.stock],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg bg-muted/40 px-2 py-2">
              <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
              <p className="text-sm font-semibold tabular-nums">
                {typeof value === "number" ? value.toLocaleString() : value}
              </p>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        {opening.toLocaleString()} starting units{" "}
        {received ? `+ ${received.toLocaleString()} in ` : ""}
        {out ? `− ${out.toLocaleString()} out ` : ""}= {product.stock.toLocaleString()} units now.
      </p>
      <table className="mt-4 w-full text-left text-xs">
        <thead>
          <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-2 font-semibold">Date</th>
            <th className="py-2 pr-2 font-semibold">Movement</th>
            <th className="py-2 pr-2 text-right font-semibold">Qty</th>
            <th className="py-2 text-right font-semibold">Balance</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((m) => (
            <tr key={m.id} className="border-t border-border/40">
              <td className="whitespace-nowrap py-2 pr-2 text-muted-foreground">
                {formatRecordDate(m.createdAt)}
              </td>
              <td className="py-2 pr-2">
                <span className="font-medium">{describe(m.type, m.qty)}</span>
                <span className="block text-[10px] text-muted-foreground">
                  {m.type === "Sale"
                    ? <>Branch: {m.location}</>
                    : m.sourceBranch && m.destinationBranch
                      ? <>From: {m.sourceBranch} → To: {m.destinationBranch}</>
                      : <>Branch: {m.location}</>}
                </span>
              </td>
              <td
                className={cn(
                  "py-2 pr-2 text-right font-semibold tabular-nums",
                  m.qty < 0 ? "text-primary" : "",
                )}
              >
                {m.qty > 0 ? `+${m.qty}` : m.qty}
              </td>
              <td className="py-2 text-right tabular-nums">{m.balance.toLocaleString()}</td>
            </tr>
          ))}
          <tr className="border-t border-border/40 text-muted-foreground">
            <td className="py-2 pr-2">—</td>
            <td className="py-2 pr-2">Starting stock (before tracked movements)</td>
            <td className="py-2 pr-2 text-right tabular-nums">{opening.toLocaleString()}</td>
            <td className="py-2 text-right tabular-nums">{opening.toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
      {!entries.length && (
        <p className="mt-3 text-xs text-muted-foreground">
          No movements recorded yet for this product here.
        </p>
      )}
    </Dialog>
  );
}

/** Stock count that opens the product's movement history when clicked. */
export function StockHistoryButton({
  product,
  children,
  className,
}: {
  product: Product;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        title="View stock history"
        aria-label={`View stock history for ${product.name}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          "underline decoration-dotted decoration-border underline-offset-4 hover:text-primary",
          className,
        )}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <StockHistoryDialog product={product} onClose={() => setOpen(false)} />
          </div>,
          document.body,
        )}
    </>
  );
}
