import type { NoRefMetrics } from "@/lib/metrics";
import { deltaPct, formatBytes } from "@/lib/metrics";

export interface JobSummary {
  fileName: string;
  category: string;
  scale: number;
  originalWidth: number;
  originalHeight: number;
  enhancedWidth: number;
  enhancedHeight: number;
  originalSizeBytes: number;
  enhancedSizeBytes: number | null;
  processingTimeMs: number;
  denoise: number;
  detailBoost: number;
}

function Row({ label, before, after, unit, invert = false }: { label: string; before: number; after: number; unit: string; invert?: boolean }) {
  const d = deltaPct(before, after);
  const good = invert ? d < 0 : d > 0;
  return (
    <div className="grid grid-cols-[1fr_auto_auto_auto] items-baseline gap-3 border-b border-slate-100 py-3 last:border-0">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <span className="text-sm tabular-nums text-slate-500">{before.toLocaleString()} {unit}</span>
      <span className="text-sm font-bold tabular-nums text-slate-900">{after.toLocaleString()} {unit}</span>
      <span className={`w-16 text-right text-sm font-bold tabular-nums ${good ? "text-emerald-600" : "text-slate-400"}`}>
        {d > 0 ? "+" : ""}{d}%
      </span>
    </div>
  );
}

export function MetricsPanel({
  job,
  originalMetrics,
  enhancedMetrics,
  fidelityPsnr,
  fidelitySsim,
}: {
  job: JobSummary;
  originalMetrics: NoRefMetrics | null;
  enhancedMetrics: NoRefMetrics | null;
  fidelityPsnr: number | null;
  fidelitySsim: number | null;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Quality evaluation</h3>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
            No-reference measurements computed directly from the pixel data. Reference-based
            PSNR / SSIM need a ground-truth high-resolution image and are therefore not
            reported as quality scores for single-image uploads.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
          {job.processingTimeMs} ms · {job.scale}×
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Original", value: `${job.originalWidth} × ${job.originalHeight}` },
          { label: "Enhanced", value: `${job.enhancedWidth} × ${job.enhancedHeight}` },
          { label: "Original size", value: formatBytes(job.originalSizeBytes) },
          { label: "Enhanced size", value: job.enhancedSizeBytes ? formatBytes(job.enhancedSizeBytes) : "—" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      {originalMetrics && enhancedMetrics ? (
        <div className="mt-5">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 pb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <span>Metric</span><span className="text-right">Before</span><span className="text-right">After</span><span className="w-16 text-right">Change</span>
          </div>
          <Row label="Sharpness (Laplacian variance)" before={originalMetrics.sharpness} after={enhancedMetrics.sharpness} unit="" />
          <Row label="Gradient energy" before={originalMetrics.gradientEnergy} after={enhancedMetrics.gradientEnergy} unit="" />
          <Row label="Edge density" before={originalMetrics.edgeDensity} after={enhancedMetrics.edgeDensity} unit="%" />
          <Row label="Luminance contrast (σ)" before={originalMetrics.contrastStd} after={enhancedMetrics.contrastStd} unit="" />
        </div>
      ) : (
        <p className="mt-5 text-sm text-slate-500">Metric computation is running…</p>
      )}

      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
        <p className="font-bold">About PSNR and SSIM</p>
        <p className="mt-1">
          PSNR and SSIM compare a result against a <strong>known ground-truth</strong> high-resolution
          image (as in the DIV2K evaluation protocol). A single uploaded photograph has no ground
          truth, so no PSNR / SSIM quality score is shown here — inventing one would be misleading.
          The values below only measure fidelity to a plain Lanczos resize, i.e. how much the
          enhancement changed the picture. The full PSNR / SSIM implementation ships in the Python
          evaluation module (see About Project).
        </p>
        {fidelityPsnr !== null && fidelitySsim !== null && (
          <p className="mt-3 font-semibold tabular-nums">
            Fidelity vs. naive Lanczos upscale — PSNR: {fidelityPsnr.toFixed(2)} dB · SSIM: {fidelitySsim.toFixed(4)}
            <span className="ml-2 font-normal">(fidelity indicator only — not a quality score)</span>
          </p>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        <div><dt className="text-slate-500">Category</dt><dd className="font-semibold capitalize">{job.category}</dd></div>
        <div><dt className="text-slate-500">Denoise</dt><dd className="font-semibold">{job.denoise}%</dd></div>
        <div><dt className="text-slate-500">Detail boost</dt><dd className="font-semibold">{job.detailBoost}%</dd></div>
        <div><dt className="text-slate-500">Processing</dt><dd className="font-semibold">{(job.processingTimeMs / 1000).toFixed(2)} s</dd></div>
      </dl>
    </section>
  );
}
