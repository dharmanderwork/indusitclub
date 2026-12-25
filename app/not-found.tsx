import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="site-theme min-h-screen flex items-center justify-center px-6 py-20">
      <div className="max-w-md text-center">
        <p className="font-mono text-[13px] font-medium text-[#F5B800]">404</p>
        <h1 className="site-display mt-2 text-[46px] font-bold leading-none text-[#F5F5F4]">
          Page Not Found
        </h1>
        <p className="mt-3 text-[15px] text-[#A3A3AA]">
          The page you are looking for moved or no longer exists.
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="site-gold-btn inline-flex h-11 items-center gap-2 rounded-[10px] px-5 text-[14px]"
          >
            Back Home
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/contact"
            className="site-outline-btn inline-flex h-11 items-center rounded-[10px] px-5 text-[14px]"
          >
            Contact
          </Link>
        </div>
      </div>
    </main>
  );
}
