import type { WorkspaceProject } from "@/types/project";

/**
 * The name to show for a project everywhere (list, exports, file names, client review).
 * An edited brief title wins over the stored name, so older projects edited before the two
 * were kept in sync still show the title the user chose.
 */
export function projectDisplayName(project: Pick<WorkspaceProject, "name" | "editableBrief">): string {
  const title = project.editableBrief?.projectTitle;
  if (title && title.source === "user_edited" && title.value.trim()) return title.value.trim();
  return project.name.trim() || "Untitled project";
}

/** A short, safe file name stem: lowercase words joined by dashes, cut at a word boundary. */
export function fileSlug(name: string, max = 48): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) return "project";
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max);
  const lastDash = cut.lastIndexOf("-");
  return lastDash > 12 ? cut.slice(0, lastDash) : cut;
}
