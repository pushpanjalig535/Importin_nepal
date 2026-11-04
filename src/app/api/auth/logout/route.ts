import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  const res = NextResponse.json({ message: 'Logged out successfully' });
  res.cookies.delete('ion_token');
  res.cookies.delete('ion_supabase_access_token');
  return res;
}
