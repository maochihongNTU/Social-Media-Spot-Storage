import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    '192.168.68.105',
    '192.168.68.105:3000',
    'localhost:3000',
    '127.0.0.1:3000',
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        'localhost:3000',
        '127.0.0.1:3000',
        '192.168.68.105:3000',
        '192.168.68.105',
      ],
    },
  },
};

export default nextConfig;
