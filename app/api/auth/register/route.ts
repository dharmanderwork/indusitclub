import { NextResponse } from 'next/server';
import { registerUserAccount } from '../../../../src/db/auth-queries.ts';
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
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      setupCode?: string;
    };

    const result = await registerUserAccount({
      name: String(body.name ?? ''),
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
      setupCode: body.setupCode ? String(body.setupCode) : undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = await createDbSession(result.user.id);
    const res = NextResponse.json({ user: result.user, token }, { status: 201 });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (error) {
    console.error('Auth register error:', error);
    return NextResponse.json({ error: 'Unable to create account right now.' }, { status: 500 });
  }
}
