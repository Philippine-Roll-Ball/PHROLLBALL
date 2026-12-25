import axios from "axios";

type ApiErrorPayload = {
    message?: unknown;
    Message?: unknown;
    title?: unknown;
    detail?: unknown;
    error?: unknown;
    Error?: unknown;
    errors?: Record<string, unknown>;
};

function firstErrorFromDictionary(errors: Record<string, unknown>): string | null {
    for (const value of Object.values(errors)) {
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }
        if (Array.isArray(value)) {
            const first = value.find(
                (entry): entry is string => typeof entry === "string" && entry.trim().length > 0
            );
            if (first) return first.trim();
        }
    }
    return null;
}

/**
 * Extracts a user-facing message from API/Firebase/network errors without
 * exposing raw stack traces or unrelated error details.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError(error)) {
        const data: unknown = error.response?.data;

        if (typeof data === "string" && data.trim()) {
            return data.trim();
        }

        if (data && typeof data === "object") {
            const payload = data as ApiErrorPayload;
            const directMessage =
                payload.message ??
                payload.Message ??
                payload.detail ??
                payload.title ??
                payload.error ??
                payload.Error;
            if (typeof directMessage === "string" && directMessage.trim()) {
                return directMessage.trim();
            }

            if (payload.errors && typeof payload.errors === "object") {
                const firstError = firstErrorFromDictionary(payload.errors);
                if (firstError) return firstError;
            }
        }

        if (error.code === "ERR_NETWORK") {
            return "Unable to reach the server. Please check your connection and try again.";
        }

        if (error.message) {
            return error.message;
        }
    }

    if (error && typeof error === "object") {
        const candidate = error as { message?: unknown; code?: unknown };
        const raw = typeof candidate.message === "string" ? candidate.message : "";

        if (raw.includes("email-already-in-use") || candidate.code === "auth/email-already-in-use") {
            return "An account already exists with this email address. Please log in instead.";
        }
        if (raw.includes("weak-password") || candidate.code === "auth/weak-password") {
            return "Password is too weak. Use at least 6 characters.";
        }
        if (raw.includes("invalid-email") || candidate.code === "auth/invalid-email") {
            return "Please enter a valid email address.";
        }
        if (raw) {
            return raw.replace("Firebase: ", "").replace(/\(auth\/[^)]+\)\.?/g, "").trim() || fallback;
        }
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return fallback;
}

export function formatDateTime(value: string | null | undefined): string {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function formatDateOnly(value: string | null | undefined): string {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

/** Returns today's date in the user's local timezone as YYYY-MM-DD. */
export function getTodayDateInputValue(): string {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
}

export function formatFileSize(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
