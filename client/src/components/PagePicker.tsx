"use client";
import { useState } from "react";
import { AiFillCheckCircle } from "react-icons/ai";
import { FiUpload } from "react-icons/fi";
import { ACCEPT, filesToPages } from "@/lib/files";

// Picks one document (a PDF or one or more page images) and returns its pages as JPEG data URLs.
export default function PagePicker({ label, pages, onChange }: { label: string; pages: string[]; onChange: (p: string[]) => void }) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		e.target.value = "";
		if (!files.length) return;
		setBusy(true);
		setError("");
		try {
			onChange(await filesToPages(files));
		} catch (err: any) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="w-full flex flex-col">
			<p className="mb-2 mt-6 font-semibold">{label}</p>
			<div className="flex items-center gap-3 flex-wrap">
				<label className={"btn btn-outline btn-sm " + (busy ? "btn-disabled" : "")}>
					{busy ? <span className="loading loading-spinner loading-xs" /> : <FiUpload />}
					{pages.length ? "Replace" : "Choose PDF or images"}
					<input type="file" className="hidden" accept={ACCEPT} multiple onChange={pick} />
				</label>
				{pages.length > 0 && (
					<span className="flex items-center text-sm text-gray-600">
						<AiFillCheckCircle className="text-lg mr-1 text-green-500" /> {pages.length} page{pages.length === 1 ? "" : "s"} ready
					</span>
				)}
			</div>
			{pages.length > 0 && (
				<div className="flex gap-2 mt-3 overflow-x-auto">
					{pages.map((p, i) => (
						// eslint-disable-next-line @next/next/no-img-element
						<img key={i} src={p} alt={`${label} page ${i + 1}`} className="h-20 rounded border" />
					))}
				</div>
			)}
			{error && <p className="text-red-600 text-sm mt-2">{error}</p>}
		</div>
	);
}
