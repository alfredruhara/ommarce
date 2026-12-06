import { useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  SlidersHorizontal,
  Boxes,
  CircleAlert,
  Filter,
  PackagePlus,
  PackageCheck,
  ArrowRightLeft,
  History,
  MapPin,
  Search,
  ImagePlus,
  Pencil,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadProductImages } from "@/lib/cloudinary";
import { useAccess } from "@/lib/access-context";
import { useOmmarce } from "@/lib/ommarce-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { readBrandedPreference } from "@/lib/branding-storage";
import {
  money,
  productMetaLabel,
  productStockValue,
  productCategories,
  type Branch,
  type Product,
} from "@/lib/ommarce-data";
import { cn } from "@/lib/utils";
import {
  Metric,
  Panel,
  Badge,
  DataTable,
  Cell,
  Select,
  Field,
  Dialog,
  Pager,
  MobilePageAction,
  MobileHeaderSearch,
  Empty,
} from "./shared";
export type ProductImageDraft = { preview: string; file?: File };
type InventoryBrowserTab = "products" | "stock" | "branches";
const nonNegativeNumber = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};
const normalizeProductForDialog = (product: Product): Product => {
  const safeNumber = (value: unknown) => {
    const number = typeof value === "number" ? value : Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  };
  return {
    ...product,
    id: String(product.id ?? ""),
    name: String(product.name ?? ""),
    code: String(product.code ?? ""),
    category: String(product.category ?? "Uncategorized"),
    stock: safeNumber(product.stock),
    buy: safeNumber(product.buy),
    price: safeNumber(product.price),
    discount: safeNumber(product.discount),
    location: String(product.location ?? ""),
    threshold: safeNumber(product.threshold),
    active: product.active !== false,
    imageUrls: Array.isArray(product.imageUrls)
      ? product.imageUrls.filter((image): image is string => typeof image === "string" && image.length > 0)
      : [],
  };
};
export function ImageThumbnail({
  src,
  alt,
  className = "",
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  return src ? (
    <img src={src} alt={alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <span
      role="img"
      aria-label="No image"
      className={`grid h-full w-full place-items-center bg-muted text-muted-foreground ${className}`}
    >
      <ImagePlus className="size-4" />
    </span>
  );
}
export function ImagePreviewDialog({
  src,
  alt,
  title = "Image preview",
  onClose,
}: {
  src: string | null;
  alt: string;
  title?: string;
  onClose: () => void;
}) {
  if (!src) return null;
  return (
    <Dialog title={title} onClose={onClose} compact>
      <img src={src} alt={alt} className="max-h-[70vh] w-full rounded-xl object-contain" />
    </Dialog>
  );
}
export function ProductImagePicker({
  images,
  onSelect,
  onRemove,
  label = "Product images",
  maxImages = 5,
  multiple = true,
  edgeToEdge = false,
}: {
  images: string[];
  onSelect: (files: FileList | null) => void;
  onRemove: (index: number) => void;
  label?: string;
  maxImages?: number;
  multiple?: boolean;
  edgeToEdge?: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const emptySlots = Math.max(0, maxImages - images.length - 1);
  return (
    <>
      <div className="sm:col-span-2">
        <div
          className={cn(
            edgeToEdge
              ? "ommarce-product-image-strip snap-x scroll-pl-10 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              : "-mx-6 overflow-hidden",
          )}
        >
          <div
            style={{ gridAutoColumns: "calc((100% - 0.5rem) / 2)" }}
            className={cn(
              "grid grid-flow-col gap-2 pl-10 pr-0 py-1",
              edgeToEdge
                ? "overflow-visible"
                : "snap-x scroll-pl-10 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            )}
          >
            {images.map((src, index) => (
              <div
                key={src}
                className="relative aspect-[4/3] snap-start overflow-hidden rounded-md border border-border bg-muted"
              >
                <button
                  type="button"
                  onClick={() => setPreview(src)}
                  className="h-full w-full cursor-zoom-in"
                >
                  <img
                    src={src}
                    alt={`${label} preview ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Remove image ${index + 1}`}
                  onClick={() => onRemove(index)}
                  className="absolute right-2 top-2 size-8 rounded-full bg-card"
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ))}
            {images.length < maxImages && (
              <label className="flex aspect-[4/3] snap-start cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-primary bg-primary/5 text-sm font-medium text-primary transition-colors hover:bg-primary/10">
                <input
                  type="file"
                  accept="image/*"
                  multiple={multiple}
                  className="sr-only"
                  onChange={(event) => onSelect(event.target.files)}
                />
                <ImagePlus className="size-7" />
                <span>{images.length ? "Add more" : "Add image"}</span>
              </label>
            )}
            {Array.from({ length: emptySlots }).map((_, index) => (
              <span
                key={`empty-${index}`}
                aria-hidden="true"
                className="aspect-[4/3] snap-start rounded-md border border-dashed border-border/70 bg-muted/20"
              />
            ))}
          </div>
        </div>
      </div>
      {preview && (
        <Dialog title="Image preview" onClose={() => setPreview(null)} compact>
          <img
            src={preview}
            alt={`${label} preview`}
            className="max-h-[70vh] w-full rounded-xl object-contain"
          />
        </Dialog>
      )}
    </>
  );
}
export function Inventory({
  startWith,
  createSignal = 0,
  transferSignal = 0,
}: { startWith?: "create" | undefined; createSignal?: number; transferSignal?: number } = {}) {
  const {
    products,
    setProducts,
    movements,
    setMovements,
    notify,
    transfers,
    branches,
    transferBranches,
  } = useOmmarce();
  const { role } = useAccess();
  const { selectedLocation, setSelectedLocation, productView } = useWorkspacePreferences();
  const branchRecords = branches;
  const allBranchNames = branchRecords.map((branch) => branch.name);
  const branchNames = allBranchNames.filter(
    (name) => selectedLocation === "All locations" || name === selectedLocation,
  );
  const activeBranchNames = branchRecords
    .filter((branch) => branch.active)
    .map((branch) => branch.name);
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [status, setStatus] = useState("All statuses");
  const [availability, setAvailability] = useState("Active products");
  const [sort, setSort] = useState("Name A–Z");
  const [browserTab, setBrowserTab] = useState<InventoryBrowserTab>("products");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<
    "add" | "edit" | "detail" | "adjust" | "receive" | "transfer" | "history" | null
  >(startWith === "create" ? "add" : null);
  const [transferPickerOpen, setTransferPickerOpen] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [productFormOrigin, setProductFormOrigin] = useState<"add" | "edit" | null>(null);
  const [detailImages, setDetailImages] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "",
    code: "",
    category: "Uncategorized",
    stock: "0",
    buy: "0",
    price: "0",
    discount: "0",
    location: "",
    threshold: "5",
  });
  const [qty, setQty] = useState("1");
  const [destination, setDestination] = useState("");
  const [imageDrafts, setImageDrafts] = useState<ProductImageDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const imageObjectUrls = useRef(new Set<string>());
  const imagePreviews = imageDrafts.map((draft) => draft.preview);
  const clearImages = () => {
    imageObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    imageObjectUrls.current.clear();
    setImageDrafts([]);
  };
  useEffect(
    () => () => {
      imageObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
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
  const removeImage = (index: number) => {
    setImageDrafts((current) => {
      const draft = current[index];
      if (draft?.file) {
        URL.revokeObjectURL(draft.preview);
        imageObjectUrls.current.delete(draft.preview);
      }
      return current.filter((_, i) => i !== index);
    });
  };
  const closeDialog = () => {
    clearImages();
    setDetailImages([]);
    setProductFormOrigin(null);
    setDialog(null);
  };
  const open = (mode: typeof dialog, p?: Product) => {
    clearImages();
    const product = p ? normalizeProductForDialog(p) : null;
    const existingImages = product?.imageUrls ?? [];
    setDetailImages(mode === "detail" ? existingImages : []);
    setImageDrafts(mode === "edit" ? existingImages.map((preview) => ({ preview })) : []);
    setProductFormOrigin(null);
    setSelected(product);
    setForm(
      product
        ? {
            ...product,
            stock: String(product.stock),
            buy: String(product.buy),
            price: String(product.price),
            discount: String(product.discount),
            threshold: String(product.threshold),
          }
        : {
            name: "",
            code: "",
            category: "Uncategorized",
            stock: "0",
            buy: "0",
            price: "0",
            discount: "0",
            location: selectedLocation === "All locations" ? activeBranchNames[0] ?? "" : selectedLocation,
            threshold: "5",
          },
    );
    setQty("1");
    setDestination(
      transferBranches.find((branch) => branch.active && branch.name !== product?.location)?.name ?? "",
    );
    setDialog(mode);
  };
  useEffect(() => {
    if (dialog === "transfer" && selected && !destination) {
      const nextDestination = transferBranches.find(
        (branch) => branch.active && branch.name !== selected.location,
      )?.name;
      if (nextDestination) setDestination(nextDestination);
    }
  }, [dialog, destination, selected, transferBranches]);
  useEffect(() => {
    let createFromBrowse = false;
    try {
      createFromBrowse = readBrandedPreference(window.sessionStorage, "ommarce.browse-create-product") === "1";
      if (createFromBrowse) window.sessionStorage.removeItem("ommarce.browse-create-product");
    } catch {
      // Session storage can be unavailable in private or restricted previews.
    }
    if (createSignal > 0 || createFromBrowse) open("add");
    // The signal intentionally opens the existing product dialog from Browse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSignal]);
  useEffect(() => {
    if (transferSignal > 0) setTransferPickerOpen(true);
  }, [transferSignal]);
  const rows = products
    .filter((p) =>
      availability === "All products" || availability === "Disabled products"
        ? availability === "All products" || p.active === false
        : p.active !== false,
    )
    .filter((p) => `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(search.toLowerCase()))
    .filter(
      (p) =>
        status === "All statuses" ||
        (status === "Out of Stock"
          ? p.stock === 0
          : status === "Low Stock"
            ? p.stock > 0 && p.stock <= p.threshold
            : p.stock > p.threshold),
    )
    .filter((p) => selectedLocation === "All locations" || p.location === selectedLocation)
    .sort((a, b) =>
      sort === "Name A–Z"
        ? a.name.localeCompare(b.name)
        : sort === "Stock: low to high"
          ? a.stock - b.stock
          : sort === "Stock: high to low"
            ? b.stock - a.stock
            : b.price - a.price,
    );
  const branchOptions = [
    ...new Set([
      ...branchNames,
      ...products
        .filter((product) => selectedLocation === "All locations" || product.location === selectedLocation)
        .map((product) => product.location),
    ]),
  ];
  const scopedProducts = products.filter(
    (product) => selectedLocation === "All locations" || product.location === selectedLocation,
  );
  const visibleRows = rows.slice((page - 1) * 8, page * 8);
  const saveProduct = async () => {
    if (saving) return;
    if (!form.name.trim() || !form.code.trim()) {
      notify("Name and product code are required");
      return;
    }
    const productLocation = selectedLocation === "All locations" ? form.location : selectedLocation;
    if (
      products.some(
        (p) =>
          p.code.toLowerCase() === form.code.toLowerCase() &&
          p.location === productLocation &&
          p.id !== selected?.id,
      )
    ) {
      notify("Product code must be unique");
      return;
    }
    setSaving(true);
    const wasEditing = Boolean(selected);
    const existingImageUrls = imageDrafts
      .filter((draft) => !draft.file)
      .map((draft) => draft.preview);
    const imageFiles = role ? imageDrafts.flatMap((draft) => (draft.file ? [draft.file] : [])) : [];
    let imageUrlsToSave = existingImageUrls;
    let imageUploadFailed = false;
    let imageUploadConfigured = true;
    try {
      const upload = await uploadProductImages(imageFiles);
      imageUrlsToSave = [...existingImageUrls, ...upload.urls];
      imageUploadFailed = upload.failed > 0;
      imageUploadConfigured = upload.configured;
    } catch {
      imageUploadFailed = imageFiles.length > 0;
    }
    const p: Product = {
      id: selected?.id || `P${Date.now()}`,
      name: form.name.trim(),
      code: form.code.trim(),
      category: form.category,
      stock: nonNegativeNumber(form.stock),
      buy: nonNegativeNumber(form.buy),
      price: nonNegativeNumber(form.price),
      discount: Math.min(100, nonNegativeNumber(form.discount)),
      location: productLocation,
      threshold: nonNegativeNumber(form.threshold),
      active: selected?.active !== false,
      imageUrls: imageUrlsToSave,
    };
    setProducts((all) =>
      selected ? all.map((row) => (row.id === selected.id ? p : row)) : [p, ...all],
    );
    setSaving(false);
    setDetailImages(imageUrlsToSave);
    setProductFormOrigin(wasEditing ? "edit" : "add");
    setSelected(p);
    setDialog("detail");
    notify(
      imageUploadFailed
        ? imageUploadConfigured
          ? "Product saved, but one or more images could not be uploaded."
          : "Product saved. Configure Cloudinary to upload images."
        : wasEditing
          ? "Product updated"
          : `Product added to ${productLocation}`,
    );
  };
  const toggleAvailability = () => {
    if (!selected) return;
    const nextActive = selected.active === false;
    const updated = { ...selected, active: nextActive };
    setProducts((all) => all.map((row) => (row.id === selected.id ? updated : row)));
    setSelected(updated);
    notify(
      nextActive
        ? "Product is available again"
        : "Product disabled. Existing references will still show its title as Not available.",
    );
    if (!nextActive) setDialog(null);
  };
  const transferStore = useOmmarce();
  const changeStock = async () => {
    const requested = Number(qty);
    if (!selected || !Number.isInteger(requested) || requested === 0) {
      notify(dialog === "adjust" ? "Enter a non-zero whole quantity" : "Enter a valid whole quantity");
      return;
    }
    const delta = dialog === "adjust" ? requested : Math.abs(requested);
    if (dialog !== "adjust" && requested < 0) {
      notify("Enter a positive whole quantity");
      return;
    }
    if (dialog === "adjust" && selected.stock + delta < 0) {
      notify("Stock cannot go below zero");
      return;
    }
    if (dialog === "transfer" && delta > selected.stock) {
      notify("Not enough stock to transfer");
      return;
    }
    if (dialog === 'transfer') {
      if (
        !destination ||
        destination === selected.location ||
        !transferStore.transferBranches.some(
          (branch) => branch.active && branch.name === destination,
        )
      ) {
        notify("Choose a destination branch");
        return;
      }
      if (await transferStore.createTransfer(selected.id,delta,destination,selectedLocation)) setDialog(null);
      return;
    }
    const type =
      dialog === "receive" ? "Received" : "Adjustment";
    if (!await transferStore.adjustStock(selected.id,delta,type)) return;
    notify("Stock updated");
    setDialog(null);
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
            setPage(1);
          }}
          placeholder="Search products or codes…"
          ariaLabel="Search products"
        />
      </MobilePageAction>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:hidden">
        <Metric
          label="Active products"
          value={String(scopedProducts.filter((p) => p.active !== false).length)}
          detail={
            scopedProducts.some((p) => p.active === false)
              ? `${scopedProducts.filter((p) => p.active === false).length} disabled`
              : "Catalog items"
          }
        />
        <Metric
          label="Units in stock"
          value={scopedProducts
            .filter((p) => p.active !== false)
            .reduce((n, p) => n + p.stock, 0)
            .toLocaleString()}
          detail={selectedLocation === "All locations" ? "Across active branches" : selectedLocation}
        />
        <Metric
          label="Need attention"
          value={String(
            scopedProducts.filter((p) => p.active !== false && p.stock <= p.threshold).length,
          )}
          detail="Low or out of stock"
        />
      </div>
      <div className="ommarce-inventory-desktop-metrics mb-6 hidden grid-cols-3 gap-6 md:grid">
        {[
          {
            Icon: Boxes,
            label: "Active products",
            value: String(scopedProducts.filter((product) => product.active !== false).length),
            detail: scopedProducts.some((product) => product.active === false)
              ? `${scopedProducts.filter((product) => product.active === false).length} disabled`
              : "Catalog items",
          },
          {
            Icon: PackageCheck,
            label: "Units in stock",
            value: scopedProducts
              .filter((product) => product.active !== false)
              .reduce((total, product) => total + product.stock, 0)
              .toLocaleString(),
            detail: selectedLocation === "All locations" ? "Across active branches" : selectedLocation,
          },
          {
            Icon: CircleAlert,
            label: "Need attention",
            value: String(
              scopedProducts.filter(
                (product) => product.active !== false && product.stock <= product.threshold,
              ).length,
            ),
            detail: "Low or out of stock",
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
              <p className="break-words text-sm font-bold tabular-nums">{value}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
        ))}
      </div>
      <Panel
        title={browserTab === "products" ? "Products" : browserTab === "stock" ? "Stock" : "Branches"}
        className="ommarce-inventory-panel bg-transparent"
        aside={
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "text-xs text-muted-foreground",
                browserTab === "products" && "md:hidden",
              )}
            >
              {browserTab === "products"
                ? `${rows.length} product${rows.length === 1 ? "" : "s"}`
                : `${branchOptions.length} branches`}
            </span>
            {browserTab === "products" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={mobileFiltersOpen}
                onClick={() => setMobileFiltersOpen(true)}
                className="rounded-full px-3 md:hidden"
              >
                <SlidersHorizontal className="size-4" />
                Filters
              </Button>
            )}
          </div>
        }
      >
        <div className="ommarce-inventory-tabs border-b border-border/50 px-4 pt-3 md:px-0">
          <div className="inline-flex items-center gap-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={browserTab === "products"}
              onClick={() => setBrowserTab("products")}
              className={cn(
                "h-8 rounded-none border-b-2 border-transparent px-0 text-xs font-semibold",
                browserTab === "products" && "border-primary text-foreground",
              )}
            >
              <Boxes className="size-3.5" />
              Products
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={browserTab === "stock"}
              onClick={() => setBrowserTab("stock")}
              className={cn(
                "h-8 rounded-none border-b-2 border-transparent px-0 text-xs font-semibold",
                browserTab === "stock" && "border-primary text-foreground",
              )}
            >
              <PackageCheck className="size-3.5" />
              Stock
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={browserTab === "branches"}
              onClick={() => setBrowserTab("branches")}
              className={cn(
                "h-8 rounded-none border-b-2 border-transparent px-0 text-xs font-semibold",
                browserTab === "branches" && "border-primary text-foreground",
              )}
            >
              <MapPin className="size-3.5" />
              Branches
            </Button>
          </div>
        </div>
        {browserTab === "products" ? (
          <>
            <div className="hidden p-4 md:block md:px-0">
              <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
                <label className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-border/70 px-3 focus-within:border-primary">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    aria-label="Search products or codes"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search products or codes…"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <InventoryFilter
                  label="Availability"
                  value={availability}
                  onChange={(value) => {
                    setAvailability(value);
                    setPage(1);
                  }}
                  options={["Active products", "Disabled products", "All products"]}
                />
                <InventoryFilter
                  label="Stock status"
                  value={status}
                  onChange={(value) => {
                    setStatus(value);
                    setPage(1);
                  }}
                  options={["All statuses", "In Stock", "Low Stock", "Out of Stock"]}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => open("history")}
                  className="h-10 shrink-0 rounded-xl xl:ml-auto"
                >
                  <History />
                  Movements
                </Button>
              </div>
            </div>
            {rows.length ? (
              <div className="space-y-3 p-4 md:px-0">
                {productView === "grid" && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleRows.map((product) => (
                      <InventoryProductCard
                        key={product.id}
                        product={product}
                        onSelect={() => open("detail", product)}
                      />
                    ))}
                  </div>
                )}
                {productView === "list" && (
                  <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
                    {visibleRows.map((product) => (
                      <InventoryProductListItem
                        key={product.id}
                        product={product}
                        onSelect={() => open("detail", product)}
                      />
                    ))}
                  </div>
                )}
                {productView === "table" && (
                  <>
                    <div className="hidden md:block">
                      <InventoryProductTable
                        products={visibleRows}
                        onSelect={(product) => open("detail", product)}
                      />
                    </div>
                    <div className="space-y-2 md:hidden">
                      {visibleRows.map((product) => (
                        <InventoryProductListItem
                          key={product.id}
                          product={product}
                          onSelect={() => open("detail", product)}
                        />
                      ))}
                    </div>
                  </>
                )}
                <Pager total={rows.length} page={page} setPage={setPage} />
              </div>
            ) : (
              <Empty text="No products match the current filters" />
            )}
          </>
        ) : browserTab === "stock" ? (
          <div className="space-y-3 p-4 md:px-0">
            <div className="mb-4">
              <p className="text-sm font-semibold">Stock management</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Receive, adjust, transfer, or review stock movements for a product.
              </p>
            </div>
            {visibleRows.length ? (
              <div className="space-y-3">
                {visibleRows.map((product) => {
                  const stockStatus = product.stock === 0
                    ? "Out of stock"
                    : product.stock <= product.threshold
                      ? "Low stock"
                      : "In stock";
                  const disabled = product.active === false;
                  return (
                    <section key={product.id} className="rounded-xl border border-border/60 p-3 sm:p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold">{product.name}</h3>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {product.location} · {stockStatus}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground">Available stock</p>
                          <p className="text-lg font-semibold tabular-nums">{product.stock.toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-border/40 pt-3">
                        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => open("receive", product)}>
                          <PackagePlus className="size-3.5" />
                          Receive
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => open("adjust", product)}>
                          <SlidersHorizontal className="size-3.5" />
                          Adjust
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => open("transfer", product)}>
                          <ArrowRightLeft className="size-3.5" />
                          Transfer
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => open("history", product)}>
                          <History className="size-3.5" />
                          History
                        </Button>
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <Empty text="No stock matches the current filters" />
            )}
            <Pager total={rows.length} page={page} setPage={setPage} />
          </div>
        ) : (
          <div className="p-4 md:px-0">
            <div className="mb-4">
              <p className="text-sm font-semibold">Browse branches</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Choose a branch to see its products, stock, and attention areas.
              </p>
            </div>
            <InventoryBranchCards
              branches={branchOptions.map(
                (name) =>
                  branchRecords.find((branch) => branch.name === name) ?? {
                    id: name,
                    name,
                    active: true,
                  },
              )}
              products={products}
              onSelect={(name) => {
                setSelectedLocation(name);
                setPage(1);
                setBrowserTab("products");
              }}
            />
          </div>
        )}
      </Panel>
      {mobileFiltersOpen && (
        <Dialog
          title="Filters"
          description="Narrow the product catalogue"
          onClose={() => setMobileFiltersOpen(false)}
          autoHeight
          footer={
            <Button type="button" onClick={() => setMobileFiltersOpen(false)} className="rounded-full px-6">
              Done
            </Button>
          }
        >
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Availability</span>
              <Select
                value={availability}
                onChange={(value) => {
                  setAvailability(value);
                  setPage(1);
                }}
                options={["Active products", "Disabled products", "All products"]}
                className="w-full"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Stock status</span>
              <Select
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={["All statuses", "In Stock", "Low Stock", "Out of Stock"]}
                className="w-full"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold">Sort products</span>
              <Select
                value={sort}
                onChange={setSort}
                options={[
                  "Name A–Z",
                  "Stock: low to high",
                  "Stock: high to low",
                  "Price: high to low",
                ]}
                className="w-full"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setMobileFiltersOpen(false);
                open("history");
              }}
              className="h-10 w-full justify-start rounded-xl"
            >
              <History />
              View movements
            </Button>
          </div>
        </Dialog>
      )}
      {transferPickerOpen && (
        <Dialog
          title="Transfer stock"
          description="Choose the product and branch you want to transfer from."
          onClose={() => setTransferPickerOpen(false)}
          autoHeight
        >
          <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
            {scopedProducts.filter((product) => product.active !== false && product.stock > 0).length ? (
              scopedProducts
                .filter((product) => product.active !== false && product.stock > 0)
                .map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => {
                      setTransferPickerOpen(false);
                      open("transfer", product);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 px-4 py-3 text-left hover:bg-muted/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">{product.location}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">{product.stock.toLocaleString()} units</span>
                  </button>
                ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No available stock to transfer.</p>
            )}
          </div>
        </Dialog>
      )}
      {dialog && (
        <Dialog
          title={
            {
              add: "Add product",
              edit: "Edit product",
              detail: selected?.name || "Product details",
              adjust: "Adjust stock",
              receive: "Record stock received",
              transfer: "Transfer stock",
              history: "Stock movement history",
            }[dialog]
          }
          centerTitle={dialog === "add"}
          onClose={closeDialog}
          onBack={
            dialog === "detail" && productFormOrigin
              ? () => open(productFormOrigin, selected || undefined)
              : undefined
          }
          wide={dialog === "history"}
          footer={
            dialog === "add" || dialog === "edit" ? (
              <Button
                type="submit"
                form="product-form"
                loading={saving}
                loadingText="Saving…"
                className="rounded-full px-6"
              >
                Save product
              </Button>
            ) : selected && dialog !== "detail" && dialog !== "history" ? (
              <Button
                type="button"
                onClick={changeStock}
                loadingText={dialog === "transfer" ? "Transferring…" : "Updating…"}
                className="rounded-full px-6"
              >
                Confirm {dialog === "transfer" ? "transfer" : "stock change"}
              </Button>
            ) : undefined
          }
        >
          {dialog === "add" || dialog === "edit" ? (
            <form
              id="product-form"
              onSubmit={(e) => {
                e.preventDefault();
                saveProduct();
              }}
              className="space-y-5"
            >
              {selectedLocation === "All locations" ? (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    {dialog === "edit" ? "Edit product in" : "Add product to"}
                  </span>
                  <Select
                    className="w-full"
                    value={form.location}
                    onChange={(v) => setForm({ ...form, location: v })}
                    options={branchNames}
                  />
                </label>
              ) : (
                <p className="text-base font-semibold">{selectedLocation}</p>
              )}
              <ProductImagePicker
                images={imagePreviews}
                onSelect={selectImages}
                onRemove={removeImage}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Product name"
                  required
                  value={form.name}
                  onChange={(v) => setForm({ ...form, name: v })}
                />
                <Field
                  label="Unique code"
                  required
                  value={form.code}
                  onChange={(v) => setForm({ ...form, code: v })}
                />
                {selected && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold">Category</span>
                    <Select
                      className="w-full"
                      value={form.category}
                      onChange={(v) => setForm({ ...form, category: v })}
                      options={productCategories}
                    />
                  </label>
                )}
                <Field
                  label="Quantity in stock"
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(v) => setForm({ ...form, stock: v })}
                />
                {selected && (
                  <Field
                    label="Low stock alert level"
                    type="number"
                    min={0}
                    value={form.threshold}
                    onChange={(v) => setForm({ ...form, threshold: v })}
                  />
                )}
                <Field
                  label="Purchase price (UGX)"
                  type="number"
                  min={0}
                  value={form.buy}
                  onChange={(v) => setForm({ ...form, buy: v })}
                />
                <Field
                  label="Selling price (UGX)"
                  type="number"
                  min={0}
                  value={form.price}
                  onChange={(v) => setForm({ ...form, price: v })}
                />
              </div>
            </form>
          ) : dialog === "detail" && selected ? (
            <div>
              {detailImages.length > 0 && (
                <div className="mb-6 grid gap-3 sm:grid-cols-3">
                  {detailImages.map((src, index) => (
                    <img
                      key={src}
                      src={src}
                      alt={`${selected.name} preview ${index + 1}`}
                      className="aspect-[4/3] w-full rounded-xl border border-border object-cover"
                    />
                  ))}
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Product code", selected.code],
                  ["Category", selected.category],
                  ["Branch", selected.location],
                  ["Availability", selected.active === false ? "Not available" : "Available"],
                  ["Available stock", String(selected.stock)],
                  ["Purchase price", money(selected.buy)],
                  ["Selling price", money(selected.price)],
                  ["Discount", `${selected.discount}%`],
                  ["Current selling price", money(selected.price * (1 - selected.discount / 100))],
                ].map(([k, v]) => (
                  <div key={k} className="border-b border-border pb-3">
                    <p className="text-xs text-muted-foreground">{k}</p>
                    <p className="mt-1 text-sm font-semibold">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button onClick={() => open("edit", selected)}>
                  <Pencil />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  onClick={() => open("receive", selected)}
                  disabled={selected.active === false}
                >
                  <PackagePlus />
                  Receive stock
                </Button>
                <Button
                  variant="outline"
                  onClick={() => open("adjust", selected)}
                  disabled={selected.active === false}
                >
                  <SlidersHorizontal />
                  Adjust stock
                </Button>
                <Button
                  variant="outline"
                  onClick={() => open("transfer", selected)}
                  disabled={selected.active === false}
                >
                  <ArrowRightLeft />
                  Transfer
                </Button>
                <Button
                  variant={selected.active === false ? "default" : "destructive"}
                  onClick={toggleAvailability}
                >
                  {selected.active === false ? "Restore product" : "Disable product"}
                </Button>
              </div>
            </div>
          ) : dialog === "history" ? (
            <div className="-mx-6 -my-6">
              <DataTable headers={["Product", "Type", "Change", "Branch", "Date"]}>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <Cell>{m.product}</Cell>
                    <Cell>
                      <Badge>{m.type}</Badge>
                    </Cell>
                    <Cell className="font-semibold">
                      {m.qty > 0 ? "+" : ""}
                      {m.qty}
                    </Cell>
                    <Cell>{m.location}</Cell>
                    <Cell className="text-muted-foreground">{m.date}</Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
          ) : selected ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {selected.name} · {selected.stock} currently in stock at {selected.location}
              </p>
              <Field
                label={
                  dialog === "adjust"
                    ? "Quantity change (use a negative number to subtract)"
                    : "Quantity"
                }
                type="number"
                value={qty}
                onChange={setQty}
              />
              {dialog === "transfer" && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">Destination</span>
                  <Select
                    className="w-full"
                    value={destination}
                    onChange={setDestination}
                    options={transferStore.transferBranches.filter(b => b.active && b.name !== selected.location).map(b => b.name)}
                  />
                </label>
              )}
            </div>
          ) : (
            <Empty />
          )}
        </Dialog>
      )}
    </>
  );
}

function InventoryFilter({
  label,
  value,
  onChange,
  options,
  icon: Icon = Filter,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  icon?: typeof Filter;
}) {
  return (
    <label className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border/70 px-3 font-medium text-muted-foreground">
      <Icon className="size-3.5" />
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="max-w-[150px] bg-transparent text-sm font-medium text-foreground outline-none"
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function inventoryProductStatus(product: Product) {
  return product.active === false
    ? "Not available"
    : product.stock === 0
      ? "Out of stock"
      : product.stock <= product.threshold
        ? "Low stock"
        : "In stock";
}

function inventoryProductStatusClass(product: Product) {
  return product.active === false || product.stock <= product.threshold
    ? "text-primary"
    : "text-muted-foreground";
}

function InventoryProductCard({ product, onSelect }: { product: Product; onSelect: () => void }) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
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
        className="min-w-0 rounded-2xl border border-border/60 p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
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
              <p className="truncate text-sm font-semibold">{product.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {productMetaLabel(product)}
              </p>
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 text-[10px] font-semibold",
              inventoryProductStatusClass(product),
            )}
          >
            {inventoryProductStatus(product)}
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">Stock</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">
              {product.stock.toLocaleString()}
              <span className="ml-1 text-[11px] font-medium text-muted-foreground">units</span>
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

function InventoryProductListItem({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: () => void;
}) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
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
            {product.stock.toLocaleString()} units
          </span>
          <span
            className={cn(
              "mt-0.5 block text-[10px] font-medium",
              inventoryProductStatusClass(product),
            )}
          >
            {inventoryProductStatus(product)}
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

function InventoryProductTable({
  products,
  onSelect,
}: {
  products: Product[];
  onSelect: (product: Product) => void;
}) {
  return (
    <div className="ommarce-responsive-table-wrap overflow-x-auto rounded-2xl border border-border/60">
        <table className="ommarce-responsive-table ommarce-inventory-product-table w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr className="bg-muted/20">
              {["Product", "Branch", "Stock", "Status", "Discount", "Selling price"].map(
                (heading) => (
                  <th
                    key={heading}
                    className={cn(
                      "border-b border-border/60 px-3 py-2.5 font-semibold text-muted-foreground",
                      heading !== "Product" && "text-right",
                    )}
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr
                key={product.id}
                role="button"
                tabIndex={0}
                aria-label={`Open product ${product.name}`}
                onClick={() => onSelect(product)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(product);
                  }
                }}
                className="cursor-pointer transition-colors hover:bg-muted/20 focus:outline-none focus-visible:bg-muted/30"
              >
                <td className="border-b border-border/45 px-3 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground"
                    >
                      <ImageThumbnail
                        src={product.imageUrls?.[0]}
                        alt={`${product.name} image`}
                        className="rounded-lg"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="truncate font-semibold text-foreground hover:text-primary">
                        {product.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                        {productMetaLabel(product)}
                      </span>
                    </span>
                  </div>
                </td>
                <td className="border-b border-border/45 px-3 py-3 text-right text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3 text-primary" />
                    {product.location}
                  </span>
                </td>
                <td
                  className={cn(
                    "border-b border-border/45 px-3 py-3 text-right font-semibold tabular-nums",
                    product.stock <= product.threshold && "text-primary",
                  )}
                >
                  {product.stock.toLocaleString()}
                </td>
                <td
                  className={cn(
                    "border-b border-border/45 px-3 py-3 text-right font-medium",
                    inventoryProductStatusClass(product),
                  )}
                >
                  {inventoryProductStatus(product)}
                </td>
                <td className="border-b border-border/45 px-3 py-3 text-right font-medium tabular-nums">
                  {product.discount ? `-${product.discount}%` : "—"}
                </td>
                <td className="border-b border-border/45 px-3 py-3 text-right font-semibold tabular-nums">
                  {money(product.price * (1 - product.discount / 100))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
    </div>
  );
}

function InventoryBranchCards({
  branches,
  products,
  onSelect,
}: {
  branches: Branch[];
  products: Product[];
  onSelect: (name: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {branches.map((branch) => {
        const branchProducts = products.filter(
          (product) => product.active !== false && product.location === branch.name,
        );
        const units = branchProducts.reduce((sum, product) => sum + product.stock, 0);
        const low = branchProducts.filter((product) => product.stock <= product.threshold).length;
        const value = branchProducts.reduce((sum, product) => sum + productStockValue(product), 0);
        return (
          <div key={branch.id} className="rounded-2xl border border-border/60">
            <button
              type="button"
              onClick={() => onSelect(branch.name)}
              className="group w-full p-3 text-left transition-colors hover:bg-muted/20"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-8 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
                  {branch.imageUrls?.[0] ? (
                    <img src={branch.imageUrls[0]} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <MapPin className="size-4" />
                  )}
                </span>
                <ArrowRight className="mt-1 size-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-3 truncate text-sm font-semibold">{branch.name}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {branchProducts.length} product{branchProducts.length === 1 ? "" : "s"} ·{" "}
                {units.toLocaleString()} units
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {low ? `${low} need${low === 1 ? "s" : ""} attention` : "Stock looks healthy"}
                </span>
                <span className="text-[11px] font-semibold tabular-nums">{money(value)}</span>
              </div>
              {!branch.active && (
                <span className="mt-2 block text-[10px] font-semibold text-primary">
                  Inactive branch
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
