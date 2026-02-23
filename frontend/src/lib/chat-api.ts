import axios from 'axios';

const DEFAULT_CHAT_API_BASE_PATH = '/api';
const configuredChatApiUrl =
  process.env.NEXT_PUBLIC_CHAT_API_URL || DEFAULT_CHAT_API_BASE_PATH;
const trimmedChatApiUrl = configuredChatApiUrl.replace(/\/$/, '');
const chatApiPathFromConfig =
  trimmedChatApiUrl.replace(/^https?:\/\/[^/]+/, '') || DEFAULT_CHAT_API_BASE_PATH;
const normalizedChatApiPath = chatApiPathFromConfig.startsWith('/')
  ? chatApiPathFromConfig
  : `/${chatApiPathFromConfig}`;
const CHAT_API_BASE_URL = normalizedChatApiPath.endsWith('/api')
  ? normalizedChatApiPath
  : `${normalizedChatApiPath}/api`;

export const chatApi = axios.create({
  baseURL: CHAT_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
  },
});

chatApi.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else if (config.headers) {
      delete config.headers.Authorization;
    }
  }
  return config;
});

let isRefreshingChat = false;
let failedQueueChat: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueueChat = (error: unknown, token: string | null = null) => {
  failedQueueChat.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueueChat = [];
};

chatApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshingChat) {
        return new Promise((resolve, reject) => {
          failedQueueChat.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return chatApi(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshingChat = true;

      const refreshToken =
        typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;

      if (!refreshToken) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          delete chatApi.defaults.headers.common.Authorization;
          if (!window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(
          `${CHAT_API_BASE_URL}/auth/token/refresh/`,
          { refresh: refreshToken },
          { withCredentials: true }
        );

        const newAccessToken = response.data.access;
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', newAccessToken);
        }

        chatApi.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueueChat(null, newAccessToken);
        return chatApi(originalRequest);
      } catch (refreshError) {
        processQueueChat(refreshError, null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          delete chatApi.defaults.headers.common.Authorization;
          if (!window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshingChat = false;
      }
    }

    return Promise.reject(error);
  }
);
