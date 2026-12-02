const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the workspace root (a stray lockfile exists in the parent dir).
  outputFileTracingRoot: path.join(__dirname),
  // La antigua pestaña "Rutina" ahora es "Salud".
  async redirects() {
    return [{ source: "/rutina", destination: "/salud", permanent: false }];
  },
};

module.exports = nextConfig;
