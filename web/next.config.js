/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const target = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1';
    return [{ source: '/api/v1/:path*', destination: `${target}/:path*` }];
  },
};

module.exports = nextConfig;
