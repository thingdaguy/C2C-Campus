import { z } from 'zod';

export const createThreadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('LISTING'),
    listingId: z.string().trim().min(1, 'Thiếu mã tin đăng.'),
  }),
  z.object({
    type: z.literal('DIRECT'),
    partnerId: z.string().trim().min(1, 'Thiếu mã người nhận.'),
    listingId: z.string().trim().min(1).optional(),
  }),
  z.object({
    type: z.literal('SUPPORT'),
    orderId: z.string().trim().min(1).optional(),
    targetUserId: z.string().trim().min(1).optional(),
  }),
]);

export const legacyListingThreadSchema = z.object({
  listingId: z.string().trim().min(1, 'Thiếu mã tin đăng.'),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập nội dung tin nhắn.')
    .max(1000, 'Tin nhắn tối đa 1.000 ký tự.'),
});

export interface ChatUserSummary {
  id: string;
  fullName: string;
  studentCode: string;
  faculty: string;
}

export interface ChatThreadSummary {
  id: string;
  type: 'LISTING' | 'SUPPORT';
  listingId: string | null;
  orderId: string | null;
  buyerId: string;
  sellerId: string;
  lastMessageAt: string;
  listing: {
    id: string;
    slug: string;
    title: string;
    price: number;
    listingType: string;
    imageUrl: string | null;
  } | null;
  order?: {
    id: string;
    orderCode: string;
    status: string;
    sellerConfirmedAt: string | null;
    payment?: {
      method: string;
      status: string;
      qrPayload: string;
      amount: number;
    } | null;
  } | null;
  buyer: ChatUserSummary;
  seller: ChatUserSummary;
  lastMessage: {
    id: string;
    senderId: string;
    content: string;
    createdAt: string;
  } | null;
}

export interface ChatMessageItem {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  createdAt: string;
}
