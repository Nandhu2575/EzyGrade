"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { getFirebaseAuth } from "@/lib/firebase";

type AuthState = { user: User | null; loading: boolean; logout: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, loading: true, logout: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const auth = getFirebaseAuth();
		if (!auth) {
			setLoading(false);
			return;
		}
		return onAuthStateChanged(auth, (u) => {
			setUser(u);
			setLoading(false);
		});
	}, []);

	const logout = async () => {
		const auth = getFirebaseAuth();
		if (auth) await signOut(auth);
	};

	return <AuthContext.Provider value={{ user, loading, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Wraps pages that need a signed-in teacher; sends everyone else to the sign-in page.
export function RequireAuth({ children }: { children: React.ReactNode }) {
	const { user, loading } = useAuth();
	const router = useRouter();
	useEffect(() => {
		if (!loading && !user) router.replace(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
	}, [loading, user, router]);
	if (loading || !user) {
		return (
			<div className="flex min-h-screen items-center justify-center">
				<span className="loading loading-spinner loading-lg" />
			</div>
		);
	}
	return <>{children}</>;
}
