const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

/** @type {import('next').NextConfig} */
const DEFAULT_REMOTE_BACKEND_ORIGIN = 'https://connect.baptistnha.uk';
const DEFAULT_LOCAL_BACKEND_ORIGIN = 'http://localhost:8000';
const HEALTHCHECK_PATH = '/api/v1/health/';

const trimTrailingSlash = (value) => value.replace(/\/$/, '');

const getOriginFromEnv = (value) => {
  if (!value) return null;
  const trimmed = trimTrailingSlash(value);
  const match = trimmed.match(/^https?:\/\/[^/]+/);
  return match ? match[0] : null;
};

const LOCAL_BACKEND_ORIGIN =
  getOriginFromEnv(process.env.NEXT_PUBLIC_LOCAL_BACKEND_ORIGIN) ||
  DEFAULT_LOCAL_BACKEND_ORIGIN;
const REMOTE_BACKEND_ORIGIN =
  getOriginFromEnv(process.env.NEXT_PUBLIC_REMOTE_BACKEND_ORIGIN) ||
  getOriginFromEnv(process.env.NEXT_PUBLIC_BACKEND_ORIGIN) ||
  DEFAULT_REMOTE_BACKEND_ORIGIN;
const FORCED_BACKEND_ORIGIN = getOriginFromEnv(process.env.NEXT_PUBLIC_BACKEND_ORIGIN);

const probeBackend = (origin) =>
  new Promise((resolve) => {
    try {
      const url = new URL(HEALTHCHECK_PATH, origin);
      const isHttps = url.protocol === 'https:';
      const transport = isHttps ? require('https') : require('http');
      const request = transport.request(
        {
          method: 'GET',
          hostname: url.hostname,
          port: url.port || (isHttps ? 443 : 80),
          path: url.pathname,
          timeout: 800,
        },
        (response) => {
          response.resume();
          resolve(response.statusCode && response.statusCode < 400);
        }
      );
      request.on('timeout', () => {
        request.destroy();
        resolve(false);
      });
      request.on('error', () => resolve(false));
      request.end();
    } catch (error) {
      resolve(false);
    }
  });

let resolvedBackendOrigin;
const resolveBackendOrigin = async () => {
  if (resolvedBackendOrigin) {
    return resolvedBackendOrigin;
  }
  if (FORCED_BACKEND_ORIGIN) {
    resolvedBackendOrigin = FORCED_BACKEND_ORIGIN;
    return resolvedBackendOrigin;
  }
  const localAvailable = await probeBackend(LOCAL_BACKEND_ORIGIN);
  resolvedBackendOrigin = localAvailable
    ? LOCAL_BACKEND_ORIGIN
    : REMOTE_BACKEND_ORIGIN;
  return resolvedBackendOrigin;
};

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
        port: '3000',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '3000',
      },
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
    const backendOrigin = await resolveBackendOrigin();
    return {
      // Use 'beforeFiles' to ensure rewrites run before Next.js handles the request
      beforeFiles: [
        {
          source: '/media/:path*/',
          destination: `${backendOrigin}/media/:path*/`,
        },
        {
          source: '/media/:path*',
          destination: `${backendOrigin}/media/:path*`,
        },
        {
          source: '/api/v1/:path*/',
          destination: `${backendOrigin}/api/v1/:path*/`,
        },
        {
          source: '/api/v1/:path*',
          destination: `${backendOrigin}/api/v1/:path*`,
        },
        {
          source: '/api/:path*/',
          destination: `${backendOrigin}/api/:path*/`,
        },
        {
          source: '/api/:path*',
          destination: `${backendOrigin}/api/:path*`,
        },
      ],
    };
  },
};

module.exports = withBundleAnalyzer(nextConfig);
