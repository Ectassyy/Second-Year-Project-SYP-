const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
    this.fields = Object.fromEntries((this.data.errors || []).map((e) => [e.field, e.message]));
  }
}

// `json` for JSON bodies, `form` (FormData) for uploads. The httpOnly cookie travels with every call.
// `base` is the API area: /api/auth (default) or /api/admin.
async function request(path, { method = "GET", json, form, base = "/api/auth" } = {}) {
  const init = { method, credentials: "include", headers: {} };
  if (json) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(json); }
  if (form) init.body = form;
  let res;
  try { res = await fetch(`${BASE}${base}${path}`, init); }
  catch { throw new ApiError("Cannot reach the server. Check your connection and try again.", 0); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || "Something went wrong.", res.status, data);
  return data;
}

export const api = {
  businessTypes: () => request("/business-types"),
  registerConsumer: (json) => request("/register/consumer", { method: "POST", json }),
  registerBusiness: (form) => request("/register/business", { method: "POST", form }),
  verifyOtp: (json) => request("/verify-otp", { method: "POST", json }),
  resendOtp: (json) => request("/resend-otp", { method: "POST", json }),
  login: (json) => request("/login", { method: "POST", json }),
  logout: () => request("/logout", { method: "POST" }),
  me: () => request("/me"),
  forgotPassword: (json) => request("/forgot-password", { method: "POST", json }),
  resetPassword: (json) => request("/reset-password", { method: "POST", json }),
};

// Admin area (ADMIN role only).
const admin = (path, opts = {}) => request(path, { ...opts, base: "/api/admin" });
export const adminApi = {
  stats: () => admin("/stats"),
  businesses: (status = "PENDING") => admin(`/businesses?status=${encodeURIComponent(status)}`),
  business: (id) => admin(`/businesses/${id}`),
  decide: (id, decision, reason) => admin(`/businesses/${id}/verification`, { method: "PATCH", json: { decision, reason } }),
  // Downloads a verification document with the login cookie (like every other API call)
  // and returns a temporary blob: URL that the browser can show in a new tab.
  documentBlobUrl: async (id) => {
    let res;
    try { res = await fetch(`${BASE}/api/admin/documents/${id}/file`, { credentials: "include" }); }
    catch { throw new ApiError("Cannot reach the server. Check your connection and try again.", 0); }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(data.message || "Could not open the document.", res.status, data);
    }
    return URL.createObjectURL(await res.blob());
  },
};
