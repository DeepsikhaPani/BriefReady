import { z } from "zod";

/** One project may take up to 4 MB on the server; the browser's whole store is about 5 MB. */
export const MAX_PROJECT_BYTES = 4 * 1024 * 1024;
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

/**
 * The fields the server relies on. The rest of the project is the user's own data and
 * is stored as sent.
 */
export const ProjectShape = z.looseObject({
  id: z.string().regex(/^[\w-]{1,100}$/),
  name: z.string().max(300),
  status: z.enum(["draft", "awaiting_review", "approved", "changes_requested"]),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
});
