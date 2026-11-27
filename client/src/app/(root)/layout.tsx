import type { Metadata } from "next";
import "../globals.css";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider } from "@/components/AuthProvider";
import Toasts from "@/components/Toasts";

export const metadata: Metadata = {
	title: "EzyGrade",
	description: "Exam answer paper valuation and marksheet generation using AI",
	icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" data-theme="light">
			<body>
				<AuthProvider>{children}</AuthProvider>
				<Toasts />
			</body>
		</html>
	);
}
