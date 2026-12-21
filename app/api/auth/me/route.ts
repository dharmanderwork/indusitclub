import { NextResponse } from 'next/server';
import { verifyAuthRequest } from '../../../../src/lib/auth-server.ts';
import { hasConfiguredSuperAdminPassword } from '../../../../src/db/auth-queries.ts';

export async function GET(req: Request) {
  try {
    const [user, superAdminExists] = await Promise.all([
      verifyAuthRequest(req),
      hasConfiguredSuperAdminPassword(),
    ]);
    return NextResponse.json({
      user,
      superAdminBootstrapRequired: !superAdminExists,
    });
  } catch (error) {
    console.error('Auth me error:', error);
    return NextResponse.json({ user: null, superAdminBootstrapRequired: false }, { status: 200 });
  }
}
