/** @type {import('next').NextConfig} */
const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const backendUrl = process.env.BACKEND_URL || 'http://localhost:4000';

const nextConfig = {
  // Static export for GitHub Pages
  ...(isGitHubPages && {
    output: 'export',
    basePath: '/Semestra',
    images: { unoptimized: true },
  }),

  // Rewrites only work in non-export mode (local dev / server deployment)
  ...(!isGitHubPages && {
    async rewrites() {
      return [
        {
          source: '/api/:path*',
          destination: `${backendUrl}/api/:path*`,
        },
        {
          source: '/uploads/:path*',
          destination: `${backendUrl}/uploads/:path*`,
        },
      ];
    },
  }),

  // Headers to fix Firebase OAuth popup issues
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
