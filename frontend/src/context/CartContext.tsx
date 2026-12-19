import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { MenuItemDTO } from '../components/MenuPanel';

export interface CartCustomisation {
  size?: string;
  spice?: string;
  extras?: string[];
  notes?: string;
}

export interface CartEntry {
  key: string;
  menuItem: MenuItemDTO;
  outletId: string;
  outletName: string;
  outletCode: string;
  quantity: number;
  unitPrice: number;
  customisation: CartCustomisation;
}

interface CartContextValue {
  entries: CartEntry[];
  totalCount: number;
  subtotal: number;
  groupedByOutlet: Array<{
    outletId: string;
    outletName: string;
    outletCode: string;
    items: CartEntry[];
    subtotal: number;
  }>;
  addItem: (
    item: MenuItemDTO,
    outletMeta: { id: string; name: string; code: string },
    quantity?: number,
    unitPrice?: number,
    customisation?: CartCustomisation
  ) => void;
  updateQty: (key: string, delta: number) => void;
  removeEntry: (key: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [entries, setEntries] = useState<CartEntry[]>([]);

  const addItem = useCallback(
    (
      item: MenuItemDTO,
      outletMeta: { id: string; name: string; code: string },
      quantity = 1,
      unitPrice?: number,
      customisation: CartCustomisation = {}
    ) => {
      const price = unitPrice ?? item.price;
      const key = `${item.id}:${JSON.stringify(customisation)}`;
      setEntries((prev) => {
        const idx = prev.findIndex((e) => e.key === key);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + quantity };
          return copy;
        }
        return [
          ...prev,
          {
            key,
            menuItem: item,
            outletId: outletMeta.id,
            outletName: outletMeta.name,
            outletCode: outletMeta.code,
            quantity,
            unitPrice: price,
            customisation,
          },
        ];
      });
    },
    []
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setEntries((prev) =>
      prev
        .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
        .filter((e) => e.quantity > 0)
    );
  }, []);

  const removeEntry = useCallback((key: string) => {
    setEntries((prev) => prev.filter((e) => e.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setEntries([]);
  }, []);

  const totalCount = useMemo(() => entries.reduce((sum, e) => sum + e.quantity, 0), [entries]);
  const subtotal = useMemo(
    () => entries.reduce((sum, e) => sum + e.unitPrice * e.quantity, 0),
    [entries]
  );

  const groupedByOutlet = useMemo(() => {
    const map = new Map<
      string,
      { outletId: string; outletName: string; outletCode: string; items: CartEntry[]; subtotal: number }
    >();
    for (const e of entries) {
      let grp = map.get(e.outletId);
      if (!grp) {
        grp = {
          outletId: e.outletId,
          outletName: e.outletName,
          outletCode: e.outletCode,
          items: [],
          subtotal: 0,
        };
        map.set(e.outletId, grp);
      }
      grp.items.push(e);
      grp.subtotal += e.unitPrice * e.quantity;
    }
    return Array.from(map.values());
  }, [entries]);

  return (
    <CartContext.Provider
      value={{ entries, totalCount, subtotal, groupedByOutlet, addItem, updateQty, removeEntry, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
