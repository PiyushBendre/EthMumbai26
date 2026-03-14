/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    // Suppress missing optional peer deps from MetaMask SDK & WalletConnect
    config.resolve.fallback = {
      ...config.resolve.fallback,
      '@react-native-async-storage/async-storage': false,
      'pino-pretty': false,
    }
    return config
  },
}

module.exports = nextConfig
