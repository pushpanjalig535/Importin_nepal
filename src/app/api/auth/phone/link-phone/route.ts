import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { verifyOtpCode } from '@/lib/sms';
import { normalizePhoneNumber } from '@/lib/phone';
import { linkHistoricalOrdersToCustomer } from '@/lib/order-linker';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const { phone, otp } = body;

    if (!phone || !otp) {
      return NextResponse.json({ error: 'Phone and OTP are required' }, { status: 400 });
    }

    const norm = normalizePhoneNumber(phone);
    if (!norm.isValid) {
      return NextResponse.json({ error: norm.error || 'Invalid phone format' }, { status: 400 });
    }

    // Check if another account is already verified with this phone number
    const existingWithPhone = await prisma.user.findFirst({
      where: {
        phone: norm.e164,
        id: { not: auth.id },
        isPhoneVerified: true,
      },
    });

    if (existingWithPhone) {
      return NextResponse.json(
        { error: 'This phone number is already verified on another account.' },
        { status: 409 }
      );
    }

    // Verify OTP
    const verification = await verifyOtpCode(norm.e164, otp);
    if (!verification.success) {
      return NextResponse.json(
        { error: verification.message, attemptsRemaining: verification.attemptsRemaining },
        { status: 400 }
      );
    }

    // Update user record
    const updatedUser = await prisma.user.update({
      where: { id: auth.id },
      data: {
        phone: norm.e164,
        isPhoneVerified: true,
        phoneVerifiedAt: new Date(),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isPhoneVerified: true,
      },
    });

    // Link historical orders
    const linkResult = await linkHistoricalOrdersToCustomer(auth.id, norm.e164);

    return NextResponse.json({
      message: 'Phone number linked and verified successfully',
      user: updatedUser,
      linkedOrders: linkResult,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to link phone number' },
      { status: 500 }
    );
  }
}
