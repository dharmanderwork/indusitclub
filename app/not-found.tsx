import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-white text-black flex flex-col items-center justify-center px-6 py-16">
      <div className="max-w-md w-full text-center space-y-4">
        <p className="font-mono text-[13px] font-medium text-[#0550AE]">404</p>
        <h1 className="font-display text-[28px] font-semibold tracking-[-0.025em] text-black">
          Page not found
        </h1>
        <p className="text-[14px] leading-[1.55] text-[#262626]">
          The page you are looking for has moved or does not exist. Return to the home page to
          explore studio programs, memberships, and fitness calculators.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="mainline-btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-[12px] px-4 text-[14px] font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
          <Link
            href="/portal"
            className="mainline-btn-outline inline-flex h-10 items-center justify-center rounded-[12px] px-4 text-[14px] font-medium"
          >
            Member Login
          </Link>
        </div>
      </div>
    </div>
  );
}
