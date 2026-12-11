import ordersData from '@/data/orders.json';
import type { Order } from '@/types/order';
import type { OrderRepository } from './order.schema';

const orders = (ordersData as { orders: Order[] }).orders;

export class JsonOrderRepository implements OrderRepository {
  async findAll(): Promise<Order[]> {
    return [...orders];
  }

  async findByListingId(id: string): Promise<Order[]> {
    return orders.filter((order) => order.items.some((item) => item.listingId === id));
  }
}
