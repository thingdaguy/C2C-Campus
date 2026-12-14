import type { Prisma } from '@prisma/client';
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

interface RawReferral {
  id: string;
  inviterId: string;
  inviteeEmail: string;
  referralCode: string;
  bonusListings: number;
  isRedeemed: boolean;
  createdAt: string;
}

export async function seedUsers(tx: Prisma.TransactionClient) {
  const { users, referrals } = usersData as {
    users: RawUser[];
    referrals: RawReferral[];
  };

  for (const user of users) {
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
      },
    });
  }

  for (const ref of referrals) {
    await tx.referralInvite.upsert({
      where: { id: ref.id },
      update: {
        inviterId: ref.inviterId,
        inviteeEmail: ref.inviteeEmail,
        referralCode: ref.referralCode,
        bonusListings: ref.bonusListings,
        isRedeemed: ref.isRedeemed,
        createdAt: new Date(ref.createdAt),
      },
      create: {
        id: ref.id,
        inviterId: ref.inviterId,
        inviteeEmail: ref.inviteeEmail,
        referralCode: ref.referralCode,
        bonusListings: ref.bonusListings,
        isRedeemed: ref.isRedeemed,
        createdAt: new Date(ref.createdAt),
      },
    });
  }

  return { users: users.length, referrals: referrals.length };
}
