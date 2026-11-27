"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
	signInWithPopup,
	signInWithEmailAndPassword,
	createUserWithEmailAndPassword,
	updateProfile,
} from "firebase/auth";
import { FcGoogle } from "react-icons/fc";
import { getFirebaseAuth, googleProvider, firebaseConfigured } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";

const friendly = (code = "") => {
	if (/invalid-credential|wrong-password|user-not-found/.test(code)) return "Email or password is incorrect.";
	if (code.includes("email-already-in-use")) return "An account with this email already exists. Sign in instead.";
	if (code.includes("weak-password")) return "Use a password with at least 6 characters.";
	if (code.includes("popup-closed")) return "The Google window was closed before signing in.";
	return "Sign-in failed. Please try again.";
};

function SignInForm() {
	const { user } = useAuth();
	const router = useRouter();
	const next = useSearchParams().get("next") || "/home";
	const [mode, setMode] = useState<"signin" | "signup">("signin");
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (user) router.replace(next.startsWith("/") ? next : "/home");
	}, [user, next, router]);

	const run = async (fn: () => Promise<unknown>) => {
		setBusy(true);
		setError("");
		try {
			await fn();
		} catch (err: any) {
			setError(friendly(err?.code));
		} finally {
			setBusy(false);
		}
	};

	const auth = getFirebaseAuth();
	if (!firebaseConfigured || !auth) {
		return <p className="text-center text-gray-600">Sign-in is not configured on this deployment yet.</p>;
	}

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		run(async () => {
			if (mode === "signup") {
				const cred = await createUserWithEmailAndPassword(auth, email, password);
				await updateProfile(cred.user, { displayName: name });
			} else {
				await signInWithEmailAndPassword(auth, email, password);
			}
		});
	};

	return (
		<div className="w-full max-w-md bg-white rounded-2xl shadow-xl border p-8">
			<Link href="/" className="font-black text-3xl">
				Ezy<span className="text-blue-600">Grade</span>
			</Link>
			<h1 className="text-xl font-semibold mt-6">{mode === "signup" ? "Create your teacher account" : "Sign in"}</h1>
			<p className="text-gray-500 text-sm mt-1 mb-6">Your exams and graded answer sheets are private to your account.</p>

			<button className="btn btn-outline w-full" disabled={busy} onClick={() => run(() => signInWithPopup(auth, googleProvider))}>
				<FcGoogle className="text-xl" /> Continue with Google
			</button>
			<div className="divider text-sm text-gray-400">or</div>

			<form onSubmit={submit} className="flex flex-col gap-3">
				{mode === "signup" && (
					<input className="input input-bordered" placeholder="Your name" required value={name} onChange={(e) => setName(e.target.value)} />
				)}
				<input className="input input-bordered" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
				<input className="input input-bordered" type="password" placeholder="Password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
				{error && <p className="text-red-600 text-sm">{error}</p>}
				<button className="btn bg-blue-600 hover:bg-blue-700 text-white border-0" disabled={busy}>
					{busy ? <span className="loading loading-spinner loading-sm" /> : mode === "signup" ? "Create account" : "Sign in"}
				</button>
			</form>
			<p className="text-sm text-center mt-5 text-gray-600">
				{mode === "signup" ? "Already have an account?" : "New to EzyGrade?"}{" "}
				<button className="link link-primary" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>
					{mode === "signup" ? "Sign in" : "Create an account"}
				</button>
			</p>
		</div>
	);
}

export default function SignInPage() {
	return (
		<main className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
			<Suspense>
				<SignInForm />
			</Suspense>
		</main>
	);
}
