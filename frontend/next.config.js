/** @type {import('next').NextConfig} */
const DEFAULT_BACKEND_ORIGIN = 'https://connect.baptistnha.uk';

const trimTrailingSlash = (value) => value.replace(/\/$/, '');

const isLoopbackFrontendOrigin = (origin) =>
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::3000)?$/i.test(origin);

const getBackendOrigin = () => {
  const configuredValue = trimTrailingSlash(
    process.env.NEXT_PUBLIC_BACKEND_ORIGIN || DEFAULT_BACKEND_ORIGIN
  );
  const absoluteOriginMatch = configuredValue.match(/^https?:\/\/[^/]+/);
  if (!absoluteOriginMatch) {
    return DEFAULT_BACKEND_ORIGIN;
  }
  const origin = absoluteOriginMatch[0];
  return isLoopbackFrontendOrigin(origin) ? DEFAULT_BACKEND_ORIGIN : origin;
};

const BACKEND_ORIGIN = getBackendOrigin();

const nextConfig = {
  reactStrictMode: true,
  skipTrailingSlashRedirect: true,
  productionBrowserSourceMaps: false,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '8000',
      },
      {
        protocol: 'https',
        hostname: 'connect.baptistnha.uk',
      },
      {
        protocol: 'https',
        hostname: '*.r2.cloudflarestorage.com',
      },
      {
        protocol: 'https',
        hostname: '*.aupp.edu.kh',
      },
    ],
  },
  async rewrites() {
    return {
      // Use 'beforeFiles' to ensure rewrites run before Next.js handles the request
      beforeFiles: [
        {
          source: '/api/v1/:path*/',
          destination: `${BACKEND_ORIGIN}/api/v1/:path*/`,
        },
        {
          source: '/api/v1/:path*',
          destination: `${BACKEND_ORIGIN}/api/v1/:path*`,
        },
        {
          source: '/api/:path*/',
          destination: `${BACKEND_ORIGIN}/api/:path*/`,
        },
        {
          source: '/api/:path*',
          destination: `${BACKEND_ORIGIN}/api/:path*`,
        },
      ],
    };
  },
};

module.exports = nextConfig;
