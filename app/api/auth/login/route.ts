import { NextResponse } from 'next/server';
import { authenticateUserWithPassword } from '../../../../src/db/auth-queries.ts';
import {
  buildSessionCookieHeader,
  createDbSession,
  isSameOriginMutation,
} from '../../../../src/lib/auth-server.ts';

export async function POST(req: Request) {
  try {
    if (!isSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
    }
    const body = (await req.json()) as { email?: string; password?: string };

    const result = await authenticateUserWithPassword({
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    const token = await createDbSession(result.user.id);
    const res = NextResponse.json({ user: result.user, token });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (error) {
    console.error('Auth login error:', error);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
