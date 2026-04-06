const LOCAL_DEV_IMAGE_HOSTS = new Set(['localhost', '127.0.0.1']);
const LOCAL_DEV_IMAGE_PORTS = new Set(['', '3000']);

export const normalizeImageSrc = (src?: string | null) => {
  if (!src) {
    return '';
  }
  if (src.startsWith('/')) {
    return src;
  }

  try {
    const parsed = new URL(src);
    const isLocalDevOrigin =
      LOCAL_DEV_IMAGE_HOSTS.has(parsed.hostname) &&
      LOCAL_DEV_IMAGE_PORTS.has(parsed.port);
    if (isLocalDevOrigin && parsed.pathname.startsWith('/media/')) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch (_error) {
    return src;
  }

  return src;
};
