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

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [items]);

  const addItem = (menuItem) => {
    if (!menuItem || !menuItem.available) return;
    setItems((prev) => {
      const existing = prev.find((entry) => entry.id === menuItem.id);
      if (existing) {
        return prev.map((entry) =>
          entry.id === menuItem.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }
      return [
        ...prev,
        {
          id: menuItem.id,
          name: menuItem.name,
          price: menuItem.price,
          category: menuItem.category,
          image: menuItem.image,
          quantity: 1,
        },
      ];
    });
  };

  const removeItem = (itemId) => {
    setItems((prev) => prev.filter((entry) => entry.id !== itemId));
  };

  const updateQuantity = (itemId, delta) => {
    setItems((prev) =>
      prev
        .map((entry) =>
          entry.id === itemId
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  const replaceCart = (nextItems) => {
    if (!Array.isArray(nextItems)) return;
    setItems(nextItems.filter((item) => item && item.quantity > 0));
  };

  const clearCart = () => {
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

  const getItemQuantity = (itemId) => {
    const found = items.find((entry) => entry.id === itemId);
    return found ? found.quantity : 0;
  };

  const value = {
    items,
    totalQuantity,
    subtotal,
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
