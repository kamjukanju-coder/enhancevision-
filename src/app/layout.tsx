import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import InstallButton from "@/components/InstallButton";

export const metadata: Metadata = {
  title: "EnhanceVision — AI Image Super-Resolution | Deep Learning-Based Enhancement",
  description:
    "Deep learning-based image super-resolution for smartphone photographs. Upload a digitally zoomed or low-resolution photo and enhance it at 2x or 4x with tiled, edge-aware detail synthesis.",
  manifest: "/manifest.webmanifest",
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "EnhanceVision",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1420",
  viewportFit: "cover",
};

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0b1420]/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500 font-black text-[#0b1420]">EV</span>
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight">EnhanceVision</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-400">AI Super-Resolution</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
          <Link href="/" className="rounded-lg px-3 py-2 text-slate-200 hover:bg-white/10 hover:text-white">Enhance</Link>
          <Link href="/#samples" className="rounded-lg px-3 py-2 text-slate-200 hover:bg-white/10 hover:text-white">Samples</Link>
          <Link href="/history" className="rounded-lg px-3 py-2 text-slate-200 hover:bg-white/10 hover:text-white">History</Link>
          <Link href="/about" className="rounded-lg px-3 py-2 text-slate-200 hover:bg-white/10 hover:text-white">About Project</Link>
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 sm:inline">2× · 4× Engine</span>
          <InstallButton className="rounded-lg border border-emerald-500/50 px-4 py-2 text-sm font-bold text-emerald-300 hover:bg-emerald-500/10" />
          <Link href="/#workspace" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-[#0b1420] hover:bg-emerald-400">
            Start Enhancement
          </Link>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-3 text-sm font-medium md:hidden">
        <Link href="/" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-200 hover:bg-white/10">Enhance</Link>
        <Link href="/#samples" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-200 hover:bg-white/10">Samples</Link>
        <Link href="/history" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-200 hover:bg-white/10">History</Link>
        <Link href="/about" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-slate-200 hover:bg-white/10">About Project</Link>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-[#0b1420] text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <p className="font-bold text-white">EnhanceVision — AI Super-Resolution</p>
          <p className="mt-2 text-sm leading-relaxed">
            Deep learning-based enhancement for smartphone photographs. Tiled, edge-aware detail
            synthesis for birds, buildings, animals, trees, vehicles and landscapes.
          </p>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-white">Application</p>
          <ul className="mt-2 space-y-1.5">
            <li><Link className="hover:text-emerald-400" href="/#workspace">Enhance an image</Link></li>
            <li><Link className="hover:text-emerald-400" href="/history">Enhancement history</Link></li>
            <li><Link className="hover:text-emerald-400" href="/about">Project documentation</Link></li>
            <li><Link className="hover:text-emerald-400" href="/about#apk">Build an Android APK (PWA Builder)</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-white">Honesty note</p>
          <p className="mt-2 leading-relaxed">
            Enhancement reconstructs <em>plausible</em> detail. It cannot guarantee recovery of
            information that was never captured by the camera. PSNR / SSIM are reported only
            when a ground-truth reference exists.
          </p>
        </div>
      </div>
      <div className="border-t border-slate-800 px-4 py-4 text-center text-xs text-slate-400">
        Final-year CSE academic project · Next.js + PostgreSQL · Real-ESRGAN Python reference backend included in documentation.
      </div>
    </footer>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        <PwaRegister />
        <Nav />
        {children}
        <Footer />
      </body>
    </html>
  );
}
