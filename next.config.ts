import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function createNextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    // Isolate dev server artifacts from production builds (.next) so concurrent
    // dev traffic never overwrites manifests during `next build` / deployment.
    ...(isDevServer ? { distDir: '.next-dev' } : {}),
    reactStrictMode: true,
    devIndicators: false,
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: false,
    },
    // Allow access to remote image placeholder.
    images: {
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'picsum.photos',
          port: '',
          pathname: '/**',
        },
      ],
    },
    ...(process.env.VERCEL ? {} : { output: 'standalone' as const }),
    serverExternalPackages: ['pg', 'firebase-admin'],
    experimental: {
      webpackMemoryOptimizations: true,
      optimizePackageImports: ['lucide-react', 'motion'],
    },
    transpilePackages: ['motion'],
    webpack: (config, { dev }) => {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}
