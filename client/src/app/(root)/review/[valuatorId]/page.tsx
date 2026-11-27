"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import { FiArrowLeft, FiCpu, FiRefreshCcw, FiStar, FiUser, FiTrash2 } from "react-icons/fi";
import { AiOutlineTrophy } from "react-icons/ai";
import { RequireAuth } from "@/components/AuthProvider";
import { api, confidenceLevel, type Answer, type Valuation, type Valuator } from "@/lib/api";

const LEVEL = {
	high: { label: "High", bar: "progress-success", text: "text-green-600", value: 100 },
	medium: { label: "Medium", bar: "progress-warning", text: "text-orange-500", value: 60 },
	low: { label: "Low", bar: "progress-error", text: "text-red-600", value: 25 },
};

function ScoreInput({ answer, onSave }: { answer: Answer; onSave: (score: number) => Promise<void> }) {
	const [value, setValue] = useState(String(answer.score[0]));
	const [saving, setSaving] = useState(false);
	useEffect(() => setValue(String(answer.score[0])), [answer.score]);

	const save = async () => {
		const n = Number(value);
		if (value === String(answer.score[0])) return;
		if (!Number.isFinite(n) || n < 0 || n > answer.score[1]) {
			toast.error(`Marks must be between 0 and ${answer.score[1]}.`);
			setValue(String(answer.score[0]));
			return;
		}
		setSaving(true);
		await onSave(n);
		setSaving(false);
	};

	return (
		<span className="inline-flex items-center">
			<input
				className="mx-3 input input-bordered input-sm w-[80px]"
				type="number"
				step="0.5"
				min={0}
				max={answer.score[1]}
				value={value}
				onChange={(e) => setValue(e.target.value)}
				onBlur={save}
				onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
			/>
			/ {answer.score[1]}
			{saving && <span className="loading loading-spinner loading-xs ml-2" />}
		</span>
	);
}

function Review({ valuatorId }: { valuatorId: string }) {
	const router = useRouter();
	const initialSheet = useSearchParams().get("sheet");
	const [valuator, setValuator] = useState<Valuator | null>(null);
	const [list, setList] = useState<Valuation[]>([]);
	const [selectedId, setSelectedId] = useState<string | null>(initialSheet);
	const [current, setCurrent] = useState<Valuation | null>(null);
	const [view, setView] = useState(0);
	const [remarks, setRemarks] = useState("");
	const [revaluating, setRevaluating] = useState(false);
	const modal = useRef<HTMLDialogElement>(null);

	const loadList = useCallback(async () => {
		try {
			const [v, l] = await Promise.all([
				api<Valuator>(`/valuators/${valuatorId}`),
				api<Valuation[]>(`/valuators/${valuatorId}/valuations`),
			]);
			setValuator(v);
			setList(l);
			setSelectedId((id) => (id && l.some((x) => x.id === id) ? id : l[0]?.id || null));
		} catch (err: any) {
			toast.error(err.message);
		}
	}, [valuatorId]);

	useEffect(() => {
		loadList();
	}, [loadList]);

	useEffect(() => {
		if (!selectedId) return setCurrent(null);
		api<Valuation>(`/valuations/${selectedId}`).then(setCurrent).catch((err) => toast.error(err.message));
	}, [selectedId]);

	// Keep the student list's totals in step with edits.
	const applyUpdate = (v: Valuation) => {
		setCurrent((c) => (c ? { ...v, answerSheet: c.answerSheet } : v));
		setList((l) => l.map((x) => (x.id === v.id ? { ...x, data: v.data, total: v.total } : x)));
	};

	const saveScore = async (index: number, score: number) => {
		try {
			applyUpdate(await api<Valuation>(`/valuations/${current!.id}/answers/${index}`, { method: "PATCH", body: { score } }));
			toast.success("Marks updated");
		} catch (err: any) {
			toast.error(err.message);
		}
	};

	const revaluate = async () => {
		if (!current || revaluating) return;
		setRevaluating(true);
		try {
			applyUpdate(await api<Valuation>(`/valuations/${current.id}/revaluate`, { method: "POST", body: { remarks } }));
			setRemarks("");
			modal.current?.close();
			toast.success("Re-evaluation done");
		} catch (err: any) {
			toast.error(err.message);
		} finally {
			setRevaluating(false);
		}
	};

	const remove = async () => {
		if (!current || !window.confirm("Delete this graded answer sheet?")) return;
		try {
			await api(`/valuations/${current.id}`, { method: "DELETE" });
			setSelectedId(null);
			loadList();
		} catch (err: any) {
			toast.error(err.message);
		}
	};

	const images = [current?.answerSheet || [], valuator?.questionPaper || [], valuator?.answerKey || []][view];

	return (
		<div className="w-full min-h-screen flex flex-col">
			<div className="flex flex-wrap gap-3 justify-between z-50 p-4 fixed navbar backdrop-filter backdrop-blur-lg bg-opacity-80 bg-base-100 border-b">
				<div className="flex flex-wrap items-center gap-3">
					<button className="btn btn-square" onClick={() => router.push(`/valuate/${valuatorId}`)} aria-label="Back"><FiArrowLeft className="text-2xl" /></button>
					<p className="font-semibold text-xl mr-4">{valuator?.title}</p>
					<span className="flex items-center font-semibold"><FiUser className="mr-2" /> Student:</span>
					<select className="select select-bordered max-w-xs" value={selectedId || ""} onChange={(e) => setSelectedId(e.target.value)}>
						{list.map((v, i) => (
							<option key={v.id} value={v.id}>{i + 1}. {v.data.student_name || "Unnamed"} ({v.total.score}/{v.total.max})</option>
						))}
					</select>
					<button className="btn btn-primary" disabled={!current} onClick={() => modal.current?.showModal()}><FiRefreshCcw /> Re-evaluate</button>
					<button className="btn btn-ghost text-red-600" disabled={!current} onClick={remove} aria-label="Delete sheet"><FiTrash2 /></button>
				</div>
				<div className="join">
					{["Answer Sheet", "Question Paper", "Answer Key"].map((label, i) => (
						<button key={label} onClick={() => setView(i)} className={"btn join-item btn-sm " + (view === i ? "btn-primary" : "")}>{label}</button>
					))}
				</div>
			</div>

			<div className="flex flex-col lg:flex-row w-full pt-[150px] lg:pt-[100px]">
				<div className="p-6 lg:p-10 lg:w-1/2">
					{!current && <span className="loading loading-spinner loading-lg" />}
					{current && (
						<>
							<p className="font-semibold text-xl mb-1 flex items-center"><AiOutlineTrophy className="mr-2" /> Total: {current.total.score} / {current.total.max}</p>
							<p className="text-gray-500 mb-5">
								{[current.data.roll_no && `Roll no. ${current.data.roll_no}`, current.data.class && `Class ${current.data.class}`].filter(Boolean).join(" · ")}
							</p>
							{current.data.answers.map((item, index) => {
								const level = LEVEL[confidenceLevel(item.confidence)];
								return (
									<div className="collapse collapse-arrow shadow border-2 my-3" key={`${current.id}-${index}`}>
										<input type="checkbox" />
										<div className="collapse-title flex flex-wrap items-center justify-between gap-3 pr-12">
											<p className="font-semibold max-w-md">{item.question_no}. {item.question}</p>
											<div className="flex items-center gap-6">
												<p className="flex items-center font-semibold"><AiOutlineTrophy className="mr-1" />{item.score[0]} / {item.score[1]}{item.edited && <span className="badge badge-ghost badge-sm ml-2">edited</span>}</p>
												<div className="w-[90px]">
													<span className="flex items-center text-xs text-gray-500"><FiCpu className="mr-1" /> Confidence</span>
													<progress className={"progress w-20 " + level.bar} value={level.value} max={100} />
													<span className={"text-xs font-semibold " + level.text}>{level.label}</span>
												</div>
											</div>
										</div>
										<div className="collapse-content">
											<p className="bg-base-200 rounded-lg p-3 whitespace-pre-wrap">Answer: {item.answer}</p>
											<p className="flex items-center mt-4 font-semibold"><AiOutlineTrophy className="mr-2" /> Marks:<ScoreInput answer={item} onSave={(s) => saveScore(index, s)} /></p>
											<p className="bg-base-200 rounded-lg p-2 flex items-start mt-4"><FiStar className="mr-2 mt-1 shrink-0" /> {item.remarks}</p>
										</div>
									</div>
								);
							})}
						</>
					)}
				</div>
				<div className="lg:w-1/2 p-6 lg:pr-10 flex flex-col gap-4">
					{images.length === 0 && <p className="text-gray-500">No pages to show.</p>}
					{images.map((src, i) => (
						// eslint-disable-next-line @next/next/no-img-element
						<img key={i} src={src} alt={`Page ${i + 1}`} className="w-full border rounded-lg shadow-sm" />
					))}
				</div>
			</div>

			<dialog ref={modal} className="modal">
				<div className="modal-box max-w-2xl">
					<h3 className="flex items-center font-bold text-2xl mb-3"><FiRefreshCcw className="mr-2" /> Re-evaluate {current?.data.student_name || "this"} answer sheet</h3>
					<p className="mb-4 text-gray-600">Tell the AI what to do differently, for example &quot;Accept answers that explain the idea without the exact definition&quot;.</p>
					<textarea className="textarea textarea-bordered w-full" rows={4} placeholder="Instructions" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
					<button className="mt-6 btn w-full btn-primary" disabled={revaluating} onClick={revaluate}>
						{revaluating ? <span className="loading loading-spinner loading-sm" /> : "Re-evaluate"}
					</button>
				</div>
				<form method="dialog" className="modal-backdrop"><button>close</button></form>
			</dialog>
		</div>
	);
}

export default function Page({ params }: { params: { valuatorId: string } }) {
	return (
		<RequireAuth>
			<Suspense>
				<Review valuatorId={params.valuatorId} />
			</Suspense>
		</RequireAuth>
	);
}
