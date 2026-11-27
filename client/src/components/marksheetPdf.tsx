// Builds the marklist PDF with @react-pdf/renderer. Imported only in the browser, on click.
import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";

export type Row = { name: string; rollNo: string; className: string; marks: number; maxMarks: number };

const styles = StyleSheet.create({
	page: { padding: 36, fontSize: 11, fontFamily: "Helvetica" },
	title: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 4 },
	sub: { color: "#555", marginBottom: 16 },
	row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#ddd", paddingVertical: 6 },
	head: { fontFamily: "Helvetica-Bold", borderBottomColor: "#000" },
	c1: { width: "10%" },
	c2: { width: "45%" },
	c3: { width: "20%" },
	c4: { width: "25%", textAlign: "right" },
});

function MarksheetDoc({ title, rows }: { title: string; rows: Row[] }) {
	return (
		<Document title={`${title} - Marksheet`}>
			<Page size="A4" style={styles.page}>
				<Text style={styles.title}>{title} - Marksheet</Text>
				<Text style={styles.sub}>{rows.length} students · generated {new Date().toLocaleDateString("en-IN")}</Text>
				<View style={[styles.row, styles.head]}>
					<Text style={styles.c1}>#</Text>
					<Text style={styles.c2}>Name</Text>
					<Text style={styles.c3}>Roll number</Text>
					<Text style={styles.c4}>Marks</Text>
				</View>
				{rows.map((r, i) => (
					<View key={i} style={styles.row} wrap={false}>
						<Text style={styles.c1}>{i + 1}</Text>
						<Text style={styles.c2}>{r.name}</Text>
						<Text style={styles.c3}>{r.rollNo}</Text>
						<Text style={styles.c4}>{r.marks} / {r.maxMarks}</Text>
					</View>
				))}
			</Page>
		</Document>
	);
}

export async function marksheetPdfBlob(title: string, rows: Row[]): Promise<Blob> {
	return pdf(<MarksheetDoc title={title} rows={rows} />).toBlob();
}
