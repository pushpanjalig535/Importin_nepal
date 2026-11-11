/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // In Next.js 14 the external-packages API lives under experimental.
  // This prevents @prisma/client and prisma (which contain a ~25 MB native
  // SQLite engine binary) from being inlined into the ___netlify-server-handler
  // bundle.  Inlining them pushes the bundle over Netlify's upload size limit,
  // which causes the HTTP-500 / "invalid character '<'" upload failure.
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'prisma', 'exceljs', 'googleapis'],
  },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },
};

module.exports = nextConfig;
