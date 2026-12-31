import os from "node:os";
import type { NextConfig } from "next";

const localDevIps = Array.from(
  new Set([
    "127.0.0.1",
    ...Object.values(os.networkInterfaces())
      .flat()
      .filter((iface): iface is os.NetworkInterfaceInfo =>
        Boolean(iface && iface.family === "IPv4"),
      )
      .map((iface) => iface.address),
  ]),
);

const nextConfig: NextConfig = {
  allowedDevOrigins: localDevIps,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
