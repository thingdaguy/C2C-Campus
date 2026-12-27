import { chatRepository } from './chat.repository';

export const chatService = {
  listThreads: (userId: string) => chatRepository.listThreads(userId),
  openOrCreateThread: (listingId: string, buyerId: string) =>
    chatRepository.openOrCreateThread(listingId, buyerId),
  getThreadMessages: (threadId: string, userId: string) =>
    chatRepository.getThreadMessages(threadId, userId),
  sendMessage: (threadId: string, senderId: string, content: string) =>
    chatRepository.sendMessage(threadId, senderId, content),
};
