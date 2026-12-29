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

  verifyUser(userId: string) {
    return prisma.studentUser.update({
      where: { id: userId },
      data: {
        isVerified: true,
        otpCodeHash: null,
        otpExpiresAt: null,
      },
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
