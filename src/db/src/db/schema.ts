import { pgTable, uuid, text, integer, real, timestamp, jsonb } from "drizzle-orm/pg-core";

export const enhancementJobs = pgTable("enhancement_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  fileName: text("file_name").notNull(),
  category: text("category").notNull().default("general"),
  scale: integer("scale").notNull(),
  outputFormat: text("output_format").notNull().default("png"),
  status: text("status").notNull().default("completed"),
  originalWidth: integer("original_width").notNull(),
  originalHeight: integer("original_height").notNull(),
  enhancedWidth: integer("enhanced_width").notNull(),
  enhancedHeight: integer("enhanced_height").notNull(),
  originalSizeBytes: integer("original_size_bytes").notNull(),
  enhancedSizeBytes: integer("enhanced_size_bytes"),
  processingTimeMs: integer("processing_time_ms").notNull(),
  denoise: integer("denoise").notNull().default(50),
  detailBoost: integer("detail_boost").notNull().default(60),
  metrics: jsonb("metrics").$type<Record<string, number | string | null>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type EnhancementJob = typeof enhancementJobs.$inferSelect;
