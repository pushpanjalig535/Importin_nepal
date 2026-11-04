import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, createAccount = false } = body;
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized || !/^\S+@\S+\.\S+$/.test(normalized)) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
    }
    if (!url || !key) {
      return NextResponse.json({ error: 'Email sign-in is not configured yet' }, { status: 503 });
    }
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: { shouldCreateUser: Boolean(createAccount) }
    });
    if (error) {
      const msg = error.message || 'Unable to send a sign-in code';
      const status = error.status || (msg.toLowerCase().includes('rate') ? 429 : 400);
      return NextResponse.json({ error: msg }, { status });
    }
    return NextResponse.json({ message: 'If the email can receive sign-in codes, a code has been sent.' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
