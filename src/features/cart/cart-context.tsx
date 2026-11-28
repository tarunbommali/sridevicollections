"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState,
} from "react";
import { readLocalOrders, type LocalOrder } from "@/features/checkout/local-orders";

export const CART_STORAGE_KEY = "slc-cart-v1";
export const MAX_CART_LINES = 50;

interface LocalCartItem {
  variantId: string;
  productId?: string;
  quantity: number;
}

interface LocalCartState {
  items: LocalCartItem[];
  couponCode: string | null;
  appliedOrderIds?: string[];
}

type CartAction =
  | { type: "HYDRATE"; payload: LocalCartState }
  | { type: "ADD_ITEM"; variantId: string; productId?: string; quantity: number; availableStock?: number }
  | { type: "SET_PRODUCT_IDS"; items: ReadonlyArray<{ variantId: string; productId: string }> }
  | { type: "SET_QUANTITY"; variantId: string; quantity: number }
  | { type: "ADJUST_QUANTITY"; variantId: string; delta: -1 | 1; availableStock: number }
  | { type: "REMOVE_ITEM"; variantId: string }
  | { type: "SET_COUPON"; couponCode: string | null }
  | { type: "APPLY_SENT_ORDER"; order: Pick<LocalOrder, "id" | "items"> }
  | { type: "CLEAR" };

const INITIAL_STATE: LocalCartState = {
  items: [],
  couponCode: null,
};

export function cartReducer(
  state: LocalCartState,
  action: CartAction,
): LocalCartState {
  switch (action.type) {
    case "HYDRATE":
      return {
        items: action.payload.items.filter((item) =>
          item && typeof item.variantId === "string" &&
          Number.isSafeInteger(item.quantity) && item.quantity > 0,
        ).slice(0, MAX_CART_LINES).map((item) => ({
          variantId: item.variantId,
          productId: typeof item.productId === "string" ? item.productId : undefined,
          quantity: Math.min(999, item.quantity),
        })),
        couponCode: action.payload.couponCode ?? null,
        appliedOrderIds: action.payload.appliedOrderIds,
      };
    case "ADD_ITEM": {
      const limit = Math.min(999, action.availableStock ?? 999);
      if (limit < 1) return state;
      const existing = state.items.find(
        (i) => i.variantId === action.variantId,
      );
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.variantId === action.variantId
              ? {
                  ...i,
                  productId: action.productId ?? i.productId,
                  quantity: Math.max(i.quantity, Math.min(limit, i.quantity + action.quantity)),
                }
              : i,
          ),
        };
      }
      if (state.items.length >= MAX_CART_LINES) {
        return state;
      }
      return {
        ...state,
        items: [
          ...state.items,
          {
            variantId: action.variantId,
            productId: action.productId,
            quantity: Math.min(limit, Math.max(1, action.quantity)),
          },
        ],
      };
    }
    case "SET_PRODUCT_IDS": {
      const productIds = new Map(action.items.map((item) => [item.variantId, item.productId]));
      let changed = false;
      const items = state.items.map((item) => {
        const productId = productIds.get(item.variantId);
        if (!productId || item.productId === productId) return item;
        changed = true;
        return { ...item, productId };
      });
      return changed ? { ...state, items } : state;
    }
    case "ADJUST_QUANTITY": {
      const item = state.items.find((line) => line.variantId === action.variantId);
      if (!item || (action.delta === 1 && item.quantity >= Math.min(999, action.availableStock))) return state;
      return cartReducer(state, { type: "SET_QUANTITY", variantId: item.variantId, quantity: item.quantity + action.delta });
    }
    case "SET_QUANTITY": {
      if (action.quantity <= 0) {
        return {
          ...state,
          items: state.items.filter((i) => i.variantId !== action.variantId),
        };
      }
      return {
        ...state,
        items: state.items.map((i) =>
          i.variantId === action.variantId
            ? { ...i, quantity: Math.min(999, action.quantity) }
            : i,
        ),
      };
    }
    case "REMOVE_ITEM":
      return {
        ...state,
        items: state.items.filter((i) => i.variantId !== action.variantId),
      };
    case "SET_COUPON":
      return {
        ...state,
        couponCode: action.couponCode?.trim().toUpperCase() || null,
      };
    case "APPLY_SENT_ORDER": {
      if (state.appliedOrderIds?.includes(action.order.id)) return state;
      const ordered = new Map(action.order.items.map((item) => [item.variantId, item.quantity]));
      const items = state.items.flatMap((item) => {
        const quantity = item.quantity - (ordered.get(item.variantId) ?? 0);
        return quantity > 0 ? [{ ...item, quantity }] : [];
      });
      return { items, couponCode: items.length ? state.couponCode : null,
        appliedOrderIds: [...(state.appliedOrderIds ?? []), action.order.id] };
    }
    case "CLEAR":
      return { ...INITIAL_STATE, appliedOrderIds: state.appliedOrderIds };
  }
}

interface CartContextValue {
  state: LocalCartState;
  hydrated: boolean;
  dispatch: React.Dispatch<CartAction>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalCartState>;
        dispatch({
          type: "HYDRATE",
          payload: {
            items: Array.isArray(parsed.items) ? parsed.items : [],
            couponCode:
              typeof parsed.couponCode === "string" ? parsed.couponCode : null,
            appliedOrderIds: Array.isArray(parsed.appliedOrderIds)
              ? parsed.appliedOrderIds.filter((id) => typeof id === "string") : undefined,
          },
        });
      }
    } catch {
      // Ignore malformed localStorage
    } finally {
      for (const order of readLocalOrders()) {
        if (order.status === "sent") dispatch({ type: "APPLY_SENT_ORDER", order });
      }
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  return (
    <CartContext.Provider value={{ state, hydrated, dispatch }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
