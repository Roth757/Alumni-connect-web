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
  },
});

chatApi.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

chatApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

