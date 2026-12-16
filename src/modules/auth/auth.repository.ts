import { prisma } from '@/lib/prisma';
import type { RiskLevel } from '@/types/enums';

export class PrismaAuthRepository {
  findByEmail(eduEmail: string) {
    return prisma.studentUser.findUnique({
      where: { eduEmail: eduEmail.toLowerCase() },
    });
  }

  findByStudentCode(studentCode: string) {
    return prisma.studentUser.findUnique({
      where: { studentCode },
    });
  }

  upsertPendingUser(data: {
    eduEmail: string;
    studentCode: string;
    fullName: string;
    faculty: string;
    passwordHash: string;
    otpCodeHash: string;
    otpExpiresAt: Date;
  }) {
    const normalizedEmail = data.eduEmail.toLowerCase();
    return prisma.studentUser.upsert({
      where: { eduEmail: normalizedEmail },
      update: {
        studentCode: data.studentCode,
        fullName: data.fullName,
        faculty: data.faculty,
        passwordHash: data.passwordHash,
        otpCodeHash: data.otpCodeHash,
        otpExpiresAt: data.otpExpiresAt,
        isVerified: false,
      },
      create: {
        eduEmail: normalizedEmail,
        studentCode: data.studentCode,
        fullName: data.fullName,
        faculty: data.faculty,
        passwordHash: data.passwordHash,
        otpCodeHash: data.otpCodeHash,
        otpExpiresAt: data.otpExpiresAt,
        isVerified: false,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
    });
  }

  async verifyUserAndRedeemReferral(params: {
    userId: string;
    eduEmail: string;
    referralCode?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.studentUser.update({
        where: { id: params.userId },
        data: {
          isVerified: true,
          otpCodeHash: null,
          otpExpiresAt: null,
        },
      });

      let referralRedeemed = false;
      const code = params.referralCode?.trim();

      if (code) {
        const inviter = await tx.studentUser.findFirst({
          where: {
            OR: [{ studentCode: code }, { id: code }],
            NOT: { id: user.id },
          },
        });

        if (inviter) {
          const uniqueCode = `${code}-${user.studentCode}-${Date.now().toString(36)}`;
          await tx.referralInvite.create({
            data: {
              inviterId: inviter.id,
              inviteeEmail: params.eduEmail,
              referralCode: uniqueCode,
              bonusListings: 1,
              isRedeemed: true,
            },
          });

          await tx.studentUser.update({
            where: { id: inviter.id },
            data: { freeListingQuota: { increment: 1 } },
          });

          referralRedeemed = true;
        }
      }

      return { user, referralRedeemed };
    });
  }

  recordSecurityLog(
    userId: string,
    action: string,
    ipAddress: string,
    riskLevel: RiskLevel,
  ) {
    return prisma.securityAuditLog.create({
      data: { userId, action, ipAddress, riskLevel },
    });
  }
}

export const authRepository = new PrismaAuthRepository();
