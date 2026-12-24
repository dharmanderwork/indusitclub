import { NextResponse } from 'next/server';
import { verifyAuthRequest } from '@/src/lib/auth-server';
import { updateOwnProfile } from '@/src/db/auth-queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const user = await verifyAuthRequest(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  let body: { name?: string; phone?: string; gender?: string; dob?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const result = await updateOwnProfile({
    userId: user.id,
    name: String(body.name ?? ''),
    phone: String(body.phone ?? ''),
    gender: String(body.gender ?? ''),
    dob: String(body.dob ?? ''),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, user: result.user });
}
