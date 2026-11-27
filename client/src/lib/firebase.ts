import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const config = {
	apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
	authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
	projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
	appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId);

let authInstance: Auth | null = null;
export function getFirebaseAuth(): Auth | null {
	if (!firebaseConfigured || typeof window === "undefined") return null;
	if (!authInstance) authInstance = getAuth(getApps()[0] || initializeApp(config));
	return authInstance;
}

export const googleProvider = new GoogleAuthProvider();
