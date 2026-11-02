import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  // The shared packages ship TypeScript source.
  transpilePackages: ['@cafeos/design-system', '@cafeos/web-core'],
};

export default config;
