import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

export default nextConfig;
