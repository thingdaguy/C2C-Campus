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
  creditPoints: number;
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
        creditPoints: user.creditPoints,
        trustScore: user.trustScore,
        role: user.role,
        status: user.status,
        passwordHash: defaultPasswordHash,
        isVerified: true,
        freeListingQuota: 5,
        walletBalance: user.role === 'STUDENT' ? 150000 : 0,
        bankId: 'MB',
        bankAccountNo: `0900${user.studentCode.slice(-6)}`,
        bankAccountName,
      },
      create: {
        id: user.id,
        studentCode: user.studentCode,
        eduEmail: user.eduEmail,
        fullName: user.fullName,
        faculty: user.faculty,
        creditPoints: user.creditPoints,
        trustScore: user.trustScore,
        role: user.role,
        status: user.status,
        passwordHash: defaultPasswordHash,
        isVerified: true,
        freeListingQuota: 5,
        walletBalance: user.role === 'STUDENT' ? 150000 : 0,
        bankId: 'MB',
        bankAccountNo: `0900${user.studentCode.slice(-6)}`,
        bankAccountName,
      },
    });
  }

  return { users: users.length };
}
