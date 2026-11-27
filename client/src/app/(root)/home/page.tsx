"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CiCirclePlus } from "react-icons/ci";
import { FiPlusCircle } from "react-icons/fi";
import { AiOutlineFileDone } from "react-icons/ai";
import { toast } from "react-toastify";
import Navbar from "../components/Navbar";
import Section from "../components/Animate";
import PagePicker from "@/components/PagePicker";
import { RequireAuth } from "@/components/AuthProvider";
import { api, type Valuator } from "@/lib/api";
import { bgColors } from "@/utils/utils";

const colorsFor = (title: string) => bgColors[title.trim().toLowerCase()[0]] || ["#2563eb", "#93c5fd"];

function Dashboard() {
	const [valuators, setValuators] = useState<Valuator[] | null>(null);
	const [title, setTitle] = useState("");
	const [questionPaper, setQuestionPaper] = useState<string[]>([]);
	const [answerKey, setAnswerKey] = useState<string[]>([]);
	const [creating, setCreating] = useState(false);
	const modal = useRef<HTMLDialogElement>(null);
	const router = useRouter();

	const load = useCallback(() => {
		api<Valuator[]>("/valuators")
			.then(setValuators)
			.catch((err) => toast.error(err.message));
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	const ready = title.trim().length >= 2 && questionPaper.length > 0 && answerKey.length > 0;

	const create = async () => {
		if (!ready || creating) return;
		setCreating(true);
		try {
			const v = await api<Valuator>("/valuators", { method: "POST", body: { title, questionPaper, answerKey } });
			toast.success("Exam created. Now upload the answer sheets.");
			modal.current?.close();
			router.push(`/valuate/${v.id}`);
		} catch (err: any) {
			toast.error(err.message);
		} finally {
			setCreating(false);
		}
	};

	const openModal = () => {
		setTitle("");
		setQuestionPaper([]);
		setAnswerKey([]);
		modal.current?.showModal();
	};

	return (
		<div>
			<Navbar />
			<main className="flex flex-col items-center w-full h-full">
				<div className="w-full h-full p-5 px-6 md:px-10">
					<p className="text-2xl my-4 mb-7 font-semibold">My Exams ({valuators?.length ?? 0})</p>
					<div className="flex flex-wrap w-full">
						<div onClick={openModal} className="hover:shadow-2xl duration-100 cursor-pointer border-2 border-dashed flex flex-col min-h-[300px] w-full sm:w-[320px] mb-10 sm:mr-10 rounded-3xl overflow-hidden">
							<div className="flex flex-col items-center justify-center w-full h-full min-h-[300px]">
								<CiCirclePlus className="h-32 w-32 mb-2" />
								<p className="font-semibold text-xl">New Exam</p>
							</div>
						</div>
						{!valuators && <span className="loading loading-spinner loading-lg m-10" />}
						{valuators?.map((item, index) => {
							const [from, to] = colorsFor(item.title);
							return (
								<Section key={item.id} translate="translateY(10px)" duration={(index * 0.075 + 0.3).toString() + "s"}>
									<div onClick={() => router.push(`/valuate/${item.id}`)} className="hover:shadow-2xl duration-100 cursor-pointer border-2 flex flex-col h-full w-full rounded-3xl shadow-lg overflow-hidden">
										<div style={{ background: `linear-gradient(45deg, ${from}, ${to})` }} className="flex items-center justify-center w-full h-full opacity-60">
											<AiOutlineFileDone style={{ color: to }} className="h-32 w-32 mb-2" />
										</div>
										<div className="p-5 h-auto">
											<p className="font-semibold text-lg">{item.title}</p>
											<p className="text-gray-500">{item.valuations} answer sheet{item.valuations === 1 ? "" : "s"} graded</p>
										</div>
									</div>
								</Section>
							);
						})}
					</div>
				</div>
			</main>

			<dialog ref={modal} className="modal">
				<div className="modal-box max-w-2xl">
					<h3 className="flex items-center font-bold text-2xl mb-5">
						<FiPlusCircle className="mr-2" /> Create a new exam
					</h3>
					<p className="mb-2 font-semibold">Exam title</p>
					<input type="text" placeholder="e.g. Java Unit Test 1" className="input input-bordered w-full" value={title} onChange={(e) => setTitle(e.target.value)} />
					<PagePicker label="Question paper" pages={questionPaper} onChange={setQuestionPaper} />
					<PagePicker label="Answer key / grading criteria" pages={answerKey} onChange={setAnswerKey} />
					<button className={"mt-10 btn w-full btn-primary " + (!ready ? "btn-disabled" : "")} onClick={create}>
						{creating ? <span className="loading loading-spinner loading-sm" /> : "Create Exam"}
					</button>
				</div>
				<form method="dialog" className="modal-backdrop">
					<button>close</button>
				</form>
			</dialog>
		</div>
	);
}

export default function Home() {
	return (
		<RequireAuth>
			<Dashboard />
		</RequireAuth>
	);
}
