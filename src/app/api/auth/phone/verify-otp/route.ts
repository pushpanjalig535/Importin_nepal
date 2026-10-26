import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyOtpCode } from '@/lib/sms';
import { normalizePhoneNumber } from '@/lib/phone';
import { signToken } from '@/lib/auth';
import { linkHistoricalOrdersToCustomer } from '@/lib/order-linker';
import { mergeGuestCartIntoUser } from '@/lib/cart';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone, otp, fullName } = body;

    if (!phone || !otp) {
      return NextResponse.json({ error: 'Phone number and OTP code are required' }, { status: 400 });
    }

    const norm = normalizePhoneNumber(phone);
    if (!norm.isValid) {
      return NextResponse.json({ error: norm.error || 'Invalid phone format' }, { status: 400 });
    }

    // 1. Verify OTP code
    const verification = await verifyOtpCode(norm.e164, otp);
    if (!verification.success) {
      return NextResponse.json(
        { error: verification.message, attemptsRemaining: verification.attemptsRemaining },
        { status: 400 }
      );
    }

    // 2. Check if user already exists with this phone number
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: norm.e164 },
          { phone: norm.national },
        ],
      },
    });

    if (user) {
      // Existing user: mark phone verified
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          phone: norm.e164,
          isPhoneVerified: true,
          phoneVerifiedAt: new Date(),
          fullName: user.fullName || fullName || 'Customer',
        },
      });
    } else {
      // New user: create customer account
      const defaultEmail = `${norm.national}@customer.importinnepal.com`;
      user = await prisma.user.create({
        data: {
          fullName: fullName && fullName.trim() ? fullName.trim() : `Customer ${norm.national.slice(-4)}`,
          phone: norm.e164,
          email: defaultEmail,
          role: 'CUSTOMER', // Strict security: Never elevated to admin via phone login!
          isPhoneVerified: true,
          phoneVerifiedAt: new Date(),
          isActive: true,
        },
      });
    }

    // 3. Connect historical orders to verified phone number
    const linkResult = await linkHistoricalOrdersToCustomer(user.id, norm.e164);

    // 4. Auto-merge guest cart items into customer account upon phone login
    const guestToken = req.cookies.get('ion_guest_token')?.value;
    if (guestToken) {
      await mergeGuestCartIntoUser(user.id, guestToken);
    }

    // 5. Issue JWT and set Secure HTTP-Only Cookie
    const userPayload = {
      id: user.id,
      email: user.email || `${norm.national}@customer.importinnepal.com`,
      fullName: user.fullName,
      role: user.role,
    };

    const token = signToken(userPayload);

    const res = NextResponse.json({
      message: 'Login successful via phone verification',
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        email: user.email,
        role: user.role,
        isPhoneVerified: true,
      },
      token,
      linkedOrders: linkResult,
    });

    res.cookies.set('ion_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    if (guestToken) {
      res.cookies.delete('ion_guest_token');
    }

    return res;
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Phone verification failed' },
      { status: 500 }
    );
  }
}
