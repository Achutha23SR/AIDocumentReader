import path from 'node:path';

// Resolve the monorepo root using the platform's path rules (Windows and POSIX).
const projectRoot = path.resolve(process.cwd(), '..');
const nextConfig = {
  turbopack: { root: projectRoot },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.API_INTERNAL_URL || 'http://127.0.0.1:4000'}/api/:path*` }];
  },
};
export default nextConfig;
