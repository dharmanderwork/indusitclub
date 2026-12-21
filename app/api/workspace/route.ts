import { NextResponse } from 'next/server';
import { verifyBearerRequest } from '../../../src/lib/auth-server.ts';
import { getOrCreateAuthUser, getWorkspaceBundle } from '../../../src/db/queries.ts';
import type { UserRole } from '../../../lib/types';

export async function GET(req: Request) {
  try {
    const decoded = await verifyBearerRequest(req);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized: Sign in required.' }, { status: 401 });
    }

    const user = await getOrCreateAuthUser(
      decoded.uid,
      decoded.email ?? '',
      decoded.name ?? '',
    );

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
