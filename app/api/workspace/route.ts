import { NextResponse } from 'next/server';
import { verifyAuthRequest } from '../../../src/lib/auth-server.ts';
import { getWorkspaceBundle } from '../../../src/db/queries.ts';
import type { UserRole } from '../../../lib/types';

export async function GET(req: Request) {
  try {
    const user = await verifyAuthRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: Sign in required.' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const tenantIdParam = searchParams.get('tenantId');
    const isSuperAdmin = user.role === 'super_admin';
    const requestedTenantId =
      isSuperAdmin && tenantIdParam && Number.isFinite(Number(tenantIdParam))
        ? Number(tenantIdParam)
        : user.tenantId;

    const bundle = await getWorkspaceBundle(requestedTenantId, {
      role: user.role as UserRole,
      memberEmail: user.email,
      branchId: user.branchId ?? null,
      includeAllTenants: isSuperAdmin,
    });
    return NextResponse.json({ user, bundle });
  } catch (error: unknown) {
    console.error('Workspace GET error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to load workspace.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
