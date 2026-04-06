import axios from 'axios';

const DEFAULT_API_BASE_PATH = '/api/v1';
const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_BASE_PATH;
const trimmedApiUrl = configuredApiUrl.replace(/\/$/, '');
const apiPathFromConfig = trimmedApiUrl.replace(/^https?:\/\/[^/]+/, '') || DEFAULT_API_BASE_PATH;
const normalizedApiPath = apiPathFromConfig.startsWith('/')
  ? apiPathFromConfig
  : `/${apiPathFromConfig}`;
const API_BASE_URL = normalizedApiPath.endsWith('/api/v1')
  ? normalizedApiPath
  : `${normalizedApiPath}/api/v1`;

const ensureTrailingSlashUrl = (url?: string) => {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const [path, query] = url.split('?');
  if (!path || path.endsWith('/')) {
    return url;
  }
  const nextPath = `${path}/`;
  return query ? `${nextPath}?${query}` : nextPath;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
  },
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    if (typeof config.url === 'string') {
      config.url = ensureTrailingSlashUrl(config.url);
    }
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (config.headers && typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      } else if (config.headers) {
        delete (config.headers as Record<string, unknown>)['Content-Type'];
        delete (config.headers as Record<string, unknown>)['content-type'];
      }
    }
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else if (config.headers) {
      delete config.headers.Authorization;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken =
        typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;

      if (!refreshToken) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          delete api.defaults.headers.common.Authorization;
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(
          `${API_BASE_URL}/auth/token/refresh/`,
          { refresh: refreshToken },
          { withCredentials: true }
        );

        const newAccessToken = response.data.access;
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', newAccessToken);
        }

        api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          delete api.defaults.headers.common.Authorization;
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
