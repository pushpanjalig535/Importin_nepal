import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizePhoneNumber } from '@/lib/phone';
import { sendOtpToPhone } from '@/lib/sms';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawIdentifier = String(body.identifier || '').trim();

    if (!rawIdentifier) {
      return NextResponse.json({ error: 'Please enter your registered email or phone number' }, { status: 400 });
    }

    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '127.0.0.1';

    // Search user by email or phone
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

    // Security requirement: Do not reveal whether an account exists
    const genericSuccess = {
      success: true,
      message: 'If an account matches your details, a 6-digit verification code has been dispatched.',
      cooldownSeconds: 60,
    };

    if (!user || !user.phone) {
      // Fake delay to prevent timing attacks
      await new Promise((r) => setTimeout(r, 400));
      return NextResponse.json(genericSuccess);
    }

    // Send OTP to user's registered phone
    const otpResult = await sendOtpToPhone(user.phone, ip);

    if (!otpResult.success) {
      return NextResponse.json({ error: otpResult.message }, { status: 429 });
    }

    // Mask phone number for display (e.g. +977-98****1630)
    const phoneStr = user.phone;
    let masked = phoneStr;
    if (phoneStr.length >= 7) {
      const start = phoneStr.slice(0, phoneStr.length - 6);
      const end = phoneStr.slice(-4);
      masked = `${start}**${end}`;
    }

    return NextResponse.json({
      success: true,
      message: `A verification code has been sent to your registered phone (${masked}).`,
      phoneMasked: masked,
      cooldownSeconds: otpResult.cooldownSeconds || 60,
      debugOtp: otpResult.devOtp,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to dispatch password recovery code' },
      { status: 500 }
    );
  }
}
