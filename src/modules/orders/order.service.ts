import { PrismaOrderRepository } from './order.repository';
import type { OrderRepository } from './order.schema';

export class OrderService {
  constructor(private readonly repo: OrderRepository) {}

  findAll() {
    return this.repo.findAll();
  }

  findByListingId(id: string) {
    return this.repo.findByListingId(id);
  }
}

export const orderService = new OrderService(new PrismaOrderRepository());
