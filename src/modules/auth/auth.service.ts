import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AppError } from '@/lib/http/api-response';
import { sendOtpEmail } from '@/lib/mail/gmail';
import {
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
  signSessionToken,
} from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';
import {
  clearGuestSessionCookie,
  getGuestSessionId,
  mergeGuestOrdersToUser,
} from '@/modules/orders/guest-session';
import { authRepository } from './auth.repository';
import type { LoginInput, RegisterInput, VerifyOtpInput } from './auth.schema';

export class AuthService {
  async register(input: RegisterInput) {
    const email = input.eduEmail.toLowerCase();
    const existingByEmail = await authRepository.findByEmail(email);

    if (existingByEmail && existingByEmail.isVerified) {
      throw new AppError(
        409,
        'Email sinh viên này đã được đăng ký và kích hoạt.',
        'EMAIL_EXISTS',
      );
    }

    const existingByCode = await authRepository.findByStudentCode(
      input.studentCode,
    );
    if (existingByCode && existingByCode.eduEmail !== email) {
      throw new AppError(
        409,
        'Mã số sinh viên đã tồn tại trên hệ thống.',
        'STUDENT_CODE_EXISTS',
      );
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const [passwordHash, otpCodeHash] = await Promise.all([
      bcrypt.hash(input.password, 10),
      bcrypt.hash(otp, 10),
    ]);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await authRepository.upsertPendingUser({
      eduEmail: email,
      studentCode: input.studentCode,
      fullName: input.fullName,
      faculty: input.faculty,
      passwordHash,
      otpCodeHash,
      otpExpiresAt,
    });

    await sendOtpEmail({
      to: user.eduEmail,
      fullName: user.fullName,
      otp,
    });

    return {
      eduEmail: user.eduEmail,
      isVerified: user.isVerified,
      message: 'Mã OTP 6 số đã được gửi tới email .edu.vn của bạn.',
    };
  }

  async verifyOtp(input: VerifyOtpInput) {
    const email = input.eduEmail.toLowerCase();
    const user = await authRepository.findByEmail(email);
    if (!user) {
      throw new AppError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND');
    }
    if (user.isVerified) {
      return { alreadyVerified: true, eduEmail: user.eduEmail };
    }
    if (
      !user.otpCodeHash ||
      !user.otpExpiresAt ||
      user.otpExpiresAt < new Date()
    ) {
      throw new AppError(
        400,
        'Mã OTP đã hết hạn hoặc không hợp lệ.',
        'OTP_EXPIRED',
      );
    }

    const valid = await bcrypt.compare(input.otp, user.otpCodeHash);
    if (!valid) {
      throw new AppError(400, 'Mã OTP không chính xác.', 'INVALID_OTP');
    }

    const { user: verifiedUser, referralRedeemed } =
      await authRepository.verifyUserAndRedeemReferral({
        userId: user.id,
        eduEmail: user.eduEmail,
        referralCode: input.referralCode,
      });

    const guestId = await getGuestSessionId();
    let mergedGuestOrders = 0;
    if (guestId) {
      mergedGuestOrders = await prisma.$transaction((tx) =>
        mergeGuestOrdersToUser(tx, guestId, verifiedUser.id),
      );
      await clearGuestSessionCookie();
    }

    const token = await signSessionToken({
      userId: verifiedUser.id,
      eduEmail: verifiedUser.eduEmail,
      fullName: verifiedUser.fullName,
      role: verifiedUser.role,
    });
    await setSessionCookie(token);

    return {
      user: {
        id: verifiedUser.id,
        studentCode: verifiedUser.studentCode,
        eduEmail: verifiedUser.eduEmail,
        fullName: verifiedUser.fullName,
        faculty: verifiedUser.faculty,
        role: verifiedUser.role,
        isVerified: verifiedUser.isVerified,
        freeListingQuota: verifiedUser.freeListingQuota,
        walletBalance: verifiedUser.walletBalance,
      },
      referralRedeemed,
      mergedGuestOrders,
    };
  }

  async login(input: LoginInput, ipAddress = '127.0.0.1') {
    const email = input.eduEmail.toLowerCase();
    const user = await authRepository.findByEmail(email);

    if (!user || !user.passwordHash) {
      throw new AppError(
        401,
        'Email hoặc mật khẩu không đúng.',
        'INVALID_CREDENTIALS',
      );
    }

    const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordOk) {
      await authRepository.recordSecurityLog(
        user.id,
        'FAILED_LOGIN_ATTEMPT',
        ipAddress,
        'MEDIUM',
      );
      throw new AppError(
        401,
        'Email hoặc mật khẩu không đúng.',
        'INVALID_CREDENTIALS',
      );
    }

    if (!user.isVerified) {
      throw new AppError(
        403,
        'Tài khoản chưa kích hoạt OTP qua email .edu.vn.',
        'NOT_VERIFIED',
      );
    }

    if (user.status === 'LOCKED') {
      await authRepository.recordSecurityLog(
        user.id,
        'LOCKED_ACCOUNT_LOGIN',
        ipAddress,
        'HIGH',
      );
      throw new AppError(403, 'Tài khoản đang bị tạm khóa.', 'ACCOUNT_LOCKED');
    }

    const guestId = await getGuestSessionId();
    let mergedGuestOrders = 0;
    if (guestId) {
      mergedGuestOrders = await prisma.$transaction((tx) =>
        mergeGuestOrdersToUser(tx, guestId, user.id),
      );
      await clearGuestSessionCookie();
    }

    const token = await signSessionToken({
      userId: user.id,
      eduEmail: user.eduEmail,
      fullName: user.fullName,
      role: user.role,
    });
    await setSessionCookie(token);

    return {
      id: user.id,
      studentCode: user.studentCode,
      eduEmail: user.eduEmail,
      fullName: user.fullName,
      faculty: user.faculty,
      role: user.role,
      creditPoints: user.creditPoints,
      trustScore: user.trustScore,
      freeListingQuota: user.freeListingQuota,
      walletBalance: user.walletBalance,
      mergedGuestOrders,
    };
  }

  async logout() {
    await clearSessionCookie();
    return { loggedOut: true };
  }

  async me() {
    const session = await getSessionUser();
    if (!session) return null;
    const user = await authRepository.findByEmail(session.eduEmail);
    if (!user) return null;
    return {
      id: user.id,
      studentCode: user.studentCode,
      eduEmail: user.eduEmail,
      fullName: user.fullName,
      faculty: user.faculty,
      role: user.role,
      creditPoints: user.creditPoints,
      trustScore: user.trustScore,
      isVerified: user.isVerified,
      freeListingQuota: user.freeListingQuota,
      walletBalance: user.walletBalance,
      bankId: user.bankId,
      bankAccountNo: user.bankAccountNo,
      bankAccountName: user.bankAccountName,
    };
  }
}

export const authService = new AuthService();
