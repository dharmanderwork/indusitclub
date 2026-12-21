import { NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  isSameOriginMutation,
  revokeDbSessionFromRequest,
} from '../../../../src/lib/auth-server.ts';

export async function POST(req: Request) {
  try {
    if (!isSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
    }
    await revokeDbSessionFromRequest(req);
    const res = NextResponse.json({ ok: true });
    res.headers.set('Set-Cookie', buildClearSessionCookieHeader());
    return res;
  } catch (error) {
    console.error('Auth logout error:', error);
    const res = NextResponse.json({ ok: true });
    res.headers.set('Set-Cookie', buildClearSessionCookieHeader());
    return res;
  }
}
