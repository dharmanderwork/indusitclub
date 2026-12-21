import { NextResponse } from 'next/server';
import { verifyBearerRequest } from '../../../../src/lib/auth-server.ts';
import {
  ensureMemberProfileForAuthUser,
  executeWorkspaceMutation,
  getOrCreateAuthUser,
  getWorkspaceBundle,
} from '../../../../src/db/queries.ts';
import { canPerformAction, getSameDayVisitingBranchId, toIstDateKey } from '../../../../lib/gym-rules';
import type { UserRole } from '../../../../lib/types';

export async function POST(req: Request) {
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

    const body = (await req.json()) as {
      tenantId?: number;
      action?: string;
      payload?: Record<string, unknown>;
    };

    const action = String(body.action ?? '').trim();
    if (!action) {
      return NextResponse.json({ error: 'Missing workspace action.' }, { status: 400 });
    }

    const role = user.role as UserRole;
    const isSuperAdmin = role === 'super_admin';
    const targetTenantId =
      isSuperAdmin && body.tenantId && Number.isFinite(Number(body.tenantId))
        ? Number(body.tenantId)
        : user.tenantId;

    if (!canPerformAction(role, action)) {
      return NextResponse.json(
        { error: `Forbidden: Your role (${role.replace('_', ' ')}) cannot perform this action.` },
        { status: 403 },
      );
    }

    const sanitizedPayload: Record<string, unknown> = { ...(body.payload ?? {}) };

    // Lock branch-scoped staff to their assigned branch when one is set on their account.
    // Front Desk can still check in visiting members across branches.
    if (
      user.branchId &&
      action !== 'check_in' &&
      (role === 'branch_manager' || role === 'front_desk' || role === 'trainer' || role === 'consultant')
    ) {
      sanitizedPayload.branchId = user.branchId;
    }

    if (role === 'member') {
      const ownMember = await ensureMemberProfileForAuthUser({
        tenantId: targetTenantId,
        email: user.email,
        name: user.name,
      });
      if (!ownMember) {
        return NextResponse.json({ error: 'Member profile not found.' }, { status: 404 });
      }
      // Always bind member actions strictly to the authenticated member's own ID.
      sanitizedPayload.memberId = ownMember.id;
      const requestedBranchId = Number(sanitizedPayload.branchId);
      let allowedBranchId = ownMember.branchId;
      if (action === 'schedule_pt_session' && requestedBranchId && requestedBranchId !== ownMember.branchId) {
        const ownBundle = await getWorkspaceBundle(targetTenantId, {
          role: 'member',
          memberEmail: user.email,
          includeAllTenants: false,
        });
        const visitingToday = getSameDayVisitingBranchId(
          ownBundle.attendance,
          ownMember.id,
          ownMember.branchId,
          toIstDateKey(new Date().toISOString()),
        );
        if (visitingToday === requestedBranchId) {
          allowedBranchId = visitingToday;
        }
      }
      sanitizedPayload.branchId = allowedBranchId;
    }

    const result = await executeWorkspaceMutation(
      { email: user.email, role, branchId: user.branchId ?? null },
      targetTenantId,
      action,
      sanitizedPayload,
    );

    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }

    const bundle = await getWorkspaceBundle(targetTenantId, {
      role,
      memberEmail: user.email,
      branchId: user.branchId ?? null,
      includeAllTenants: isSuperAdmin,
    });
    return NextResponse.json({ ...result, bundle });
  } catch (error: unknown) {
    console.error('Workspace action POST error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to complete action.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
