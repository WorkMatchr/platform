import type { NextConfig } from 'next'
import { searchIndexingHeaders } from './src/config/search-indexing'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Allow a 2 MiB image plus multipart overhead; logo validation still enforces 2 MiB.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  poweredByHeader: false,
  async headers() {
    return [...searchIndexingHeaders(process.env.VERCEL_ENV), {
      source: '/:path*',
      headers: [
        // Keep Next.js inline hydration and existing provider redirects working.
        // A script-src nonce policy needs a separate compatibility review.
        { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }]
  },
  serverExternalPackages: ['pdfjs-dist', '@napi-rs/canvas', 'sharp'],
  outputFileTracingIncludes: {
    // PDF.js loads its worker dynamically; it is not discovered by file tracing.
    '/platformbeheer/academy/certificaten/sjablonen/preview': ['./node_modules/pdfjs-dist/legacy/build/**/*', './node_modules/pdfjs-dist/standard_fonts/**/*', './node_modules/@napi-rs/canvas/**/*', './node_modules/@napi-rs/canvas-linux-x64-gnu/**/*', './public/branding/workmatchr-logo.png'],
    '/organisatie/*': ['./node_modules/sharp/**/*', './node_modules/@img/sharp-linux-x64/**/*', './node_modules/@img/sharp-libvips-linux-x64/**/*'],
    '/wijzers/*/pdf': ['./public/branding/workmatchr-logo.png'],
    '/mijn-arbo-wijzers/*/pdf': ['./public/branding/workmatchr-logo.png'],
    '/platformbeheer/kennisbank/bronnen/uploaden': ['./node_modules/@napi-rs/canvas/**/*', './node_modules/@napi-rs/canvas-linux-x64-gnu/**/*', './node_modules/pdfjs-dist/legacy/build/**/*'],
  },
}

export default nextConfig
