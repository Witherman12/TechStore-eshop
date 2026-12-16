import { createContext, useContext } from 'react';
import type { ProductDto } from '../types/catalog';
import type { CartItem } from '../types/order';

export interface AddToCartResult {
  added: number;
  reachedMax: boolean;
}

export interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  getItemQuantity: (productId: string) => number;
  addItem: (product: ProductDto, quantity?: number) => AddToCartResult;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | undefined>(undefined);

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return context;
}