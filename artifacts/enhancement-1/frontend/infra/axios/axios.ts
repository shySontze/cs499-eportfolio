import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'

function resolveBaseURL(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim()
  if (configured) {
    return configured
  }

  return '/api'
}

export const apiClient = axios.create({
  baseURL: resolveBaseURL(),
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const headers = AxiosHeaders.from(config.headers)

  if (!headers.has('x-request-id')) {
    const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 15)
    headers.set('x-request-id', uuid)
  }

  config.headers = headers
  return config
})

export default apiClient

