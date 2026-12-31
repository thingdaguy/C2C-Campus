import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import usersData from '../../src/data/users.json';
import type { UserRole, UserStatus } from '../../src/types/enums';

interface RawUser {
  id: string;
  studentCode: string;
  eduEmail: string;
  fullName: string;
  faculty: string;
  trustScore: number;
  role: UserRole;
  status: UserStatus;
}

export async function seedUsers(tx: Prisma.TransactionClient) {
  const { users } = usersData as {
    users: RawUser[];
  };

  const defaultPasswordHash = await bcrypt.hash('Campus@2026', 10);

  for (const user of users) {
    const bankAccountName = user.fullName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toUpperCase();

    await tx.studentUser.upsert({
      where: { id: user.id },
      update: {
        studentCode: user.studentCode,
        eduEmail: user.eduEmail,
        fullName: user.fullName,
        faculty: user.faculty,
        trustScore: user.trustScore,
        role: user.role,
        status: user.status,
        passwordHash: defaultPasswordHash,
        isVerified: true,
        freeListingQuota: user.role === 'ADMIN' ? 0 : 5,
        walletBalance: user.role === 'ADMIN' ? 0 : 150000,
        bankId: user.role === 'ADMIN' ? null : 'MB',
        bankAccountNo:
          user.role === 'ADMIN' ? null : `0900${user.studentCode.slice(-6)}`,
        bankAccountName: user.role === 'ADMIN' ? null : bankAccountName,
      },
      create: {
        id: user.id,
        studentCode: user.studentCode,
        eduEmail: user.eduEmail,
        fullName: user.fullName,
        faculty: user.faculty,
        trustScore: user.trustScore,
        role: user.role,
        status: user.status,
        passwordHash: defaultPasswordHash,
        isVerified: true,
        freeListingQuota: user.role === 'ADMIN' ? 0 : 5,
        walletBalance: user.role === 'ADMIN' ? 0 : 150000,
        bankId: user.role === 'ADMIN' ? null : 'MB',
        bankAccountNo:
          user.role === 'ADMIN' ? null : `0900${user.studentCode.slice(-6)}`,
        bankAccountName: user.role === 'ADMIN' ? null : bankAccountName,
      },
    });
  }

  return { users: users.length };
}
