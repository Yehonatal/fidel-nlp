import { cookies, headers } from "next/headers";

export class UnauthorizedLabError extends Error {
  status = 401;
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthorizedLabError";
  }
}

export async function callFidelApi(
  endpoint: string,
  options: {
    method?: "GET" | "POST";
    body?: unknown;
  } = {},
) {
  const method = options.method || "GET";
  const baseUrl = process.env.FIDEL_API_URL || "http://localhost:3001";
  const url = `${baseUrl.replace(/\/$/, "")}/api/v1/nlp/${endpoint.replace(/^\//, "")}`;

  let reqHeaders: Awaited<ReturnType<typeof headers>> | undefined;
  let cookieStore: Awaited<ReturnType<typeof cookies>> | undefined;
  try {
    reqHeaders = await headers();
    cookieStore = await cookies();
  } catch {
    // Fallback if not called in a Next.js server request context
  }

  const clientPasskey = reqHeaders?.get("x-passkey")?.trim() || "";
  const clientPassphrase = reqHeaders?.get("x-passphrase")?.trim() || "";
  const accessToken = cookieStore?.get("accessToken")?.value || "";
  const refreshToken = cookieStore?.get("refreshToken")?.value || "";

  const hasUserCredentials = Boolean(
    accessToken || refreshToken || (clientPasskey && clientPassphrase),
  );
  if (!hasUserCredentials) {
    throw new UnauthorizedLabError(
      "Authentication required. Sign in with your passkey and passphrase.",
    );
  }

  const headersObj: Record<string, string> = {};
  if (accessToken) {
    headersObj.Authorization = `Bearer ${accessToken}`;
  } else if (clientPasskey && clientPassphrase) {
    headersObj["x-passkey"] = clientPasskey;
    headersObj["x-passphrase"] = clientPassphrase;
  }

  if (method === "POST" && options.body !== undefined) {
    headersObj["Content-Type"] = "application/json";
  }

  let response = await fetch(url, {
    method,
    headers: headersObj,
    body:
      method === "POST" && options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  // Handle token expiration & transparent auto-refresh
  if (response.status === 401 && refreshToken) {
    try {
      const refreshRes = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const newAccessToken = refreshData.accessToken;
        const newRefreshToken = refreshData.refreshToken;

        if (cookieStore) {
          try {
            cookieStore.set("accessToken", newAccessToken, {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: 15 * 60,
            });
            cookieStore.set("refreshToken", newRefreshToken, {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: 7 * 24 * 60 * 60,
            });
          } catch {
            // Cookie mutation is only permitted in Route Handlers / Server Actions
          }
        }

        headersObj.Authorization = `Bearer ${newAccessToken}`;
        response = await fetch(url, {
          method,
          headers: headersObj,
          body:
            method === "POST" && options.body !== undefined
              ? JSON.stringify(options.body)
              : undefined,
        });
      } else if (cookieStore) {
        try {
          cookieStore.delete("accessToken");
          cookieStore.delete("refreshToken");
        } catch {
          // Cookie mutation is only permitted in Route Handlers / Server Actions
        }
      }
    } catch (refreshErr) {
      console.error("[API Client] Error during auto-token refresh:", refreshErr);
    }
  }

  if (!response.ok) {
    let errorMsg = `API request failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.message) {
        errorMsg = errJson.message;
      } else if (errJson?.error) {
        errorMsg = errJson.error;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    if (response.status === 401) {
      throw new UnauthorizedLabError(errorMsg);
    }
    throw new Error(errorMsg);
  }

  return response.json();
}
