"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiLogOut } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";

function Navbar() {
	const { user, logout } = useAuth();
	const router = useRouter();

	const handleLogout = async () => {
		await logout();
		router.push("/");
	};

	return (
		<div className="pb-[70px]">
			<div className="z-50 fixed navbar backdrop-filter backdrop-blur-lg bg-opacity-30 bg-base-100 flex justify-between border-b">
				<Link href={"/home"} className="btn btn-ghost normal-case font-black text-3xl">
					<span>Ezy<span className="text-blue-600">Grade</span></span>
				</Link>
				{user && (
					<div className="flex items-center gap-3 mr-3">
						<span className="hidden sm:inline text-sm text-gray-600">{user.displayName || user.email}</span>
						<button className="btn btn-ghost btn-sm" onClick={handleLogout}>
							<FiLogOut /> Sign out
						</button>
					</div>
				)}
			</div>
		</div>
	);
}

export default Navbar;
