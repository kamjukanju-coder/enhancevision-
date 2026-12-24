import Link from "next/link";
import { db } from "@/db";
import { enhancementJobs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { formatBytes } from "@/lib/metrics";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<string, string> = {
  general: "General", birds: "Birds", buildings: "Buildings", animals: "Animals",
  trees: "Trees", vehicles: "Vehicles", humans: "Humans", landscape: "Landscape",
  nature: "Nature", text: "Text",
};

export default async function HistoryPage() {
  let jobs: (typeof enhancementJobs.$inferSelect)[] = [];
  let dbError = false;
  try {
    jobs = await db.select().from(enhancementJobs).orderBy(desc(enhancementJobs.createdAt)).limit(50);
  } catch {
    dbError = true;
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Enhancement history</h1>
          <p className="mt-1 text-sm text-slate-600">Every completed enhancement is recorded in PostgreSQL with its settings and metrics.</p>
        </div>
        <Link href="/" className="rounded-xl bg-emerald-500 px-5 py-2.5 font-bold text-[#0b1420] hover:bg-emerald-400">Enhance a new image</Link>
      </div>

      {dbError && (
        <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          The database could not be reached. Enhancements still work locally; history will appear once the database is available.
        </div>
      )}

      {!dbError && jobs.length === 0 && (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-lg font-bold">No enhancements yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Upload a photograph or load a sample, run the enhancement, and it will be recorded here
            with dimensions, file sizes, processing time and quality metrics.
          </p>
          <Link href="/" className="mt-5 inline-block rounded-xl bg-[#0b1420] px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
            Go to the workspace
          </Link>
        </div>
      )}

      {jobs.length > 0 && (
        <div className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Scale</th>
                  <th className="px-4 py-3">Resolution</th>
                  <th className="px-4 py-3">Sizes</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">When</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-t border-slate-100">
                    <td className="max-w-[220px] truncate px-4 py-3 font-semibold" title={j.fileName}>{j.fileName}</td>
                    <td className="px-4 py-3">{CATEGORY_LABEL[j.category] ?? j.category}</td>
                    <td className="px-4 py-3 font-bold">{j.scale}×</td>
                    <td className="px-4 py-3 tabular-nums">{j.originalWidth} × {j.originalHeight} → {j.enhancedWidth} × {j.enhancedHeight}</td>
                    <td className="px-4 py-3 tabular-nums">{formatBytes(j.originalSizeBytes)}{j.enhancedSizeBytes ? ` → ${formatBytes(j.enhancedSizeBytes)}` : ""}</td>
                    <td className="px-4 py-3 tabular-nums">{(j.processingTimeMs / 1000).toFixed(2)} s</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(j.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
