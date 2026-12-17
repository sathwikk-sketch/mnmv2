import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/client";

const CatalogContext = createContext(null);
const CHANNEL_NAME = "midnight_monk_catalog_sync";

export function CatalogProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState(null);
  const [kitchens, setKitchens] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const hasLoadedOnce = useRef(false);

  const loadCatalog = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !hasLoadedOnce.current) {
      setLoading(true);
    }
    try {
      const data = await apiRequest("/public/bootstrap");
      hasLoadedOnce.current = true;
      setError("");
      setSettings(data.settings || null);
      setKitchens(data.kitchens || []);
      setCategories(data.categories || []);
      setMenuItems(data.menuItems || []);
    } catch (err) {
      setError(
        err.message ||
          "Unable to load live menu, prices, and kitchen availability from the server."
      );
      setKitchens([]);
      setCategories([]);
      setMenuItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const broadcastCatalogUpdate = useCallback(() => {
    loadCatalog({ silent: true });
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: "refresh", ts: Date.now() });
        ch.close();
      } catch {
        // Ignore BroadcastChannel unavailability
      }
    }
  }, [loadCatalog]);

  useEffect(() => {
    loadCatalog();

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        loadCatalog({ silent: true });
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    // Periodic silent sync so stale prices/availability invalidate promptly
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadCatalog({ silent: true });
      }
    }, 15000);

    let channel = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = () => {
          loadCatalog({ silent: true });
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(timer);
      if (channel) channel.close();
    };
  }, [loadCatalog]);

  return (
    <CatalogContext.Provider
      value={{
        loading,
        error,
        settings,
        kitchens,
        categories,
        menuItems,
        refreshCatalog: broadcastCatalogUpdate,
        reloadCatalogSilent: () => loadCatalog({ silent: true }),
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error("useCatalog must be used within a CatalogProvider");
  }
  return ctx;
}
