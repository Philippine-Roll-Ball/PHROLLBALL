import axios, { AxiosHeaders } from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL;

type TrackedRequestConfig = {
    __explicitAuthorization?: boolean;
};

function getAuthorizationHeader(headers: unknown): string | null {
    if (!headers) return null;

    if (headers instanceof AxiosHeaders) {
        const value = headers.get("Authorization");
        return value == null ? null : String(value);
    }

    if (typeof headers === "object") {
        for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
            if (key.toLowerCase() === "authorization" && typeof value === "string" && value.trim()) {
                return value;
            }
        }
    }

    return null;
}

export const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-type": "application/json",
    },
});

apiClient.interceptors.request.use(
    (config) => {
        const headers = AxiosHeaders.from(config.headers);
        const explicitAuthorization = getAuthorizationHeader(headers);

        if (explicitAuthorization) {
            // Caller supplied a token (for example a Firebase ID token for an
            // applicant request). Keep it instead of overwriting it with the
            // stored admin JWT.
            (config as typeof config & TrackedRequestConfig).__explicitAuthorization = true;
        } else {
            const token = localStorage.getItem("jwtToken");
            if (token) {
                headers.set("Authorization", `Bearer ${token}`);
            }
        }

        // Allow the browser/axios to generate the multipart boundary itself.
        if (typeof FormData !== "undefined" && config.data instanceof FormData) {
            headers.delete("Content-Type");
        }

        config.headers = headers;
        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const requestUrl = String(error.config?.url ?? "").toLowerCase();
        const isAuthRequest =
            requestUrl.includes("api/auth/login") ||
            requestUrl.includes("api/user/register") ||
            requestUrl.includes("api/public/");
        const usedExplicitAuth = Boolean(
            (error.config as TrackedRequestConfig | undefined)?.__explicitAuthorization
        );

        if (
            status === 401 &&
            !isAuthRequest &&
            !usedExplicitAuth &&
            localStorage.getItem("jwtToken")
        ) {
            console.error("Session Expired. Please Login Again.");

            localStorage.removeItem("jwtToken");
            localStorage.removeItem("userRole");
            localStorage.removeItem("role");
            if (!window.location.pathname.startsWith("/login")) {
                window.location.href = "/login";
            }
        }
        return Promise.reject(error);
    }
);
