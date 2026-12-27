'use client';

import { ShoppingBag, Check } from 'lucide-react';
import { useCart, type CartItem } from '@/components/cart/CartProvider';
import { Button } from '@/components/ui/button';

export function AddToCartButton({ item }: { item: CartItem }) {
  const { items, addItem, setIsOpen } = useCart();
  const inCart = items.some((i) => i.listingId === item.listingId);

  return (
    <Button
      variant={inCart ? 'outline' : 'brass'}
      size="lg"
      onClick={() => {
        if (inCart) {
          setIsOpen(true);
        } else {
          addItem(item);
        }
      }}
      className="w-full justify-center"
    >
      {inCart ? (
        <>
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
          Đã lưu trong giỏ · Xem giỏ
        </>
      ) : (
        <>
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          Thêm vào giỏ tài liệu
        </>
      )}
    </Button>
  );
}
