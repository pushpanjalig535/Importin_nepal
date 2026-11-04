import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';
import { normalizePhoneNumber } from '@/lib/phone';
import { mergeGuestCartIntoUser } from '@/lib/cart';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const email = String(body.email || '').trim().toLowerCase();
  const token = String(body.otp || '').trim();
  if (!email || !token) return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 });
  if (!url || !key) return NextResponse.json({ error: 'Email sign-in is not configured yet' }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error || !data.session || !data.user) {
    return NextResponse.json({ error: error?.message || 'Invalid or expired verification code' }, { status: 400 });
  }

  let user = await prisma.user.findFirst({
    where: { OR: [{ supabaseAuthUserId: data.user.id }, { email }] },
  });
  if (user?.supabaseAuthUserId && user.supabaseAuthUserId !== data.user.id) {
    return NextResponse.json({ error: 'This email is already linked to another account. Contact support.' }, { status: 409 });
  }

  if (!user) {
    const fullName = String(body.fullName || '').trim();
    const phone = normalizePhoneNumber(String(body.phone || ''));
    if (!fullName || !phone.isValid) {
      return NextResponse.json({ error: 'New customers must provide a full name and valid phone number.' }, { status: 400 });
    }
    user = await prisma.user.create({
      data: { fullName, email, phone: phone.e164, supabaseAuthUserId: data.user.id, emailVerifiedAt: new Date(), role: 'CUSTOMER' },
    });
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { supabaseAuthUserId: data.user.id, emailVerifiedAt: new Date(), email },
    });
  }
  if (!user.isActive) return NextResponse.json({ error: 'This account is inactive. Contact support.' }, { status: 403 });

  const guestToken = req.cookies.get('ion_guest_token')?.value;
  if (guestToken) await mergeGuestCartIntoUser(user.id, guestToken);
  const response = NextResponse.json({
    message: 'Signed in successfully',
    user: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role, isPhoneVerified: user.isPhoneVerified },
  });
  response.cookies.set('ion_supabase_access_token', data.session.access_token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: data.session.expires_in });
  response.cookies.delete('ion_token');
  if (guestToken) response.cookies.delete('ion_guest_token');
  return response;
}
