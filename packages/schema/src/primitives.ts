import { z } from "zod";
import { LIMITS } from "./limits.js";

/**
 * Stable identifier for nodes, edges and steps. Kept URL- and DOM-safe so the
 * viewer can use it in deep links (`#node=auth-service`) and as a React key.
 */
export const IdSchema = z
  .string()
  .min(1)
  .max(LIMITS.idLength)
  .regex(
    /^[A-Za-z][A-Za-z0-9_-]*$/,
    "Ids must start with a letter and contain only letters, digits, '_' or '-'.",
  )
  .describe("Stable id, unique within its diagram level, e.g. 'auth-service'.");
export type Id = z.infer<typeof IdSchema>;

/** Lower-case slug used for `domainTag`, e.g. 'react', 'distributed-systems', 'biology'. */
export const SlugSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lower-case kebab-case slug.");
export type Slug = z.infer<typeof SlugSchema>;

/** Trimmed, non-empty text with an upper bound. */
export const text = (max: number) => z.string().trim().min(1).max(max);

/** Arbitrary JSON, for step state snapshots. */
export const JsonValueSchema = z.json();
export type JsonValue = z.infer<typeof JsonValueSchema>;
