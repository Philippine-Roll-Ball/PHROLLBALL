import { apiClient } from "@/services/apiClient";
import { User } from "@/types/user";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth, googleProvider } from "@/config/firebase";
import { getRoleFromToken } from "@/lib/jwt";

export const registerPlayer = async (user: User) => {
    const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password ?? "");
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...dbPayload } = user;
    user.Uid = userCredential.user.uid;

    dbPayload.Uid = userCredential.user.uid;
    const { data } = await apiClient.post("api/user/register", { ...dbPayload });

    return data;
};

export const authService = {
    login: async (email: string, password: string) => {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const idToken = await userCredential.user.getIdToken();

        const { data } = await apiClient.post("api/auth/login", { firebaseUserToken: idToken });
        const customToken = data?.token as string | undefined;
        if (!customToken) {
            throw new Error("Login failed: the server did not return a session token.");
        }

        const userRole = getRoleFromToken(customToken);
        if (!userRole) {
            throw new Error("Login failed: your account role could not be determined.");
        }

        localStorage.setItem("jwtToken", customToken);
        localStorage.setItem("userRole", userRole);

        return { customToken, userRole };
    },

    googleLogin: async () => {
        const userCredential = await signInWithPopup(auth, googleProvider);
        const idToken = await userCredential.user.getIdToken();

        const { data } = await apiClient.post("api/auth/login", { firebaseUserToken: idToken });
        const token = data?.token as string | undefined;
        if (!token) {
            throw new Error("Google login failed: the server did not return a session token.");
        }

        const role = getRoleFromToken(token);
        if (!role) {
            throw new Error("Google login failed: your account role could not be determined.");
        }

        localStorage.setItem("jwtToken", token);
        localStorage.setItem("userRole", role);
        return { token, role };
    },

    resetPassword: async (email: string) => {
        await sendPasswordResetEmail(auth, email);
    },
};
