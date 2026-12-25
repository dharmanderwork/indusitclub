import { redirect } from 'next/navigation';

export default async function LocationsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; plan?: string }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  if (params.branch) qs.set('branch', params.branch);
  if (params.plan) qs.set('plan', params.plan);
  const query = qs.toString();
  redirect(query ? `/contact?${query}#trial` : '/contact');
}
