import { getFirebaseAuth } from "./firebase";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");

// Calls the EzyGrade API with the signed-in teacher's Firebase ID token.
export async function api<T = any>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
	const headers: Record<string, string> = {};
	const user = getFirebaseAuth()?.currentUser;
	if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
	if (options.body !== undefined) headers["Content-Type"] = "application/json";

	let res: Response;
	try {
		res = await fetch(`${API_URL}${path}`, {
			method: options.method || "GET",
			headers,
			body: options.body === undefined ? undefined : JSON.stringify(options.body),
		});
	} catch {
		throw new Error("Could not reach the server. Check your connection and try again.");
	}
	if (res.status === 204) return null as T;
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
	return data as T;
}

export type Answer = {
	question_no: string;
	question: string;
	answer: string;
	score: [number, number];
	remarks: string;
	confidence: number;
	edited?: boolean;
};

export type Valuation = {
	id: string;
	valuatorId: string;
	data: { student_name: string; class: string; roll_no: string; answers: Answer[] };
	answerSheet?: string[];
	total: { score: number; max: number };
	createdAt: string;
};

export type Valuator = {
	id: string;
	title: string;
	questionPaper?: string[];
	answerKey?: string[];
	valuations?: number;
	createdAt: string;
};

export function confidenceLevel(c: number): "high" | "medium" | "low" {
	if (c >= 0.8) return "high";
	if (c >= 0.5) return "medium";
	return "low";
}
