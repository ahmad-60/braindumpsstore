import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { FEATURED_EXAM_SLUG } from '../data/index.js';

const CartContext = createContext(null);
const STORAGE_KEY = 'bds-redesign-cart-v1';
const MAX_QTY = 10;

function readCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function clampQty(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 1;
  return Math.max(1, Math.min(MAX_QTY, Math.round(number)));
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors (private mode, etc.)
    }
  }, [cart]);

  const addItem = (item, qty = 1) => {
    const addQty = clampQty(qty);
    setCart((prev) => {
      const existing = prev.find((entry) => entry.id === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.id === item.id ? { ...entry, qty: clampQty(entry.qty + addQty) } : entry
        );
      }
      return [...prev, { ...item, qty: addQty }];
    });
  };

  const updateQty = (id, qty) => {
    setCart((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, qty: clampQty(qty) } : entry))
    );
  };

  const removeItem = (id) => setCart((prev) => prev.filter((entry) => entry.id !== id));
  const clearCart = () => setCart([]);

  const count = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const lastExamSlug = cart.length ? cart[cart.length - 1].slug : FEATURED_EXAM_SLUG;

  const value = useMemo(
    () => ({ cart, count, addItem, updateQty, removeItem, clearCart, lastExamSlug }),
    [cart, count, lastExamSlug]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
