// src/utils/axios.ts
import axios from "axios";
import Cookies from "js-cookie";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000",
  withCredentials: true, // 쿠키 자동 포함
});

// 요청마다 쿠키의 토큰을 Authorization 헤더로 붙임
api.interceptors.request.use((config) => {
  const token = Cookies.get("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.request.use((config) => {
  // ...
  try { console.log('[api] ->', config.method?.toUpperCase(), new URL(config.url!, config.baseURL).toString(), config.params ?? ''); } catch {}
  return config;
});