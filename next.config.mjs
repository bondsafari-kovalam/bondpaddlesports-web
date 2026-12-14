/** @type {import('next').NextConfig} */

// Public media isn't content-hashed, so it is cached for a week with background revalidation rather
// than marked immutable; a replaced file with the same name reaches visitors within a week at most.
const mediaCache = 'public, max-age=604800, stale-while-revalidate=86400'
const investorHeaders = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'private, no-store' }]

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // Investor files are read from disk by the signed-in routes, so ship them with those functions only.
  outputFileTracingIncludes: {
    '/investor/**/download': ['./private/investor-documents/**/*'],
    '/investor/**/file': ['./private/investor-documents/**/*'],
  },
  images: {
    // Responsive AVIF/WebP via next/image. Unsplash stand-ins are optimised too until Bond photography replaces them.
    formats: ['image/avif', 'image/webp'],
    // 60 for film posters under the ink wash, 75 (the default) for everything else.
    qualities: [60, 75],
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      // Location and activity photos uploaded through the admin panel (S3).
      { protocol: 'https', hostname: '*.s3.ap-south-1.amazonaws.com' },
      // Development only: photos uploaded to the local Docker backend's MinIO (bondpaddlesports-backend compose.dev.yaml).
      ...(process.env.NODE_ENV !== 'production'
        ? [{ protocol: 'http', hostname: 'localhost', port: '29000', pathname: '/bps-media-dev/**' }]
        : []),
    ],
    // Development only: on NAT64/DNS64 networks S3 resolves to 64:ff9b::/96 addresses, which the optimizer treats as
    // private and rejects with 400. remotePatterns above still limit which hosts can be fetched. Off in production.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production',
    deviceSizes: [420, 640, 828, 1080, 1280, 1600, 2048],
    imageSizes: [96, 160, 256, 384],
    minimumCacheTTL: 2592000,
  },
  async headers() {
    return [
      // The investor portal is private: keep it out of search results and shared caches.
      // The reader's file route is left out: it sets its own headers so a browser can revalidate it (304) instead of re-downloading.
      { source: '/investor', headers: investorHeaders },
      { source: '/investor/:path((?!documents/[^/]+/file$).*)', headers: investorHeaders },
      { source: '/video/:path*', headers: [{ key: 'Cache-Control', value: mediaCache }] },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: mediaCache }] },
      { source: '/logo-288.:ext', headers: [{ key: 'Cache-Control', value: mediaCache }] },
    ]
  },
}

export default nextConfig
