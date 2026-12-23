import type { ReactNode } from "react";
import { getLocale } from "next-intl/server";
import "./style.css";
export const metadata = { title: "RYTMO", robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang={await getLocale()}>
			<body>{children}</body>
		</html>
	);
}
