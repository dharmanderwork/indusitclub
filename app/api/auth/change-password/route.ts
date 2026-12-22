import { NextResponse } from 'next/server';
import { verifyAuthRequest } from '../../../../src/lib/auth-server.ts';
import { changeOwnPassword } from '../../../../src/db/auth-queries.ts';

export async function POST(req: Request) {
  try {
    const user = await verifyAuthRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: Sign in required.' }, { status: 401 });
    }

    const body = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const result = await changeOwnPassword({
      userId: user.id,
      currentPassword: String(body.currentPassword ?? ''),
      newPassword: String(body.newPassword ?? ''),
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { ok: false, error: 'Unable to update password right now. Please try again.' },
      { status: 500 },
    );
  }
}
