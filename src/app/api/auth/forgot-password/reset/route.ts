import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { normalizePhoneNumber } from '@/lib/phone';
import { verifyOtpCode } from '@/lib/sms';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawIdentifier = String(body.identifier || '').trim();
    const otp = String(body.otp || '').trim();
    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!rawIdentifier) {
      return NextResponse.json({ error: 'Account identifier is required' }, { status: 400 });
    }
    if (!otp || otp.length !== 6) {
      return NextResponse.json({ error: 'Please enter a valid 6-digit verification code' }, { status: 400 });
    }
    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json({ error: 'New password must be at least 6 characters long' }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'Passwords do not match' }, { status: 400 });
    }

    const isEmail = rawIdentifier.includes('@');
    let user: any = null;

    if (isEmail) {
      user = await prisma.user.findUnique({
        where: { email: rawIdentifier.toLowerCase() },
      });
    } else {
      const norm = normalizePhoneNumber(rawIdentifier);
      if (norm.isValid) {
        user = await prisma.user.findFirst({
          where: {
            OR: [
              { phone: norm.e164 },
              { phone: norm.national },
              { phone: rawIdentifier },
            ],
          },
        });
      }
    }

    if (!user || !user.phone) {
      return NextResponse.json({ error: 'Invalid verification code or identifier' }, { status: 400 });
    }

    // Verify OTP code securely against user's phone number
    const verification = await verifyOtpCode(user.phone, otp);

    if (!verification.success) {
      return NextResponse.json(
        { error: verification.message, attemptsRemaining: verification.attemptsRemaining },
        { status: 400 }
      );
    }

    // Hash the new password using bcrypt
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update user record
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Write audit log entry
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'PASSWORD_RESET',
        entityName: 'User',
        entityId: user.id,
        newValue: 'Password reset via phone OTP verification',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to reset password' },
      { status: 500 }
    );
  }
}
