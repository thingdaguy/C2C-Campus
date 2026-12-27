'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { trackBehaviorEvent } from '@/components/telemetry/UtmTracker';

export interface CartItem {
  listingId: string;
  slug: string;
  title: string;
  courseCode: string;
  price: number;
  pointValue: number;
  imageUrl?: string;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: CartItem) => void;
  removeItem: (listingId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem('campus_cart');
        if (saved) setItems(JSON.parse(saved) as CartItem[]);
      } catch {
        // Ignore invalid localStorage
      }
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('campus_cart', JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  function addItem(item: CartItem) {
    setItems((prev) =>
      prev.some((i) => i.listingId === item.listingId) ? prev : [...prev, item],
    );
    setIsOpen(true);
    void trackBehaviorEvent('add_to_cart', item.courseCode);
  }

  function removeItem(listingId: string) {
    setItems((prev) => prev.filter((i) => i.listingId !== listingId));
  }

  function clearCart() {
    setItems([]);
  }

  return (
    <CartContext.Provider
      value={{ items, isOpen, setIsOpen, addItem, removeItem, clearCart }}
    >
      {children}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-foreground/40">
          <div className="flex h-full w-full max-w-sm flex-col border-l border-foreground/20 bg-surface p-5">
            <div className="flex items-center justify-between border-b border-foreground/15 pb-3">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Giỏ tài liệu ({items.length})
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl border border-brand-border px-2.5 py-1 text-xs font-semibold text-foreground"
              >
                Đóng
              </button>
            </div>
            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {items.length === 0 ? (
                <p className="text-sm text-ink-secondary">
                  Giỏ hàng đang trống.
                </p>
              ) : (
                items.map((item) => (
                  <div
                    key={item.listingId}
                    className="rounded-xl border border-brand-border bg-canvas p-3"
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-1 font-mono text-xs text-ink-secondary">
                      {item.courseCode} · {item.price.toLocaleString('vi-VN')}đ
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <Link
                        href={`/checkout/${item.listingId}`}
                        onClick={() => setIsOpen(false)}
                        className="bg-nocturne px-3 py-1 text-xs font-semibold text-surface"
                      >
                        Đặt hẹn &amp; Thanh toán
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.listingId)}
                        className="text-xs text-danger underline"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
