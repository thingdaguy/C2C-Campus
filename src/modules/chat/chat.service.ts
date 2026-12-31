import { chatRepository } from './chat.repository';

export const chatService = {
  listThreads: (userId: string, role?: string) =>
    chatRepository.listThreads(userId, role),
  openOrCreateThread: (listingId: string, buyerId: string) =>
    chatRepository.openOrCreateThread(listingId, buyerId),
  openOrCreateDirectThread: (params: {
    actorId: string;
    partnerId: string;
    listingId?: string;
  }) => chatRepository.openOrCreateDirectThread(params),
  openOrCreateSupportThread: (params: {
    actorId: string;
    actorRole: string;
    orderId?: string;
    targetUserId?: string;
  }) => chatRepository.openOrCreateSupportThread(params),
  getThreadMessages: (threadId: string, userId: string, role?: string) =>
    chatRepository.getThreadMessages(threadId, userId, role),
  sendMessage: (
    threadId: string,
    senderId: string,
    content: string,
    role?: string,
  ) => chatRepository.sendMessage(threadId, senderId, content, role),
};
