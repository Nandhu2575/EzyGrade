"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { AiOutlineFileDone, AiFillCheckCircle, AiFillCloseCircle } from "react-icons/ai";
import { FiCheckCircle, FiUpload, FiTrash2 } from "react-icons/fi";
import { CiTrophy } from "react-icons/ci";
import Navbar from "../../components/Navbar";
import { RequireAuth } from "@/components/AuthProvider";
import { api, type Valuation, type Valuator } from "@/lib/api";
import { ACCEPT, filesToPages } from "@/lib/files";

type Sheet = { name: string; file: File; status: "waiting" | "grading" | "done" | "failed"; message?: string };

function ValuatePage({ valuatorId }: { valuatorId: string }) {
	const router = useRouter();
	const [valuator, setValuator] = useState<Valuator | null>(null);
	const [graded, setGraded] = useState<Valuation[]>([]);
	const [sheets, setSheets] = useState<Sheet[]>([]);
	const [running, setRunning] = useState(false);

	const load = useCallback(async () => {
		try {
			const [v, list] = await Promise.all([
				api<Valuator>(`/valuators/${valuatorId}`),
				api<Valuation[]>(`/valuators/${valuatorId}/valuations`),
			]);
			setValuator(v);
			setGraded(list);
		} catch (err: any) {
			toast.error(err.message);
		}
	}, [valuatorId]);

	useEffect(() => {
		load();
	}, [load]);

	const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		e.target.value = "";
		setSheets(files.map((file) => ({ name: file.name, file, status: "waiting" })));
	};

	const update = (i: number, patch: Partial<Sheet>) =>
		setSheets((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));

	// Grades sheets one at a time, so a failure on one does not stop the rest.
	const start = async () => {
		setRunning(true);
		let ok = 0;
		for (let i = 0; i < sheets.length; i += 1) {
			if (sheets[i].status === "done") continue;
			update(i, { status: "grading", message: "" });
			try {
				const answerSheet = await filesToPages([sheets[i].file]);
				const v = await api<Valuation>(`/valuators/${valuatorId}/valuate`, { method: "POST", body: { answerSheet } });
				update(i, { status: "done", message: `${v.data.student_name || "Unnamed"}: ${v.total.score} / ${v.total.max}` });
				ok += 1;
			} catch (err: any) {
				update(i, { status: "failed", message: err.message });
			}
		}
		setRunning(false);
		load();
		if (ok) toast.success(`Graded ${ok} answer sheet${ok === 1 ? "" : "s"}.`);
	};

	const remove = async () => {
		if (!window.confirm(`Delete "${valuator?.title}" and all its graded answer sheets? This cannot be undone.`)) return;
		try {
			await api(`/valuators/${valuatorId}`, { method: "DELETE" });
			router.push("/home");
		} catch (err: any) {
			toast.error(err.message);
		}
	};

	const done = sheets.filter((s) => s.status === "done").length;

	return (
		<div>
			<Navbar />
			<div className="flex flex-col p-5 md:px-10">
				<div className="flex flex-wrap gap-4 items-center mb-8 justify-between">
					<div>
						<Link href="/home" className="text-sm text-gray-500">← My exams</Link>
						<h1 className="font-bold text-3xl md:text-4xl flex items-center mt-1">
							<AiOutlineFileDone className="mr-2" /> {valuator?.title || "…"}
						</h1>
					</div>
					<div className="flex flex-wrap gap-2">
						<button className="btn btn-primary btn-md" disabled={!graded.length} onClick={() => router.push(`/review/${valuatorId}`)}>
							<FiCheckCircle /> Review Answer Sheets
						</button>
						<button className="btn btn-primary btn-md" disabled={!graded.length} onClick={() => router.push(`/marksheet/${valuatorId}`)}>
							<CiTrophy /> View Marksheet
						</button>
						<button className="btn btn-ghost btn-md text-red-600" onClick={remove} aria-label="Delete exam">
							<FiTrash2 />
						</button>
					</div>
				</div>

				<div className="grid lg:grid-cols-2 gap-8">
					<section className="border rounded-2xl p-6">
						<h3 className="text-xl font-bold mb-2 flex items-center"><FiUpload className="mr-2" /> Upload answer sheets</h3>
						<p className="text-gray-500 text-sm mb-5">
							One file per student: a PDF of their answer sheet, or a single photo. You can select many files at once.
						</p>
						<label className={"btn btn-outline " + (running ? "btn-disabled" : "")}>
							<FiUpload /> Choose answer sheets
							<input type="file" className="hidden" multiple accept={ACCEPT} onChange={pick} />
						</label>

						{sheets.length > 0 && (
							<div className="mt-6 flex flex-col gap-2">
								{sheets.map((s, i) => (
									<div key={i} className="flex items-start gap-2">
										{s.status === "done" && <AiFillCheckCircle className="text-xl text-green-500 shrink-0" />}
										{s.status === "failed" && <AiFillCloseCircle className="text-xl text-red-500 shrink-0" />}
										{s.status === "grading" && <span className="loading loading-spinner loading-sm shrink-0" />}
										{s.status === "waiting" && <span className="w-5 h-5 rounded-full border-2 shrink-0" />}
										<div className="text-sm">
											<p className="font-medium break-all">{s.name}</p>
											{s.message && <p className={s.status === "failed" ? "text-red-600" : "text-gray-600"}>{s.message}</p>}
										</div>
									</div>
								))}
								{running && <progress className="progress progress-primary mt-3" value={done} max={sheets.length} />}
								<button className="btn btn-primary mt-4 w-fit" disabled={running || done === sheets.length} onClick={start}>
									{running ? <><span className="loading loading-spinner loading-sm" /> Grading {done + 1} of {sheets.length}…</> : sheets.some((s) => s.status === "failed") ? "Retry failed sheets" : "Start grading"}
								</button>
							</div>
						)}
					</section>

					<section className="border rounded-2xl p-6">
						<h3 className="text-xl font-bold mb-4">Graded so far ({graded.length})</h3>
						{graded.length === 0 ? (
							<p className="text-gray-500">No answer sheets graded yet.</p>
						) : (
							<table className="table table-sm">
								<thead><tr><th>#</th><th>Student</th><th>Roll no.</th><th className="text-right">Marks</th></tr></thead>
								<tbody>
									{graded.map((v, i) => (
										<tr key={v.id} className="hover cursor-pointer" onClick={() => router.push(`/review/${valuatorId}?sheet=${v.id}`)}>
											<td>{i + 1}</td>
											<td>{v.data.student_name || "Unnamed"}</td>
											<td>{v.data.roll_no}</td>
											<td className="text-right font-semibold">{v.total.score} / {v.total.max}</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</section>
				</div>
			</div>
		</div>
	);
}

export default function Page({ params }: { params: { valuatorId: string } }) {
	return (
		<RequireAuth>
			<ValuatePage valuatorId={params.valuatorId} />
		</RequireAuth>
	);
}
