import { useAccess } from "./access-context";
import { useOmmarce } from "./ommarce-context";
import { readBrandedPreference } from "./branding-storage";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ProductView = "grid" | "list" | "table";

const locationStorageKey = "ommarce.workspace.location";
export const productViewStorageKey = "ommarce.inventory.product-view";

function normalizeLocation(value: string | null | undefined) {
  if (!value || value === "All branches" || value === "All stores" || value.startsWith("All stores ("))
    return "All locations";
  return value;
}

function readStoredLocation() {
  if (typeof window === "undefined") return "All locations";
  try {
    return normalizeLocation(readBrandedPreference(window.localStorage, locationStorageKey));
  } catch {
    return "All locations";
  }
}

function readStoredProductView(): ProductView {
  if (typeof window === "undefined") return "grid";
  try {
    const value = readBrandedPreference(window.localStorage, productViewStorageKey);
    return value === "list" || value === "table" ? value : "grid";
  } catch {
    return "grid";
  }
}

type WorkspacePreferences = {
  selectedLocation: string;
  setSelectedLocation: (location: string) => void;
  productView: ProductView;
  setProductView: (view: ProductView) => void;
};

const WorkspacePreferencesContext = createContext<WorkspacePreferences | null>(null);

export function WorkspacePreferencesProvider({ children }: { children: ReactNode }) {
  const { role, assignments } = useAccess();
  const { branches } = useOmmarce();
  const allowedLocations = branches.filter(b => assignments.some(a => a.branchId === b.id)).map(b => b.name);
  const [selectedLocation, setSelectedLocationState] = useState(
    () => role ? readStoredLocation() : "All locations",
  );
  const [productView, setProductViewState] = useState<ProductView>(readStoredProductView);

  useEffect(() => { if (role === "Manager" && allowedLocations.length && !allowedLocations.includes(selectedLocation)) setSelectedLocationState(allowedLocations[0] ?? "All locations"); }, [role, branches, assignments, selectedLocation]);

  const setSelectedLocation = (location: string) => {
    if (role === "Manager" && !allowedLocations.includes(location)) return;
    const normalizedLocation = normalizeLocation(location);
    setSelectedLocationState(normalizedLocation);
    if (!role) return;
    try {
      window.localStorage.setItem(locationStorageKey, normalizedLocation);
    } catch {
      // Local storage can be unavailable in private or restricted previews.
    }
  };

  const setProductView = (view: ProductView) => {
    setProductViewState(view);
    try {
      window.localStorage.setItem(productViewStorageKey, view);
    } catch {
      // Local storage can be unavailable in private or restricted previews.
    }
  };

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (role && event.key === locationStorageKey)
        setSelectedLocation(normalizeLocation(event.newValue));
      if (event.key === productViewStorageKey) {
        const value = event.newValue;
        if (value === "grid" || value === "list" || value === "table") setProductViewState(value);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [role, branches, assignments]);

  return (
    <WorkspacePreferencesContext.Provider
      value={{ selectedLocation, setSelectedLocation, productView, setProductView }}
    >
      {children}
    </WorkspacePreferencesContext.Provider>
  );
}

export function useWorkspacePreferences() {
  const value = useContext(WorkspacePreferencesContext);
  if (!value) {
    return {
      selectedLocation: "All locations",
      setSelectedLocation: () => {},
      productView: "grid" as ProductView,
      setProductView: () => {},
    };
  }
  return value;
}
