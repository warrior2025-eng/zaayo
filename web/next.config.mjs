/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ESLint student project me build rokta nahi (TypeScript check phir bhi chalta hai)
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
