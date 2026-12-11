const projectRoot = process.cwd();
const nextConfig = {
  turbopack: { root: projectRoot.slice(0, projectRoot.lastIndexOf('/')) },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.API_INTERNAL_URL || 'http://127.0.0.1:4000'}/api/:path*` }];
  },
};
export default nextConfig;
