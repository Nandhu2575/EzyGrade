// Turns uploaded images and PDFs into compressed JPEG page images (data URLs),
// small enough to send to the API and readable enough for the AI.

export const MAX_PAGES = 8;
const MAX_SIDE = 1600;
const QUALITY = 0.72;

function canvasToJpeg(canvas: HTMLCanvasElement): string {
	return canvas.toDataURL("image/jpeg", QUALITY);
}

function fit(width: number, height: number) {
	const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function imageToJpeg(file: File): Promise<string> {
	const url = URL.createObjectURL(file);
	try {
		const img = await new Promise<HTMLImageElement>((resolve, reject) => {
			const el = new Image();
			el.onload = () => resolve(el);
			el.onerror = () => reject(new Error(`${file.name} is not a readable image.`));
			el.src = url;
		});
		const { width, height } = fit(img.naturalWidth, img.naturalHeight);
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext("2d")!;
		ctx.fillStyle = "#fff";
		ctx.fillRect(0, 0, width, height);
		ctx.drawImage(img, 0, 0, width, height);
		return canvasToJpeg(canvas);
	} finally {
		URL.revokeObjectURL(url);
	}
}

async function pdfToJpegs(file: File): Promise<string[]> {
	const pdfjs = await import("pdfjs-dist");
	// The worker is copied into public/ by the prebuild script.
	pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
	const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
	if (pdf.numPages > MAX_PAGES) throw new Error(`${file.name} has ${pdf.numPages} pages; the limit is ${MAX_PAGES}.`);
	const pages: string[] = [];
	for (let n = 1; n <= pdf.numPages; n += 1) {
		const page = await pdf.getPage(n);
		const base = page.getViewport({ scale: 1 });
		const scale = MAX_SIDE / Math.max(base.width, base.height);
		const viewport = page.getViewport({ scale });
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(viewport.width);
		canvas.height = Math.round(viewport.height);
		const ctx = canvas.getContext("2d")!;
		ctx.fillStyle = "#fff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		await page.render({ canvasContext: ctx, viewport }).promise;
		pages.push(canvasToJpeg(canvas));
	}
	return pages;
}

// One document (question paper, answer key or one student's sheet) from one PDF or several images.
export async function filesToPages(files: File[]): Promise<string[]> {
	const pages: string[] = [];
	for (const file of files) {
		if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) pages.push(...(await pdfToJpegs(file)));
		else if (file.type.startsWith("image/")) pages.push(await imageToJpeg(file));
		else throw new Error(`${file.name}: upload JPG, PNG or PDF files.`);
	}
	if (pages.length > MAX_PAGES) throw new Error(`That is ${pages.length} pages; the limit is ${MAX_PAGES} per document.`);
	return pages;
}

export const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
