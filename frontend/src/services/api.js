const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");

function saveTokens(tokens) {
  sessionStorage.setItem("adminpro_access", tokens.access_token);
}

export function clearTokens() {
  sessionStorage.removeItem("adminpro_access");
}

async function fetchApi(path, options = {}) {
  try {
    return await fetch(`${API_URL}${path}`, { ...options, credentials: "include" });
  } catch (issue) {
    if (issue instanceof TypeError) {
      throw new Error(`Can't reach the AdminPro API at ${API_URL}. Start the backend and check its URL, then try again.`);
    }
    throw issue;
  }
}

async function send(path, options = {}, canRefresh = true) {
  const headers = new Headers(options.headers || {});
  const accessToken = sessionStorage.getItem("adminpro_access");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const response = await fetchApi(path, { ...options, headers });
  if (response.status === 401 && canRefresh && !path.includes("/auth/")) {
    if (sessionStorage.getItem("adminpro_access")) {
      const refreshed = await fetchApi("/auth/refresh", {
        method: "POST",
      });
      if (refreshed.ok) {
        saveTokens(await refreshed.json());
        return send(path, options, false);
      }
      clearTokens();
      window.dispatchEvent(new Event("adminpro:unauthorized"));
    }
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    let detail = "Something went wrong. Please try again.";
    if (typeof body.detail === "string") {
      detail = body.detail;
    } else if (Array.isArray(body.detail) && body.detail.length) {
      detail = body.detail.map((item) => item?.msg || JSON.stringify(item)).join("; ");
    }
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }
  return body;
}

export const api = {
  request: send,
  async login(credentials) {
    const tokens = await send("/auth/login", { method: "POST", body: JSON.stringify(credentials) }, false);
    saveTokens(tokens);
    return tokens.user;
  },
  async register(values) {
    const tokens = await send("/auth/register", { method: "POST", body: JSON.stringify(values) }, false);
    saveTokens(tokens);
    return tokens.user;
  },
  async logout() {
    try {
      await send("/auth/logout", { method: "POST" }, false);
    } finally {
      clearTokens();
    }
  },
};
