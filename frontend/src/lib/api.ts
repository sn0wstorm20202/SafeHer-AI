// Central API base URL.
//
// In local dev this defaults to the FastAPI server on localhost:8000. In
// production (Vercel) set NEXT_PUBLIC_API_BASE_URL to the deployed Hugging Face
// Space URL, e.g. https://sn0wstorm-safeher-ai.hf.space
//
// NOTE: NEXT_PUBLIC_* vars are inlined at BUILD time. After changing it on
// Vercel you must redeploy for the new value to take effect.
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}
