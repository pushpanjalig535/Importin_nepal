import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizePhoneNumber, arePhonesEquivalent } from '@/lib/phone';
import jwt from 'jsonwebtoken';

export const dynamic = 'force-dynamic';

const JWT_SECRET = process.env.JWT_SECRET || 'import_in_nepal_fallback_secret_key_change_me';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();

    if (!email || !phone) {
      return NextResponse.json(
        { error: 'Both registered email and phone number are required.' },
        { status: 400 }
      );
    }

    // Basic email format check
    if (!email.includes('@') || !email.includes('.')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    // Look up account by email
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        phone: true,
        passwordHash: true,
        isActive: true,
      },
    });

    // Timing attack defense & generic error:
    // If account not found, inactive, or phone doesn't match, return generic error.
    // Do NOT reveal whether email or phone independently exists.
    const genericMismatchError = 'The email and phone number provided do not match our records.';

    if (!user || !user.isActive || !user.phone) {
      // Small simulated delay to normalize timing
      await new Promise((resolve) => setTimeout(resolve, 300));
      return NextResponse.json(
        { error: genericMismatchError },
        { status: 400 }
      );
    }

    // Check if entered phone matches the registered user's phone
    const matches = arePhonesEquivalent(user.phone, phone);

    if (!matches) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return NextResponse.json(
        { error: genericMismatchError },
        { status: 400 }
      );
    }

    // Both match!
    // Issue a short-lived (15 minutes), single-use reset authorization token.
    // By signing with `JWT_SECRET + user.passwordHash`, the token automatically becomes
    // immediately invalidated the instant the user's password changes!
    const tokenSecret = `${JWT_SECRET}_${user.passwordHash}`;
    const resetToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        type: 'password_reset_authorized',
      },
      tokenSecret,
      { expiresIn: '15m' }
    );

    return NextResponse.json({
      success: true,
      message: 'Details verified successfully. Please set your new password.',
      resetToken,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to verify account details' },
      { status: 500 }
    );
  }
}
