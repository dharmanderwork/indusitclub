import { NextResponse } from 'next/server';
import { getPublicSiteData, getWorkspaceBundle } from '../../../../src/db/queries.ts';
import { isDemoPreviewEnabled } from '../../../../src/lib/client-config.ts';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const includePreview = searchParams.get('preview') === '1';
    const tenantIdParam = searchParams.get('tenantId');

    if (includePreview) {
      if (!isDemoPreviewEnabled()) {
        return NextResponse.json(
          { error: 'Demo preview is disabled in production. Please sign in.' },
          { status: 403 },
        );
      }
      const requestedTenantId = tenantIdParam ? Number(tenantIdParam) : undefined;
      const bundle = await getWorkspaceBundle(
        requestedTenantId && Number.isFinite(requestedTenantId)
          ? requestedTenantId
          : undefined,
      );
      return NextResponse.json({ bundle });
    }

    const data = await getPublicSiteData();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error('Public site GET error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to load gym website data.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
