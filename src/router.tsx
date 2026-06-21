import { globalSettings } from "@proofkit/webviewer";
import type { QueryClient } from "@tanstack/react-query";
import {
	createHashHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Link,
	Outlet,
} from "@tanstack/react-router";

import { OrdersPage } from "./routes/orders";
import { SalesPage } from "./routes/sales";

// Detect whether we're running inside a FileMaker web viewer
export const isFMEnvironment = (): boolean =>
	typeof window !== "undefined" && "FileMaker" in window;

const NAVY = "#1A2B4C";
const BLUE = "#2E4D8A";
const GOLD = "#E8A020";

const tabBase: React.CSSProperties = {
	padding: "10px 22px",
	fontSize: 13,
	fontWeight: 600,
	color: "#DCE6F7",
	cursor: "pointer",
	textDecoration: "none",
	borderBottom: "3px solid transparent",
	display: "inline-block",
};

const tabActive: React.CSSProperties = {
	padding: "10px 22px",
	fontSize: 13,
	fontWeight: 600,
	color: NAVY,
	background: "#fff",
	cursor: "pointer",
	textDecoration: "none",
	borderBottom: `3px solid ${GOLD}`,
	display: "inline-block",
};

const RootLayout = () => {
	// Safe to call inside a component — only runs when rendered
	if (isFMEnvironment()) {
		globalSettings.setWebViewerName("web");
	}
	return (
	<div
		style={{
			minHeight: "100vh",
			background: "#ECEFF3",
			fontFamily: '-apple-system, "Segoe UI", Helvetica, Arial, sans-serif',
		}}
	>
		<div
			style={{
				maxWidth: 1180,
				margin: "0 auto",
				background: "#fff",
				borderRadius: 10,
				boxShadow: "0 4px 18px rgba(0,0,0,0.12)",
				overflow: "hidden",
				minHeight: "100vh",
			}}
		>
			{/* Title bar */}
			<div
				style={{
					background: NAVY,
					color: "#fff",
					padding: "14px 24px",
					fontSize: 15,
					fontWeight: 600,
					letterSpacing: "0.3px",
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
				}}
			>
				<span>Timeless Etchings — Operations &amp; Sales Dashboard</span>
			</div>

			{/* Tabs */}
			<nav style={{ display: "flex", background: BLUE }}>
				<Link to="/" activeOptions={{ exact: true }} style={tabBase} activeProps={{ style: tabActive }}>
					Order Tracking
				</Link>
				<Link to="/sales" style={tabBase} activeProps={{ style: tabActive }}>
					Sales by Customer / Rep
				</Link>
			</nav>

			{/* Page content */}
			<div style={{ padding: "22px 24px 28px" }}>
				<Outlet />
			</div>
		</div>
	</div>
	);
};

type RouterContext = {
	queryClient: QueryClient;
};

const rootRoute = createRootRouteWithContext<RouterContext>()({
	component: RootLayout,
});

const indexRoute = createRoute({
	component: OrdersPage,
	getParentRoute: () => rootRoute,
	path: "/",
});

const salesRoute = createRoute({
	component: SalesPage,
	getParentRoute: () => rootRoute,
	path: "/sales",
});

const routeTree = rootRoute.addChildren([indexRoute, salesRoute]);

export const createAppRouter = async (queryClient: QueryClient) => {
	return createRouter({
		context: { queryClient },
		history: createHashHistory(),
		routeTree,
	});
};

declare module "@tanstack/react-router" {
	interface Register {
		router: Awaited<ReturnType<typeof createAppRouter>>;
	}
}
