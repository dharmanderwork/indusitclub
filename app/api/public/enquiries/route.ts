import { NextResponse } from 'next/server';
import { createPublicLead } from '../../../../src/db/queries.ts';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const fullName = String(body.fullName ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const email = String(body.email ?? '').trim();
    const interestedPlan = String(body.interestedPlan ?? 'Quarterly Performance').trim();
    const preferredBranch = String(body.preferredBranch ?? 'Koramangala Flagship').trim();
    const notes = String(body.notes ?? '').trim();

    if (fullName.length < 2) {
      return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (phone.replace(/\D/g, '').length < 10) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
    }

    const lead = await createPublicLead({
      fullName,
      phone,
      email,
      interestedPlan,
      preferredBranch,
      notes,
    });

    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } catch (error: unknown) {
    console.error('Public enquiry POST error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to submit enquiry right now.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
