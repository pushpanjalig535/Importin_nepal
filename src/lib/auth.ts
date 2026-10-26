import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'import_in_nepal_fallback_secret_key_change_me';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

/** Legacy token support is retained only while existing users are migrated. */
export function signToken(payload: AuthUser): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
}

function getAccessToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return req.cookies.get('ion_supabase_access_token')?.value || null;
}

/** Validates Supabase Auth and resolves its subject to the local Prisma user. */
export async function getAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const accessToken = getAccessToken(req);
  if (accessToken && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
    const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (!error && data.user) {
      const user = await prisma.user.findUnique({
        where: { supabaseAuthUserId: data.user.id },
        select: { id: true, email: true, fullName: true, role: true, isActive: true },
      });
      if (!user || !user.isActive) return null;
      return { id: user.id, email: user.email || '', fullName: user.fullName, role: user.role };
    }
    return null;
  }

  // Transitional fallback for existing sessions before Supabase cutover.
  const legacyHeader = req.headers.get('authorization');
  const legacyToken = legacyHeader?.startsWith('Bearer ') ? legacyHeader.slice(7).trim() : req.cookies.get('ion_token')?.value;
  return legacyToken ? verifyToken(legacyToken) : null;
}

export function isAdminUser(user: AuthUser | null): boolean {
  return !!user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN');
}

export function isStaffUser(user: AuthUser | null): boolean {
  return !!user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT');
}
