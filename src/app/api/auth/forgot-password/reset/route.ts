import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const dynamic = 'force-dynamic';

const JWT_SECRET = process.env.JWT_SECRET || 'import_in_nepal_fallback_secret_key_change_me';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const resetToken = String(body.resetToken || '').trim();
    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!resetToken) {
      return NextResponse.json(
        { error: 'Password reset authorization token is missing or invalid. Please verify your details again.' },
        { status: 401 }
      );
    }

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'New password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match. Please ensure both fields are identical.' },
        { status: 400 }
      );
    }

    // Decode the token first to inspect the payload (without verification yet to extract userId)
    let decodedUnverified: any;
    try {
      decodedUnverified = jwt.decode(resetToken);
    } catch {
      return NextResponse.json(
        { error: 'Invalid reset token format. Please restart the reset process.' },
        { status: 400 }
      );
    }

    if (!decodedUnverified || !decodedUnverified.userId || decodedUnverified.type !== 'password_reset_authorized') {
      return NextResponse.json(
        { error: 'Invalid or malformed reset authorization token.' },
        { status: 400 }
      );
    }

    // Retrieve user from DB to check current passwordHash and active status
    const user = await prisma.user.findUnique({
      where: { id: decodedUnverified.userId },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Account not found or inactive. Please contact support.' },
        { status: 404 }
      );
    }

    // Verify token using JWT_SECRET + user.passwordHash
    // This strictly ensures:
    // 1. Signature authenticity and expiration (< 15 mins)
    // 2. Single-use: if password has already been changed once, user.passwordHash is different, so verification will fail immediately!
    const tokenSecret = `${JWT_SECRET}_${user.passwordHash}`;
    try {
      jwt.verify(resetToken, tokenSecret);
    } catch (jwtErr: any) {
      if (jwtErr.name === 'TokenExpiredError') {
        return NextResponse.json(
          { error: 'Reset session has expired. Please verify your details again to reset your password.' },
          { status: 401 }
        );
      }
      return NextResponse.json(
        { error: 'Reset authorization is invalid or has already been used. Please verify your details again.' },
        { status: 401 }
      );
    }

    // Hash the new password securely
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // Update user password in the database
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newPasswordHash },
    });

    // Create an audit log record
    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'PASSWORD_RESET',
          entityName: 'User',
          entityId: user.id,
          newValue: 'Password successfully reset via email and phone verification',
        },
      });
    } catch (auditErr) {
      // Audit log error shouldn't fail password update
      console.warn('Failed to record password reset audit log:', auditErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Password has been reset successfully! You can now log in with your new password.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to complete password reset.' },
      { status: 500 }
    );
  }
}
