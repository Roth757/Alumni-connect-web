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
  },
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    if (typeof config.url === 'string') {
      config.url = ensureTrailingSlashUrl(config.url);
    }
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
