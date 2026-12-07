/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep project guidance under source control without generated Next.js blocks.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
