import type { NextConfig } from "next";
import { getPanelOrigin } from "./src/features/commerce/preview/panel-origin";

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_HABITUE_BASE_PATH || "",
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    const panelOrigin = getPanelOrigin(process.env.HABITUE_PANEL_ORIGIN);
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ] },
      { source: "/preview/welcome", headers: [
        { key: "Content-Security-Policy", value: `frame-ancestors ${panelOrigin ?? "'none'"}` },
      ] },
    ];
  },
};
export default nextConfig;
