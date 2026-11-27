"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { FiDownload } from "react-icons/fi";
import Navbar from "../../components/Navbar";
import { RequireAuth } from "@/components/AuthProvider";
import { api } from "@/lib/api";
import type { Row } from "@/components/marksheetPdf";

type Sheet = { title: string; rows: (Row & { id: string })[] };

function download(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

function Marksheet({ valuatorId }: { valuatorId: string }) {
	const [sheet, setSheet] = useState<Sheet | null>(null);
	const [exporting, setExporting] = useState(false);

	useEffect(() => {
		api<Sheet>(`/valuators/${valuatorId}/marksheet`).then(setSheet).catch((err) => toast.error(err.message));
	}, [valuatorId]);

	const fileBase = (sheet?.title || "marksheet").replace(/[^\w-]+/g, "_");

	const exportCsv = () => {
		if (!sheet) return;
		const lines = [["Rank", "Name", "Roll number", "Class", "Marks", "Max marks"].map(csvCell).join(",")];
		sheet.rows.forEach((r, i) => lines.push([i + 1, r.name, r.rollNo, r.className, r.marks, r.maxMarks].map(csvCell).join(",")));
		download(new Blob([lines.join("\n")], { type: "text/csv" }), `${fileBase}_marksheet.csv`);
	};

	const exportPdf = async () => {
		if (!sheet) return;
		setExporting(true);
		try {
			const { marksheetPdfBlob } = await import("@/components/marksheetPdf");
			download(await marksheetPdfBlob(sheet.title, sheet.rows), `${fileBase}_marksheet.pdf`);
		} catch {
			toast.error("Could not create the PDF.");
		} finally {
			setExporting(false);
		}
	};

	const marks = sheet?.rows.map((r) => r.marks) || [];
	const avg = marks.length ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 10) / 10 : 0;
	const max = sheet?.rows[0]?.maxMarks ?? 0;

	return (
		<>
			<Navbar />
			<main className="p-6 md:p-10 w-full max-w-5xl mx-auto">
				<Link href={`/valuate/${valuatorId}`} className="text-sm text-gray-500">← Back to exam</Link>
				<div className="flex flex-wrap items-center justify-between gap-4 mt-2 mb-6">
					<h3 className="font-bold text-2xl">{sheet?.title} - Marksheet</h3>
					<div className="flex gap-2">
						<button className="btn btn-outline" disabled={!sheet?.rows.length} onClick={exportCsv}><FiDownload /> CSV</button>
						<button className="btn btn-primary" disabled={!sheet?.rows.length || exporting} onClick={exportPdf}>
							{exporting ? <span className="loading loading-spinner loading-sm" /> : <FiDownload />} PDF
						</button>
					</div>
				</div>

				{!sheet && <span className="loading loading-spinner loading-lg" />}
				{sheet && sheet.rows.length > 0 && (
					<div className="stats stats-vertical sm:stats-horizontal shadow mb-8 w-full">
						<div className="stat"><div className="stat-title">Students</div><div className="stat-value">{marks.length}</div></div>
						<div className="stat"><div className="stat-title">Class average</div><div className="stat-value">{avg}</div><div className="stat-desc">out of {max}</div></div>
						<div className="stat"><div className="stat-title">Highest</div><div className="stat-value text-green-600">{Math.max(...marks)}</div></div>
						<div className="stat"><div className="stat-title">Lowest</div><div className="stat-value text-red-600">{Math.min(...marks)}</div></div>
					</div>
				)}
				{sheet && sheet.rows.length === 0 && <p className="text-gray-500">No answer sheets graded yet.</p>}
				{sheet && sheet.rows.length > 0 && (
					<div className="overflow-x-auto">
						<table className="table table-zebra">
							<thead>
								<tr><th>Rank</th><th>Name</th><th>Roll number</th><th>Class</th><th className="text-right">Marks</th></tr>
							</thead>
							<tbody>
								{sheet.rows.map((row, index) => (
									<tr key={row.id}>
										<th>{index + 1}</th>
										<td>{row.name}</td>
										<td>{row.rollNo}</td>
										<td>{row.className}</td>
										<td className="text-right font-semibold">{row.marks} / {row.maxMarks}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</main>
		</>
	);
}

export default function Page({ params }: { params: { valuatorId: string } }) {
	return (
		<RequireAuth>
			<Marksheet valuatorId={params.valuatorId} />
		</RequireAuth>
	);
}
