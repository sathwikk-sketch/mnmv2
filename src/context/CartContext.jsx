import { createContext, useContext, useEffect, useMemo, useState } from "react";

const CART_STORAGE_KEY = "midnight_monk_cart_v1";

const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        (typeof item.id === "number" || typeof item.id === "string") &&
        typeof item.name === "string" &&
        typeof item.price === "number" &&
        typeof item.quantity === "number" &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children, catalogItems = [], catalogLoaded = false }) {
  const [items, setItems] = useState(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");

  // Keep cart prices and availability synchronized with live database catalog
  useEffect(() => {
    if (!catalogLoaded || !Array.isArray(catalogItems)) return;
    const liveMap = new Map(catalogItems.map((entry) => [String(entry.id), entry]));

    setItems((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      let priceUpdated = false;
      let itemBecameUnavailable = false;

      const next = prev.map((cartItem) => {
        const live = liveMap.get(String(cartItem.id));
        if (!live) {
          if (cartItem.available !== false) {
            changed = true;
            itemBecameUnavailable = true;
          }
          return { ...cartItem, available: false };
        }

        const livePrice =
          typeof live.effectivePrice === "number"
            ? live.effectivePrice
            : live.sellingPrice;

        if (cartItem.price !== livePrice) {
          priceUpdated = true;
        }
        if (cartItem.available !== Boolean(live.available) && !live.available) {
          itemBecameUnavailable = true;
        }

        if (
          cartItem.price !== livePrice ||
          cartItem.name !== live.name ||
          cartItem.available !== Boolean(live.available) ||
          cartItem.kitchenName !== live.kitchenName ||
          cartItem.image !== live.image
        ) {
          changed = true;
          return {
            ...cartItem,
            name: live.name,
            price: livePrice,
            image: live.image,
            kitchenId: live.kitchenId,
            kitchenName: live.kitchenName,
            category: live.categoryName || live.category,
            available: Boolean(live.available),
          };
        }
        return cartItem;
      });

      if (priceUpdated || itemBecameUnavailable) {
        const parts = [];
        if (priceUpdated) parts.push("item prices were updated to match the live menu");
        if (itemBecameUnavailable)
          parts.push("one or more items in your bag are now unavailable");
        setSyncNotice(`Live menu sync: ${parts.join(" and ")}.`);
      }

      return changed ? next : prev;
    });
  }, [catalogItems, catalogLoaded]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage failures
    }
  }, [items]);

  const addItem = (menuItem) => {
    if (!menuItem || !menuItem.available) return;
    setSyncNotice("");
    const unitPrice =
      typeof menuItem.effectivePrice === "number"
        ? menuItem.effectivePrice
        : typeof menuItem.sellingPrice === "number"
          ? menuItem.sellingPrice
          : menuItem.price;

    setItems((prev) => {
      const existing = prev.find((entry) => String(entry.id) === String(menuItem.id));
      if (existing) {
        return prev.map((entry) =>
          String(entry.id) === String(menuItem.id)
            ? { ...entry, price: unitPrice, available: true, quantity: entry.quantity + 1 }
            : entry
        );
      }
      return [
        ...prev,
        {
          id: menuItem.id,
          name: menuItem.name,
          price: unitPrice,
          category: menuItem.categoryName || menuItem.category || "",
          kitchenId: menuItem.kitchenId || "",
          kitchenName: menuItem.kitchenName || "",
          image: menuItem.image,
          available: true,
          quantity: 1,
        },
      ];
    });
  };

  const removeItem = (itemId) => {
    setSyncNotice("");
    setItems((prev) => prev.filter((entry) => String(entry.id) !== String(itemId)));
  };

  const updateQuantity = (itemId, delta) => {
    setSyncNotice("");
    setItems((prev) =>
      prev
        .map((entry) =>
          String(entry.id) === String(itemId)
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  const replaceCart = (nextItems) => {
    setSyncNotice("");
    if (!Array.isArray(nextItems)) return;
    setItems(nextItems.filter((item) => item && item.quantity > 0));
  };

  const clearCart = () => {
    setSyncNotice("");
    setItems([]);
  };

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const hasUnavailableItems = useMemo(
    () => items.some((item) => item.available === false),
    [items]
  );

  const getItemQuantity = (itemId) => {
    const found = items.find((entry) => String(entry.id) === String(itemId));
    return found ? found.quantity : 0;
  };

  const value = {
    items,
    totalQuantity,
    subtotal,
    hasUnavailableItems,
    syncNotice,
    clearSyncNotice: () => setSyncNotice(""),
    isDrawerOpen,
    openDrawer: () => setIsDrawerOpen(true),
    closeDrawer: () => setIsDrawerOpen(false),
    addItem,
    removeItem,
    updateQuantity,
    replaceCart,
    clearCart,
    getItemQuantity,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
