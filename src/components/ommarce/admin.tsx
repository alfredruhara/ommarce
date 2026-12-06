import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Plus,
  CalendarDays,
  Download,
  SlidersHorizontal,
  Pencil,
  Power,
  UsersRound,
  Store,
  Check,
  X,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessUsers } from "./access-users";
import { FeedbackSettings } from "./feedback-settings";
import { useAccess } from "@/lib/access-context";
import { useAuth } from "@/lib/auth-context";
import { useOmmarce } from "@/lib/ommarce-context";
import { useWorkspacePreferences } from "@/lib/workspace-preferences-context";
import { userFacingError } from "@/lib/user-facing-error";
import { money, productStockValue, saleBalance, saleIsActive, roles, type Branch, type Member } from "@/lib/ommarce-data";
import { recordDate } from "./date-filter";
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
  Empty,
  MobileHeaderSearch,
} from "./shared";
const permissions = [
  "View inventory",
  "Add products",
  "Adjust stock",
  "Transfer stock",
  "Create sales",
  "Apply discounts",
  "Record payments",
  "View debts",
  "View reports",
  "View profit information",
  "Manage users",
];
export const Users = AccessUsers;

function AccountSettings() {
  const { user, updatePassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!user) {
    return <p className="text-sm text-muted-foreground">Sign in to manage your account.</p>;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Your new password must be at least 6 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      await updatePassword(password);
      setPassword("");
      setConfirmation("");
      setSuccess("Your password has been changed.");
    } catch (cause) {
      console.error("Could not update password", cause);
      setError(userFacingError(cause, "Could not change your password. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl space-y-8">
      <section>
        <h2 className="text-sm font-bold text-foreground">Account</h2>
        <div className="mt-3 border-y border-border/50 py-4">
          <p className="text-xs text-muted-foreground">Signed in as</p>
          <p className="mt-1 break-all text-sm font-medium">{user?.email ?? "Your account"}</p>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-bold text-foreground">Change password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a new password for your Ommarce account.
        </p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">New password</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Confirm new password</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.currentTarget.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
            />
          </label>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          {success && <p className="text-sm text-success" role="status">{success}</p>}
          <Button type="submit" loading={busy} loadingText="Changing password…">
            Change password
          </Button>
        </form>
      </section>
    </div>
  );
}

const permissionsForRole = (role: string) =>
  role === "Manager"
    ? ["View inventory", "View debts", "View reports"]
    : role === "Super Admin"
      ? permissions
      : permissions.slice(0, 6);

function AdminTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="ommarce-data-table w-full min-w-[640px] table-fixed text-left text-xs">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="border-b border-border/70 px-2 py-2 text-left font-medium text-muted-foreground"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}

function AdminTableCell({
  children,
  align = "left",
  className = "",
}: {
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <td
      className={`break-words border-b border-border/45 px-2 py-2.5 ${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      {children}
    </td>
  );
}

function AdminSection({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-3 pb-3">
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function LegacyUsers({
  embedded = false,
  openAdd = false,
  onAddOpened,
}: {
  embedded?: boolean;
  openAdd?: boolean;
  onAddOpened?: () => void;
}) {
  const { members, setMembers, notify, branches } = useOmmarce();
  const branchRecords = branches;
  const { productView: view } = useWorkspacePreferences();
  const [dialog, setDialog] = useState<"add" | "detail" | "edit" | null>(null);
  const [selected, setSelected] = useState<Member | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "Manager",
    location: "",
  });
  const rows = members;
  useEffect(() => {
    if (!openAdd) return;
    setSelected(null);
    setForm({
      name: "",
      email: "",
      role: "Manager",
      location: branches[0]?.name ?? "",
    });
    setDialog("add");
    onAddOpened?.();
  }, [onAddOpened, openAdd]);
  const initials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  const openDetail = (member: Member) => {
    setSelected(member);
    setDialog("detail");
  };
  const userList = (
    <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
      {rows.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => openDetail(m)}
          className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/20"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-semibold text-muted-foreground">
            {initials(m.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{m.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{m.email}</p>
          </div>
          <div className="hidden min-w-36 sm:block">
            <p className="truncate text-xs font-medium">{m.role}</p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">{m.location}</p>
          </div>
          <Badge>{m.active ? "Active" : "Inactive"}</Badge>
        </button>
      ))}
    </div>
  );
  const userCards = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => openDetail(m)}
          className="rounded-2xl border border-border/60 p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/20"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-semibold text-muted-foreground">
                {initials(m.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{m.name}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{m.email}</p>
              </div>
            </div>
            <Badge>{m.active ? "Active" : "Inactive"}</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/50 pt-3">
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">Role</p>
              <p className="mt-1 truncate text-xs font-medium">{m.role}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-muted-foreground">Branch</p>
              <p className="mt-1 truncate text-xs font-medium">{m.location}</p>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
  const userTable = (
    <AdminTable headers={["User", "Role", "Branch", "Status"]}>
      <tbody>
        {rows.map((m) => (
          <tr
            key={m.id}
            role="button"
            tabIndex={0}
            onClick={() => openDetail(m)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDetail(m);
              }
            }}
            className="group cursor-pointer transition-colors hover:bg-muted/20 focus:outline-none focus-visible:bg-muted/20"
          >
            <AdminTableCell>
              <span className="font-semibold text-foreground underline decoration-border underline-offset-4 group-hover:text-primary">
                {m.name}
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                {m.email}
              </span>
            </AdminTableCell>
            <AdminTableCell>{m.role}</AdminTableCell>
            <AdminTableCell>{m.location}</AdminTableCell>
            <AdminTableCell>
              <Badge>{m.active ? "Active" : "Inactive"}</Badge>
            </AdminTableCell>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
  return (
    <>
      {!embedded && (
        <div className="mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
              Administration
            </p>
            <h1 className="mt-1 text-xl font-semibold">Users</h1>
          </div>
        </div>
      )}
      <AdminSection
        title="Users"
        aside={
          <span className="text-xs text-muted-foreground">
            {members.length} users · {members.filter((m) => m.active).length} active
          </span>
        }
      >
        {rows.length ? (
          <>
            {view === "grid" && <div className="pt-1">{userCards}</div>}
            {view === "list" && <div className="pt-1">{userList}</div>}
            {view === "table" && (
              <>
                <div className="hidden pt-1 md:block">{userTable}</div>
                <div className="pt-1 md:hidden">{userList}</div>
              </>
            )}
          </>
        ) : (
          <Empty text="No users found" />
        )}
      </AdminSection>
      {(dialog === "add" || dialog === "edit") && (
        <Dialog
          title={dialog === "add" ? "Add user" : "Edit user"}
          description={dialog === "add" ? "Add a user and choose their role." : "Update this user."}
          onClose={() => setDialog(null)}
          autoHeight
          footer={
            <div className="flex w-full justify-center">
              <Button type="submit" form="user-form" className="min-w-32 rounded-full px-8">
                Save
              </Button>
            </div>
          }
        >
          <form
            id="user-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.name || !form.email) return;
              const m: Member = {
                id: selected?.id || `U${Date.now()}`,
                name: form.name,
                email: form.email,
                role: form.role,
                location: form.location,
                active: selected?.active ?? true,
              };
              setMembers((all) =>
                dialog === "edit" ? all.map((row) => (row.id === m.id ? m : row)) : [m, ...all],
              );
              notify(dialog === "add" ? "User added" : "User updated");
              setDialog(null);
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <Field
              label="Full name"
              required
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
            />
            <Field
              label="Email"
              type="email"
              required
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />
            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-semibold">Role</span>
              <Select
                className="w-full"
                value={form.role}
                onChange={(v) => setForm({ ...form, role: v })}
                options={roles}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-semibold">Assigned branch</span>
              <Select
                className="w-full"
                value={form.location}
                onChange={(v) => setForm({ ...form, location: v })}
                options={["All branches", ...branchRecords.map((branch) => branch.name)]}
              />
            </label>
          </form>
        </Dialog>
      )}
      {dialog === "detail" && selected && (
        <Dialog
          title={selected.name}
          description={selected.email}
          onClose={() => setDialog(null)}
          autoHeight
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-xs font-semibold text-muted-foreground">
                {initials(selected.name)}
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Account status
                </p>
                <div className="mt-1">
                  <Badge>{selected.active ? "Active" : "Inactive"}</Badge>
                </div>
              </div>
            </div>
            <div className="divide-y divide-border/60 rounded-2xl border border-border/60 px-3">
              <div className="flex items-center justify-between gap-4 py-3">
                <span className="text-muted-foreground">Role</span>
                <strong className="text-right">{selected.role}</strong>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <span className="text-muted-foreground">Branch</span>
                <strong className="text-right">{selected.location}</strong>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  setForm({
                    name: selected.name,
                    email: selected.email,
                    role: selected.role,
                    location: selected.location,
                  });
                  setDialog("edit");
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  if (
                    !window.confirm(
                      `${selected.active ? "Deactivate" : "Activate"} ${selected.name}?`,
                    )
                  )
                    return;
                  setMembers((all) =>
                    all.map((m) => (m.id === selected.id ? { ...m, active: !m.active } : m)),
                  );
                  notify("User status updated");
                  setDialog(null);
                }}
              >
                {selected.active ? "Deactivate" : "Activate"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Roles() {
  const [selectedRole, setSelectedRole] = useState(roles[0] ?? "Super Admin");
  const [access, setAccess] = useState<string[]>(permissionsForRole(roles[0] ?? "Super Admin"));
  const changeRole = (role: string) => {
    setSelectedRole(role);
    setAccess(permissionsForRole(role));
  };
  return (
    <AdminSection
      title="Roles"
      aside={<span className="text-xs text-muted-foreground">{roles.length} roles</span>}
    >
      <div className="grid gap-6 pt-1 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Role</span>
            <Select
              label="Role"
              className="w-full"
              value={selectedRole}
              onChange={changeRole}
              options={roles}
            />
          </label>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Review access granted to this role.
          </p>
        </div>
        <div>
          <p className="mb-3 text-xs text-muted-foreground">Permissions</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {permissions.map((permission) => (
              <label
                key={permission}
                className="flex items-center gap-2 rounded-md border border-border px-3 py-2.5 text-xs transition-colors has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5"
              >
                <input
                  type="checkbox"
                  disabled
                  checked={access.includes(permission)}
                  onChange={() =>
                    setAccess((current) =>
                      current.includes(permission)
                        ? current.filter((item) => item !== permission)
                        : [...current, permission],
                    )
                  }
                  className="accent-primary"
                />
                {permission}
              </label>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Role permissions are enforced for all accounts.
          </p>
        </div>
      </div>
    </AdminSection>
  );
}
export function Branches({
  openAdd = false,
  onAddOpened,
}: {
  openAdd?: boolean;
  onAddOpened?: () => void;
}) {
  const {
    branches,
    setBranches,
    products,
    setProducts,
    sales,
    setSales,
    transfers,
    setTransfers,
    movements,
    setMovements,
    members,
    setMembers,
    notify,
  } = useOmmarce();
  const { selectedLocation, setSelectedLocation, productView: view } = useWorkspacePreferences();
  const branchRecords = branches;
  const [dialog, setDialog] = useState<"add" | "edit" | null>(null);
  const [selected, setSelected] = useState<Branch | null>(null);
  const [branchDeleteTarget, setBranchDeleteTarget] = useState<Branch | null>(null);
  const [name, setName] = useState("");
  const updateBranches = (updater: (current: Branch[]) => Branch[]) => {
    setBranches((current) => updater(current));
  };
  const statsFor = (branch: Branch) => {
    const branchProducts = products.filter(
      (product) => product.location === branch.name && product.active !== false,
    );
    return {
      stock: branchProducts.reduce((total, product) => total + product.stock, 0),
      products: branchProducts.length,
      users: members.filter((member) => member.location === branch.name).length,
    };
  };
  const openBranch = (next: "add" | "edit", branch?: Branch) => {
    setSelected(branch ?? null);
    setName(branch?.name ?? "");
    setDialog(next);
  };
  useEffect(() => {
    if (!openAdd) return;
    setSelected(null);
    setName("");
    setDialog("add");
    onAddOpened?.();
  }, [onAddOpened, openAdd]);
  const closeBranch = () => {
    setDialog(null);
    setSelected(null);
    setName("");
  };
  const saveBranch = () => {
    const nextName = name.trim();
    if (!nextName) {
      notify("Branch name is required");
      return;
    }
    if (
      selected?.name === "Main Branch" &&
      nextName.toLowerCase() !== "main branch".toLowerCase()
    ) {
      notify("Main Branch cannot be renamed");
      return;
    }
    if (
      branchRecords.some(
        (branch) =>
          branch.id !== selected?.id && branch.name.toLowerCase() === nextName.toLowerCase(),
      )
    ) {
      notify("That branch already exists");
      return;
    }
    const previousName = selected?.name;
    const branch: Branch = {
      id: selected?.id ?? `BR-${Date.now()}`,
      name: nextName,
      active: selected?.active ?? true,
    };
    updateBranches((current) =>
      selected ? current.map((row) => (row.id === branch.id ? branch : row)) : [branch, ...current],
    );
    if (previousName && previousName !== nextName) {
      setProducts((current) =>
        current.map((product) =>
          product.location === previousName ? { ...product, location: nextName } : product,
        ),
      );
      setSales((current) =>
        current.map((sale) =>
          sale.location === previousName ? { ...sale, location: nextName } : sale,
        ),
      );
      setTransfers((current) =>
        current.map((transfer) => ({
          ...transfer,
          from: transfer.from === previousName ? nextName : transfer.from,
          to: transfer.to === previousName ? nextName : transfer.to,
        })),
      );
      setMovements((current) =>
        current.map((movement) =>
          movement.location === previousName ? { ...movement, location: nextName } : movement,
        ),
      );
      setMembers((current) =>
        current.map((member) =>
          member.location === previousName ? { ...member, location: nextName } : member,
        ),
      );
      if (selectedLocation === previousName) setSelectedLocation(nextName);
    }
    notify(selected ? "Branch updated" : "Branch created");
    closeBranch();
  };
  const toggleBranch = (branch: Branch) => {
    if (branch.name === "Main Branch") {
      notify("Main Branch is protected");
      return;
    }
    updateBranches((current) =>
      current.map((row) => (row.id === branch.id ? { ...row, active: !row.active } : row)),
    );
    if (branch.active && selectedLocation === branch.name) setSelectedLocation("All locations");
    notify(branch.active ? "Branch turned off" : "Branch restored");
  };
  const requestBranchDelete = (branch: Branch) => {
    if (branch.name === "Main Branch") {
      notify("Main Branch cannot be deleted");
      return;
    }
    if (products.some((product) => product.location === branch.name)) {
      notify("Move this branch's products before deleting the branch");
      return;
    }
    setBranchDeleteTarget(branch);
  };
  const deleteBranch = () => {
    if (!branchDeleteTarget || branchDeleteTarget.name === "Main Branch") return;
    updateBranches((current) => current.filter((branch) => branch.id !== branchDeleteTarget.id));
    if (selectedLocation === branchDeleteTarget.name) setSelectedLocation("All locations");
    notify("Branch deleted");
    setBranchDeleteTarget(null);
  };
  const branchList = (
    <div className="divide-y divide-border/50 rounded-2xl border border-border/60">
      {branchRecords.map((branch) => {
        const stats = statsFor(branch);
        return (
          <div key={branch.id} className="flex items-center gap-3 px-3 py-3 text-left">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
              <Store className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{branch.name}</p>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                {stats.products} products · {stats.stock.toLocaleString()} units · {stats.users}{" "}
                users
              </p>
            </div>
            <Badge>{branch.active ? "Active" : "Inactive"}</Badge>
            {branch.name === "Main Branch" ? (
              <span className="text-[10px] font-medium text-muted-foreground">Primary</span>
            ) : (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${branch.name}`}
                  onClick={() => openBranch("edit", branch)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${branch.name}`}
                  title={`Delete ${branch.name}`}
                  onClick={() => requestBranchDelete(branch)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
  const branchCards = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {branchRecords.map((branch) => {
        const stats = statsFor(branch);
        return (
          <div key={branch.id} className="rounded-2xl border border-border/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-muted text-primary">
                <Store className="size-4" />
              </span>
              <Badge>{branch.active ? "Active" : "Inactive"}</Badge>
            </div>
            <p className="mt-3 truncate text-sm font-semibold">{branch.name}</p>
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border/50 pt-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Products</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">{stats.products}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Stock</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">{stats.stock}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Users</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">{stats.users}</p>
              </div>
            </div>
            {branch.name === "Main Branch" ? (
              <p className="mt-4 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
                Primary branch · protected
              </p>
            ) : (
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 justify-center"
                  onClick={() => openBranch("edit", branch)}
                >
                  <Pencil />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={branch.active ? `Turn off ${branch.name}` : `Restore ${branch.name}`}
                  title={branch.active ? `Turn off ${branch.name}` : `Restore ${branch.name}`}
                  onClick={() => toggleBranch(branch)}
                >
                  <Power />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${branch.name}`}
                  title={`Delete ${branch.name}`}
                  onClick={() => requestBranchDelete(branch)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
  const branchTable = (
    <AdminTable headers={["Branch", "Products", "Stock", "Users", "Status", ""]}>
      <tbody>
        {branchRecords.map((branch) => {
          const stats = statsFor(branch);
          return (
            <tr key={branch.id} className="transition-colors hover:bg-muted/20">
              <AdminTableCell>
                <p className="font-semibold">{branch.name}</p>
              </AdminTableCell>
              <AdminTableCell align="right" className="tabular-nums">
                {stats.products}
              </AdminTableCell>
              <AdminTableCell align="right" className="tabular-nums">
                {stats.stock.toLocaleString()}
              </AdminTableCell>
              <AdminTableCell align="right" className="tabular-nums">
                {stats.users}
              </AdminTableCell>
              <AdminTableCell>
                <Badge>{branch.active ? "Active" : "Inactive"}</Badge>
              </AdminTableCell>
              <AdminTableCell align="right">
                {branch.name === "Main Branch" ? (
                  <span className="text-[10px] font-medium text-muted-foreground">Protected</span>
                ) : (
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${branch.name}`}
                      onClick={() => openBranch("edit", branch)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={
                        branch.active ? `Turn off ${branch.name}` : `Restore ${branch.name}`
                      }
                      onClick={() => toggleBranch(branch)}
                    >
                      <Power />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${branch.name}`}
                      title={`Delete ${branch.name}`}
                      onClick={() => requestBranchDelete(branch)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </AdminTableCell>
            </tr>
          );
        })}
      </tbody>
    </AdminTable>
  );
  return (
    <AdminSection
      title="Branches"
      aside={
        <span className="text-xs text-muted-foreground">{branchRecords.length} locations</span>
      }
    >
      {view === "grid" && <div className="pt-1">{branchCards}</div>}
      {view === "list" && <div className="pt-1">{branchList}</div>}
      {view === "table" && (
        <>
          <div className="hidden pt-1 md:block">{branchTable}</div>
          <div className="pt-1 md:hidden">{branchList}</div>
        </>
      )}
      {dialog && (
        <Dialog
          title={dialog === "add" ? "Add branch" : "Edit branch"}
          description="Keep inventory and sales organized by location."
          onClose={closeBranch}
          autoHeight
          footer={
            <div className="flex w-full justify-center">
              <Button type="button" onClick={saveBranch} className="min-w-32 rounded-full px-8">
                Save
              </Button>
            </div>
          }
        >
          <Field
            label="Branch name"
            required
            value={name}
            onChange={setName}
            placeholder="e.g. West End Store"
          />
          {selected?.name === "Main Branch" && (
            <p className="mt-3 text-xs text-muted-foreground">
              Main Branch is the protected primary location and cannot be renamed.
            </p>
          )}
        </Dialog>
      )}
      {branchDeleteTarget && (
        <Dialog
          title={`Delete ${branchDeleteTarget.name}?`}
          description="This action cannot be undone."
          onClose={() => setBranchDeleteTarget(null)}
          autoHeight
          footer={
            <div className="flex justify-center gap-2">
              <Button type="button" variant="outline" onClick={() => setBranchDeleteTarget(null)}>
                Cancel
              </Button>
              <Button type="button" variant="destructive" onClick={deleteBranch}>
                <Trash2 />
                Delete branch
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted-foreground">
            {branchDeleteTarget.name} has no products assigned to it and can be safely removed. Main
            Branch is always kept.
          </p>
        </Dialog>
      )}
    </AdminSection>
  );
}
export function Reports() {
  const { sales, products, payments, movements, transfers, branches } = useOmmarce();
  const { selectedLocation } = useWorkspacePreferences();
  const branchRecords = branches;
  const branchNames = branchRecords.map((branch) => branch.name);
  const reportOptions = [
    "Sales",
    "Revenue",
    "Profit",
    "Inventory",
    "Stock Movement",
    "Customer Debts",
    "Payments",
    "Branches",
  ];
  const rangeOptions = ["All Time", "Today", "This Week", "This Month", "Custom Range"];
  const [range, setRange] = useState("All Time");
  const [report, setReport] = useState("Sales");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [end, range, report, search, selectedLocation, start]);

  const matches = (...values: unknown[]) => {
    const query = search.trim().toLowerCase();
    return !query || values.some((value) => String(value).toLowerCase().includes(query));
  };

  const inRange = (createdAt?: string) => {
    const now = new Date();
    const value = recordDate(createdAt);
    const days = (now.getTime() - value.getTime()) / 86400000;
    if (range === "Today") return days < 1 && value.getDate() === now.getDate();
    if (range === "This Week") return days < 7;
    if (range === "This Month")
      return value.getMonth() === now.getMonth() && value.getFullYear() === now.getFullYear();
    if (range === "Custom Range")
      return (!start || value >= new Date(start)) && (!end || value <= new Date(end + "T23:59:59"));
    return true;
  };

  const scopedSales = sales.filter(
    (sale) =>
      saleIsActive(sale) &&
      (selectedLocation === "All locations" || sale.location === selectedLocation),
  );
  const scopedSaleIds = new Set(scopedSales.map((sale) => sale.id));
  const scopedProducts = products.filter(
    (product) => selectedLocation === "All locations" || product.location === selectedLocation,
  );
  const scopedMovements = movements.filter(
    (movement) => selectedLocation === "All locations" || movement.location === selectedLocation,
  );
  const scopedTransfers = transfers.filter(
    (transfer) =>
      selectedLocation === "All locations" ||
      transfer.from === selectedLocation ||
      transfer.to === selectedLocation,
  );
  const visibleSales = scopedSales
    .filter((sale) => inRange(sale.createdAt))
    .filter((sale) => matches(sale.id, sale.customer, sale.location, sale.paymentStatus));
  const scopedTransferIds = new Set(scopedTransfers.map((transfer) => transfer.id));
  const visiblePayments = payments
    .filter((payment) =>
      selectedLocation === "All locations" ||
      (payment.saleId ? scopedSaleIds.has(payment.saleId) : false) ||
      (payment.transferId ? scopedTransferIds.has(payment.transferId) : false) ||
      (payment.saleId == null && payment.transferId == null &&
        scopedSales.some((sale) => sale.customer === payment.customer)),
    )
    .filter((payment) => !payment.voidedAt)
    .filter((payment) => inRange(payment.createdAt))
    .filter((payment) => matches(payment.id, payment.customer, payment.saleId, payment.method));
  const visibleMovements = scopedMovements
    .filter((movement) => inRange(movement.createdAt))
    .filter((movement) =>
      matches(movement.product, movement.type, movement.location, movement.date),
    );
  const visibleTransfers = scopedTransfers.filter((transfer) => inRange(transfer.createdAt));
  const visibleProducts = scopedProducts.filter((product) =>
    matches(product.name, product.code, product.category, product.location),
  );
  const debtRows = visibleSales.filter((sale) => sale.total > sale.paid);
  const branchRows = branchNames
    .filter((name) => selectedLocation === "All locations" || name === selectedLocation)
    .filter((name) => matches(name))
    .map((name) => {
      const branchProducts = products.filter(
        (product) => product.active !== false && product.location === name,
      );
      const branchSales = scopedSales.filter(
        (sale) => sale.location === name && inRange(sale.createdAt) && matches(sale.id, sale.customer),
      );
      return {
        name,
        stock: branchProducts.reduce((total, product) => total + product.stock, 0),
        stockValue: branchProducts.reduce(
          (total, product) => total + productStockValue(product),
          0,
        ),
        sales: branchSales.reduce((total, sale) => total + sale.total, 0),
        transfers: visibleTransfers.filter(
          (transfer) => transfer.from === name || transfer.to === name,
        ).length,
      };
    });
  const revenue = visiblePayments.reduce((n, p) => n + p.amount, 0);
  const total = visibleSales.reduce((n, s) => n + s.total, 0);
  const profit = visibleSales.reduce(
    (n, s) =>
      n +
      s.items.reduce((sum, i) => {
        const p = products.find((p) => p.id === i.productId);
        return sum + (i.price - (p?.buy || 0)) * i.qty;
      }, 0),
    0,
  );
  const outstanding = visibleSales.filter(saleIsActive).reduce((n, sale) => n + saleBalance(sale), 0);
  const reportCount =
    report === "Inventory"
      ? visibleProducts.length
      : report === "Stock Movement"
        ? visibleMovements.length
        : report === "Customer Debts"
          ? debtRows.length
          : report === "Payments"
            ? visiblePayments.length
            : report === "Branches"
              ? branchRows.length
              : visibleSales.length;
  const pageSize = 8;
  const pageStart = (page - 1) * pageSize;
  const pagedSales = visibleSales.slice(pageStart, pageStart + pageSize);
  const pagedProducts = visibleProducts.slice(pageStart, pageStart + pageSize);
  const pagedMovements = visibleMovements.slice(pageStart, pageStart + pageSize);
  const pagedDebts = debtRows.slice(pageStart, pageStart + pageSize);
  const pagedPayments = visiblePayments.slice(pageStart, pageStart + pageSize);
  const pagedBranches = branchRows.slice(pageStart, pageStart + pageSize);
  const productStatus = (product: (typeof products)[number]) =>
    product.active === false
      ? "Not available"
      : product.stock === 0
        ? "Out of Stock"
        : product.stock <= product.threshold
          ? "Low Stock"
          : "In Stock";

  const mobileRows =
    report === "Sales" || report === "Revenue" || report === "Profit"
      ? pagedSales.map((sale) => (
          <div key={sale.id} className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-muted-foreground">{sale.date}</span>
              <Badge>{sale.paymentStatus}</Badge>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{sale.customer}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {sale.location} · {sale.date}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums">{money(sale.total)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {money(sale.total - sale.paid)} due
                </p>
              </div>
            </div>
          </div>
        ))
      : report === "Inventory"
        ? pagedProducts.map((product) => (
            <div key={product.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{product.name}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {product.code} · {product.location}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <Badge>{productStatus(product)}</Badge>
                <p className="mt-1 text-xs font-semibold tabular-nums">
                  {product.stock} units · {money(product.stock * product.buy)}
                </p>
              </div>
            </div>
          ))
        : report === "Stock Movement"
          ? pagedMovements.map((movement) => (
              <div
                key={movement.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold">{movement.product}</p>
                    <Badge>{movement.type}</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {movement.location} · {movement.date}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums">{movement.qty} units</p>
              </div>
            ))
          : report === "Customer Debts"
            ? pagedDebts.map((sale) => (
                <div key={sale.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{sale.customer}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {sale.location} · {sale.date}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums">
                      {money(sale.total - sale.paid)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">outstanding</p>
                  </div>
                </div>
              ))
            : report === "Payments"
              ? pagedPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{payment.customer}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {payment.method} · {payment.date}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-success">
                      {money(payment.amount)}
                    </p>
                  </div>
                ))
              : pagedBranches.map((branch) => (
                  <div
                    key={branch.name}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{branch.name}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {branch.stock} units · {branch.transfers} transfer
                        {branch.transfers === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{money(branch.sales)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">sales</p>
                    </div>
                  </div>
                ));

  const download = () => {
    const data = [
      ["Date", "Customer", "Total", "Paid", "Balance", "Payment", "Collection"],
      ...visibleSales.map((s) => [
        s.date,
        s.customer,
        s.total,
        s.paid,
        s.total - s.paid,
        s.paymentStatus,
        s.fulfillment,
      ]),
    ];
    const csv = data
      .map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "ommarce-sales-report.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const reportFilters = (
    <>
      <label className="block min-w-0 flex-1">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[.04em] text-muted-foreground">
          Report
        </span>
        <Select
          className="w-full"
          value={report}
          onChange={setReport}
          options={reportOptions}
          label="Report type"
        />
      </label>
      <label className="block min-w-0 flex-1">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[.04em] text-muted-foreground">
          Date range
        </span>
        <Select
          className="w-full"
          value={range}
          onChange={setRange}
          options={rangeOptions}
          label="Date range"
        />
      </label>
      {range === "Custom Range" && (
        <>
          <label className="block min-w-0 flex-1">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[.04em] text-muted-foreground">
              From
            </span>
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="block min-w-0 flex-1">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[.04em] text-muted-foreground">
              To
            </span>
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
            />
          </label>
        </>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="A focused view of sales, stock, collections, and branches."
        action={
          <Button variant="outline" onClick={download}>
            <Download />
            Export sales
          </Button>
        }
        mobileAction={
          <MobileHeaderSearch
            open={mobileSearchOpen}
            onOpenChange={setMobileSearchOpen}
            value={search}
            onChange={setSearch}
            placeholder="Search report records"
            ariaLabel="Search report records"
          />
        }
      />
      <section className="ommarce-reports-controls mb-5 border-y border-border/70 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[.08em] text-muted-foreground">
              Report view
            </p>
            <p className="mt-1 truncate text-sm font-semibold">
              {report} · {selectedLocation === "All locations" ? "All branches" : selectedLocation}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full md:hidden"
              onClick={() => setMobileFiltersOpen(true)}
            >
              <SlidersHorizontal />
              Filters
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={download}
              className="hidden rounded-full md:inline-flex"
            >
              <Download />
              Export
            </Button>
          </div>
        </div>
        <div className="mt-3 hidden flex-wrap items-end gap-3 md:flex">
          {reportFilters}
          <SearchField value={search} onChange={setSearch} placeholder="Search report records" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground md:hidden">
          <span className="rounded-full border border-border px-3 py-1.5">{range}</span>
          <span className="rounded-full border border-border px-3 py-1.5">
            {reportCount} {reportCount === 1 ? "record" : "records"}
          </span>
          {search && (
            <span className="rounded-full border border-border px-3 py-1.5">“{search}”</span>
          )}
        </div>
      </section>
      <div className="ommarce-reports-metrics mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric
          flat
          label="Sales value"
          value={money(total)}
          detail={`${visibleSales.length} transactions`}
        />
        <Metric flat label="Collected" value={money(revenue)} detail="Recorded payments" />
        <Metric flat label="Gross profit" value={money(profit)} detail="Estimated margin" />
        <Metric flat label="Outstanding" value={money(outstanding)} detail="Customer balances" />
      </div>
      <Panel
        flat
        className="ommarce-reports-panel"
        title={`${report} records`}
        aside={
          <span className="flex items-center gap-1 text-right text-[11px] text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>
              {reportCount} {reportCount === 1 ? "record" : "records"} · {range}
            </span>
          </span>
        }
      >
        <div className="divide-y divide-border/60 md:hidden">
          {reportCount ? mobileRows : <Empty text="No matching report records" />}
        </div>
        <div className="hidden md:block">
          {report === "Sales" || report === "Revenue" || report === "Profit" ? (
            <DataTable
              headers={[
                "Customer",
                "Total",
                "Paid",
                "Balance",
                "Payment status",
                "Date",
              ]}
              empty="No matching report records"
            >
              {pagedSales.length ? (
                pagedSales.map((sale) => (
                  <tr key={sale.id}>
                    <Cell>{sale.customer}</Cell>
                    <Cell>{money(sale.total)}</Cell>
                    <Cell>{money(sale.paid)}</Cell>
                    <Cell>{money(sale.total - sale.paid)}</Cell>
                    <Cell>
                      <Badge>{sale.paymentStatus}</Badge>
                    </Cell>
                    <Cell className="text-muted-foreground">{sale.date}</Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <Empty text="No matching report records" />
                  </td>
                </tr>
              )}
            </DataTable>
          ) : report === "Inventory" ? (
            <DataTable
              headers={["Product", "Code", "Stock", "Stock value", "Branch", "Status"]}
              empty="No matching products"
            >
              {pagedProducts.length ? (
                pagedProducts.map((product) => (
                  <tr key={product.id}>
                    <Cell className="font-medium">{product.name}</Cell>
                    <Cell>{product.code}</Cell>
                    <Cell>{product.stock}</Cell>
                    <Cell>{money(product.stock * product.buy)}</Cell>
                    <Cell>{product.location}</Cell>
                    <Cell>
                      <Badge>{productStatus(product)}</Badge>
                    </Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <Empty text="No matching products" />
                  </td>
                </tr>
              )}
            </DataTable>
          ) : report === "Stock Movement" ? (
            <DataTable
              headers={["Product", "Movement", "Quantity", "Branch", "Date"]}
              empty="No matching movements"
            >
              {pagedMovements.length ? (
                pagedMovements.map((movement) => (
                  <tr key={movement.id}>
                    <Cell>{movement.product}</Cell>
                    <Cell>
                      <Badge>{movement.type}</Badge>
                    </Cell>
                    <Cell>{movement.qty}</Cell>
                    <Cell>{movement.location}</Cell>
                    <Cell>{movement.date}</Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    <Empty text="No matching movements" />
                  </td>
                </tr>
              )}
            </DataTable>
          ) : report === "Customer Debts" ? (
            <DataTable
              headers={["Customer", "Total", "Paid", "Outstanding"]}
              empty="No outstanding balances"
            >
              {pagedDebts.length ? (
                pagedDebts.map((sale) => (
                  <tr key={sale.id}>
                    <Cell>{sale.customer}</Cell>
                    <Cell>{money(sale.total)}</Cell>
                    <Cell>{money(sale.paid)}</Cell>
                    <Cell className="font-semibold">{money(sale.total - sale.paid)}</Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>
                    <Empty text="No outstanding balances" />
                  </td>
                </tr>
              )}
            </DataTable>
          ) : report === "Payments" ? (
            <DataTable
              headers={["Customer", "Method", "Amount", "Date"]}
              empty="No matching payments"
            >
              {pagedPayments.length ? (
                pagedPayments.map((payment) => (
                  <tr key={payment.id}>
                    <Cell>{payment.customer}</Cell>
                    <Cell>{payment.method}</Cell>
                    <Cell>{money(payment.amount)}</Cell>
                    <Cell>{payment.date}</Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>
                    <Empty text="No matching payments" />
                  </td>
                </tr>
              )}
            </DataTable>
          ) : (
            <DataTable
              headers={["Branch", "Stock units", "Stock value", "Sales", "Transfers"]}
              empty="No matching branches"
            >
              {pagedBranches.length ? (
                pagedBranches.map((branch) => (
                  <tr key={branch.name}>
                    <Cell className="font-semibold">{branch.name}</Cell>
                    <Cell>{branch.stock}</Cell>
                    <Cell>{money(branch.stockValue)}</Cell>
                    <Cell>{money(branch.sales)}</Cell>
                    <Cell>{branch.transfers}</Cell>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    <Empty text="No matching branches" />
                  </td>
                </tr>
              )}
            </DataTable>
          )}
        </div>
        <Pager total={reportCount} page={page} setPage={setPage} size={pageSize} />
      </Panel>
      <p className="mt-3 text-xs text-muted-foreground">
        Reports reflect the records saved in your database.
      </p>
      {mobileFiltersOpen && (
        <Dialog
          title="Report filters"
          description="Choose the report and date range for this view."
          onClose={() => setMobileFiltersOpen(false)}
          autoHeight
          footer={
            <Button
              type="button"
              className="w-full rounded-full"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Done
            </Button>
          }
        >
          <div className="space-y-4">{reportFilters}</div>
        </Dialog>
      )}
    </>
  );
}
export function Settings() {
  const { notify } = useOmmarce();
  const { role } = useAccess();
  type CreateIntent = "user" | "branch";
  const [tab, setTab] = useState<"general" | "users" | "roles" | "branches" | "account">("general");
  const [threshold, setThreshold] = useState("5");
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [createIntent, setCreateIntent] = useState<CreateIntent | null>(null);
  const thresholdInputRef = useRef<HTMLInputElement>(null);
  const startCreate = (kind: CreateIntent) => {
    setCreateIntent(kind);
    setTab(kind === "user" ? "users" : "branches");
  };
  const createForTab = () => {
    if (tab === "users") {
      startCreate("user");
      return;
    }
    if (tab === "branches") {
      startCreate("branch");
      return;
    }
    notify("Roles are managed by Ommarce and cannot be added here.");
  };
  const saveThreshold = () => {
    const value = Number(threshold);
    if (!threshold.trim() || Number.isNaN(value) || value < 0) {
      notify("Enter a valid low-stock threshold");
      return;
    }
    setEditingThreshold(false);
    notify("Low-stock threshold updated");
  };
  return (
    <>
      <div className="w-full">
        <div className="mb-6 hidden items-center justify-between gap-4 md:flex">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full border border-border/60 text-muted-foreground"
          >
            <SlidersHorizontal className="size-4" />
          </span>
        </div>
        <div className="mb-8 border-b border-border">
          <div
            className="-mx-4 flex min-w-0 gap-6 overflow-x-auto px-4 sm:-mx-8 sm:px-8 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Settings sections"
          >
            {(
              [
                ["general", "General"],
                ["users", "Accounts"],
                ["account", "Me"],
                ["roles", "Roles"],
                ["branches", "Branches"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                aria-controls={`${value}-settings-panel`}
                onClick={() => setTab(value)}
                className={
                  tab === value
                    ? "shrink-0 border-b-2 border-primary px-1 pb-3 text-sm font-semibold text-foreground"
                    : "shrink-0 border-b-2 border-transparent px-1 pb-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {tab === "general" ? (
          <div id="general-settings-panel" role="tabpanel" aria-label="General settings">
            <div className="grid gap-8 lg:grid-cols-2">
              <FeedbackSettings />
              <section>
                <h2 className="text-sm font-bold text-foreground">Currency</h2>
                <div className="mt-3 flex items-center justify-between gap-4 border-y border-border/50 py-3">
                  <div>
                    <p className="text-sm font-semibold">UGX</p>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">Fixed</span>
                </div>
              </section>
              <section>
                <h2 className="text-sm font-bold text-foreground">Inventory</h2>
                <div className="mt-3 space-y-5">
                  <div>
                    {editingThreshold ? (
                      <div className="flex items-end gap-2">
                        <div className="min-w-0 flex-1">
                          <label className="block min-w-0">
                            <span className="mb-1.5 block text-xs font-semibold text-foreground">
                              Low-stock threshold
                            </span>
                            <div className="relative">
                              <input
                                ref={thresholdInputRef}
                                type="number"
                                min={0}
                                value={threshold}
                                onChange={(event) => setThreshold(event.target.value)}
                                onFocus={(event) => event.currentTarget.select()}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") saveThreshold();
                                  if (event.key === "Escape") setEditingThreshold(false);
                                }}
                                className="h-10 w-full rounded-md border border-input bg-background px-3 pr-12 text-sm outline-none focus:border-primary"
                                aria-label="Default low-stock threshold"
                              />
                              <button
                                type="button"
                                aria-label="Save low-stock threshold"
                                title="Save low-stock threshold"
                                onClick={saveThreshold}
                                className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Check className="size-4" />
                              </button>
                            </div>
                          </label>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="Cancel threshold edit"
                          title="Cancel threshold edit"
                          onClick={() => setEditingThreshold(false)}
                          className="size-10 shrink-0"
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">Low-stock threshold</p>
                          <p className="mt-1 text-sm font-semibold tabular-nums">
                            {threshold} units
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Edit low-stock threshold"
                          title="Edit low-stock threshold"
                          onClick={() => setEditingThreshold(true)}
                          className="size-8"
                        >
                          <Pencil />
                        </Button>
                      </div>
                    )}
                  </div>
                  <label className="flex items-center justify-between gap-4 border-t border-border pt-5">
                    <div>
                      <p className="text-sm font-medium">Low-stock alerts</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={notifications}
                      onChange={(e) => setNotifications(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                  </label>
                </div>
              </section>
            </div>
          </div>
        ) : tab === "users" ? (
          <div id="users-settings-panel" role="tabpanel" aria-label="Users settings">
            <Users
              embedded
              openAdd={createIntent === "user"}
              onAddOpened={() => setCreateIntent(null)}
            />
          </div>
        ) : tab === "account" ? (
          <div id="account-settings-panel" role="tabpanel" aria-label="Account settings">
            <AccountSettings />
          </div>
        ) : tab === "roles" ? (
          <div id="roles-settings-panel" role="tabpanel" aria-label="Roles settings">
            <Roles />
          </div>
        ) : (
          <div id="branches-settings-panel" role="tabpanel" aria-label="Branches settings">
            <Branches
              openAdd={createIntent === "branch"}
              onAddOpened={() => setCreateIntent(null)}
            />
          </div>
        )}
      </div>
      {tab !== "general" && tab !== "account" && (tab !== "users" || role) && (
        <button
          type="button"
          aria-label={tab === "users" ? "Create account" : tab === "branches" ? "Create branch" : "Add role"}
          title={tab === "users" ? "Create account" : tab === "branches" ? "Create branch" : "Add role"}
          onClick={createForTab}
          className="fixed bottom-5 right-5 z-40 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_rgb(15_23_42/18%)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:bottom-8 md:right-8"
        >
          <Plus className="size-5" />
        </button>
      )}
    </>
  );
}
