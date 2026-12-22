import { registerPlayer } from "@/services/userService";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { User } from "@/types/user";
import { useState } from "react";
import { authService } from "@/services/userService";

const AUTH_ERROR_MESSAGES: Array<{ matches: string[]; message: string }> = [
  {
    matches: [
      "invalid-credential",
      "wrong-password",
      "user-not-found",
      "invalid-email",
      "INVALID_LOGIN_CREDENTIALS",
    ],
    message: "Invalid email or password. Please check your credentials and try again.",
  },
  {
    matches: ["too-many-requests"],
    message: "Too many failed login attempts. Please wait a moment and try again.",
  },
  {
    matches: ["network-request-failed"],
    message: "Network error. Please check your internet connection and try again.",
  },
  {
    matches: ["user-disabled"],
    message: "This account has been disabled. Please contact the PRBA administrator.",
  },
  {
    matches: ["popup-closed-by-user", "cancelled-popup-request"],
    message: "",
  },
];

function getFriendlyAuthError(error: unknown, fallback: string): string {
  const raw =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : String(error ?? "");
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";

  const combined = `${code} ${raw}`;
  const match = AUTH_ERROR_MESSAGES.find((entry) =>
    entry.matches.some((needle) => combined.includes(needle))
  );
  if (match) return match.message;

  const cleaned = raw
    .replace("Firebase: ", "")
    .replace(/\(auth\/[^)]+\)\.?/g, "")
    .trim();
  return cleaned || fallback;
}

export const usePlayer = () => {
    const queryClient = useQueryClient();

    const registerQuery = useMutation({
        mutationFn: (user: User) => registerPlayer(user),

        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ["players"] });
            console.log("player registered", data);
        },
        onError: (error) => {
            console.error("Error registering player:", error);
        },
    });
    return {
        registerPlayerAsync: registerQuery.mutateAsync,
        registerPlayer: registerQuery.mutate,
        isRegistering: registerQuery.isPending,
        error: registerQuery.error,
        isSuccess: registerQuery.isSuccess,
    };
};

export const useLogin = () => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loginUser = async (email: string, password: string) => {
        setLoading(true);
        setError(null);

        try {
            const authenticatedUser = await authService.login(email, password);
            return authenticatedUser;
        } catch (err) {
            console.error("Login failed", err);
            setError(getFriendlyAuthError(err, "Login failed. Please try again."));
            return null;
        } finally {
            setLoading(false);
        }
    };

    const loginGoogle = async () => {
        setLoading(true);
        setError(null);

        try {
            const data = await authService.googleLogin();
            return data;
        } catch (err) {
            console.error("Google login failed", err);
            const message = getFriendlyAuthError(err, "Google login failed. Please try again.");
            if (message) setError(message);
            return null;
        } finally {
            setLoading(false);
        }
    };

    return { loginGoogle, loginUser, loading, error, setError };
};
