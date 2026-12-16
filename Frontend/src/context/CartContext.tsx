import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ProductDto } from '../types/catalog';
import type { CartItem } from '../types/order';
import { CartContext } from './useCart';
import type { AddToCartResult } from './useCart';

const CART_STORAGE_KEY = 'techstore_cart';

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === 'string' &&
    item.productId.length > 0 &&
    typeof item.name === 'string' &&
    typeof item.price === 'number' &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    typeof item.stock === 'number' &&
    Number.isInteger(item.stock) &&
    item.stock > 0 &&
    (item.imageUrl === null || typeof item.imageUrl === 'string') &&
    typeof item.categoryName === 'string' &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
}

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidCartItem)
      .map((item) => ({
        ...item,
        quantity: Math.min(item.quantity, item.stock),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadCartFromStorage);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Αγνοούμε τυχόν σφάλματα storage quota / private mode
    }
  }, [items]);

  const getItemQuantity = useCallback(
    (productId: string) => {
      return items.find((item) => item.productId === productId)?.quantity ?? 0;
    },
    [items]
  );

  const addItem = useCallback(
    (product: ProductDto, quantity = 1): AddToCartResult => {
      const normalizedQty = Math.floor(quantity);
      if (product.stock <= 0 || normalizedQty <= 0) {
        return { added: 0, reachedMax: true };
      }

      const currentQty =
        items.find((item) => item.productId === product.id)?.quantity ?? 0;
      const availableToAdd = Math.max(0, product.stock - currentQty);
      const added = Math.min(normalizedQty, availableToAdd);

      if (added <= 0) {
        return { added: 0, reachedMax: true };
      }

      setItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.productId === product.id
        );

        if (existingIndex === -1) {
          return [
            ...prev,
            {
              productId: product.id,
              name: product.name,
              price: product.price,
              stock: product.stock,
              imageUrl: product.imageUrl ?? null,
              categoryName: product.categoryName,
              quantity: Math.min(normalizedQty, product.stock),
            },
          ];
        }

        return prev.map((item, idx) =>
          idx === existingIndex
            ? {
                ...item,
                name: product.name,
                price: product.price,
                stock: product.stock,
                imageUrl: product.imageUrl ?? null,
                categoryName: product.categoryName,
                quantity: Math.min(product.stock, item.quantity + normalizedQty),
              }
            : item
        );
      });

      return {
        added,
        reachedMax: currentQty + added >= product.stock,
      };
    },
    [items]
  );

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const normalizedQty = Math.floor(quantity);
    if (normalizedQty <= 0) {
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.stock, normalizedQty) }
          : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const totalPrice = useMemo(() => {
    const rawSum = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    return Math.round(rawSum * 100) / 100;
  }, [items]);

  const value = useMemo(
    () => ({
      items,
      totalItems,
      totalPrice,
      getItemQuantity,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }),
    [
      items,
      totalItems,
      totalPrice,
      getItemQuantity,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}