import {
  formatBriefMarkdown,
  formatBriefText,
  formatQuestionsText,
} from "@/lib/utils/export";
import { WorkspaceProject } from "@/types/project";
import { projectDisplayName } from "@/lib/projects/display-name";

export type ExportScope =
  | "complete_srs"
  | "complete_brief"
  | "requirements_only"
  | "clarification_questions"
  | "checklist"
  | "project_summary";

export type ExportFormat = "markdown" | "txt" | "pdf" | "docx";

const MISSING_MARKER = "Not specified in project records — To be confirmed.";

function listOrMissing(allItems: string[]): string {
  // Blank rows (an "Add item" never filled in) are dropped rather than printed as "- ".
  const items = allItems.map((item) => item.trim()).filter(Boolean);
  if (items.length === 0) return `- ${MISSING_MARKER}`;
  return items.map((item) => `- ${item}`).join("\n");
}

export function generateSRSMarkdown(project: WorkspaceProject): string {
  const analysis = project.analysis;
  const brief = project.editableBrief;
  const reqs = analysis?.requirements ?? [];
  const meta = project.requirementMeta;

  const byClass = (cls: string) =>
    reqs.filter((r) => meta[r.id]?.classification === cls);

  const functional = byClass("Functional Requirements");
  const nonFunctional = byClass("Non-Functional Requirements");
  const security = byClass("Security Requirements");
  const techConstraints = byClass("Technical Constraints");
  const designReqs = byClass("Design Requirements");
  // Dates and milestones have their own place under Scope; they aren't business rules.
  const isTimeline = (r: (typeof reqs)[number]) => r.category === "Deadline and milestones";
  const businessReqs = byClass("Business Requirements").filter((r) => !isTimeline(r));
  const timelineReqs = reqs.filter(isTimeline);
  const timelineValue = brief?.confirmedTimeline.value.trim();
  const userReqs = byClass("User Requirements");

  const formatReqList = (items: typeof reqs) => {
    if (items.length === 0) return `- ${MISSING_MARKER}`;
    return items
      .map((r) => {
        const m = meta[r.id];
        const moscow = m ? ` | MoSCoW: ${m.moscow.replace("_", " ").toUpperCase()}` : "";
        const ev = r.evidence ? `\n  - Evidence: "${r.evidence}"` : "\n  - Evidence: Unverified / AI interpretation";
        return `- **${r.id}: ${r.title}** (${r.status.toUpperCase()}${moscow})\n  - ${r.description}${ev}`;
      })
      .join("\n");
  };

  const openQuestions = (analysis?.clarificationQuestions ?? []).filter((q) => {
    const st = project.questionStates[q.id]?.status;
    return st !== "answered" && st !== "not_applicable";
  });

  return `# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
**Project:** ${projectDisplayName(project)}
**Status:** ${project.status.replace("_", " ").toUpperCase()}
**Created:** ${new Date(project.createdAt).toLocaleDateString()}
**Last Updated:** ${new Date(project.updatedAt).toLocaleDateString()}

---

## Table of Contents
1. Document Overview
2. Project Introduction
3. Project Objectives
4. Scope
5. Stakeholders
6. User Roles
7. Functional Requirements
8. Non-Functional Requirements & Security
9. Business Rules
10. Technical Constraints
11. External Integrations
12. Assumptions
13. Dependencies
14. Unresolved Questions
15. Acceptance Criteria

---

## 1. Document Overview
This Software Requirements Specification documents the approved and extracted requirements for **${projectDisplayName(project)}**. Items not backed by verified client evidence are explicitly marked rather than assumed.

## 2. Project Introduction
${brief?.projectOverview.value || analysis?.projectSummary || MISSING_MARKER}

## 3. Project Objectives
${listOrMissing((brief?.confirmedObjectives ?? []).map((o) => o.text))}

## 4. Scope
### Confirmed Deliverables
${listOrMissing((brief?.confirmedDeliverables ?? []).map((d) => d.text))}

### Confirmed Features
${listOrMissing((brief?.confirmedFeatures ?? []).map((f) => f.text))}

### Design Requirements
${formatReqList(designReqs)}

### Timeline & Milestones
${
  timelineValue && brief?.confirmedTimeline.isConfirmed
    ? `- ${timelineValue}`
    : timelineReqs.length > 0
    ? formatReqList(timelineReqs)
    : `- ${MISSING_MARKER}`
}

## 5. Stakeholders
${listOrMissing((brief?.confirmedResponsibilities ?? []).map((r) => r.text))}

## 6. User Roles
${formatReqList(userReqs)}

## 7. Functional Requirements
${formatReqList(functional)}

## 8. Non-Functional Requirements & Security
### Non-Functional Requirements
${formatReqList(nonFunctional)}

### Security Requirements
${formatReqList(security)}

## 9. Business Rules
${formatReqList(businessReqs)}

## 10. Technical Constraints
${formatReqList(techConstraints)}

## 11. External Integrations
${listOrMissing(
  reqs
    .filter((r) => /\b(api|stripe|razorpay|oauth|gmail|webhook|integration|third-party)\b/i.test(`${r.title} ${r.description}`))
    .map((r) => `${r.title}: ${r.description}`)
)}

## 12. Assumptions
${listOrMissing(
  project.assumptions.map(
    (a) => `[${a.confirmed ? "CONFIRMED" : "UNCONFIRMED"}] ${a.statement}`
  )
)}

## 13. Dependencies
${listOrMissing(project.dependencies.map((d) => d.relationship))}

## 14. Unresolved Questions
${
  openQuestions.length === 0
    ? "- All identified clarification questions have been resolved."
    : openQuestions
        .map((q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question} — *${q.whyItMatters}*`)
        .join("\n")
}

## 15. Acceptance Criteria
${brief?.acceptanceCriteria.value || MISSING_MARKER}
`;
}

export function generateExportContent(
  project: WorkspaceProject,
  scope: ExportScope
): { title: string; markdown: string; text: string } {
  const analysis = project.analysis;
  const brief = project.editableBrief;

  switch (scope) {
    case "complete_srs": {
      const md = generateSRSMarkdown(project);
      return {
        title: `${projectDisplayName(project)} — Software Requirements Specification`,
        markdown: md,
        text: md.replace(/^#+\s*/gm, "").replace(/\*\*/g, ""),
      };
    }
    case "complete_brief": {
      const md = brief
        ? formatBriefMarkdown(brief)
        : `# ${projectDisplayName(project)}\n\n${MISSING_MARKER}`;
      return {
        title: `${projectDisplayName(project)} — Project Brief`,
        markdown: md,
        text: brief ? formatBriefText(brief) : md,
      };
    }
    case "requirements_only": {
      const reqs = analysis?.requirements ?? [];
      const md = `# ${projectDisplayName(project)} — Requirements\n\n${
        reqs.length === 0
          ? MISSING_MARKER
          : reqs
              .map((r) => {
                const m = project.requirementMeta[r.id];
                return `### ${r.id}: ${r.title}\n- **Status:** ${r.status}\n- **Category:** ${m?.classification ?? r.category}\n- **MoSCoW:** ${m?.moscow ?? "should_have"}\n- **Description:** ${r.description}\n- **Evidence:** ${r.evidence ?? "None verified"}`;
              })
              .join("\n\n")
      }`;
      return {
        title: `${projectDisplayName(project)} — Requirements`,
        markdown: md,
        text: md.replace(/^#+\s*/gm, "").replace(/\*\*/g, ""),
      };
    }
    case "clarification_questions": {
      const qs = analysis?.clarificationQuestions ?? [];
      const md = `# ${projectDisplayName(project)} — Clarification Questions\n\n${
        qs.length === 0
          ? "No clarification questions."
          : qs
              .map((q, i) => {
                const st = project.questionStates[q.id];
                return `${i + 1}. **[${st?.status ?? "open"}] ${q.question}**\n   - Impact: ${q.impactArea} (${q.priority})\n   - Answer: ${st?.answer || "Pending"}`;
              })
              .join("\n\n")
      }`;
      return {
        title: `${projectDisplayName(project)} — Clarification Questions`,
        markdown: md,
        text: formatQuestionsText(qs),
      };
    }
    case "checklist": {
      const tasks = project.checklistTasks;
      const md = `# ${projectDisplayName(project)} — Project Checklist\n\n${
        tasks.length === 0
          ? "No checklist tasks yet."
          : tasks
              .map(
                (t) =>
                  `- [${t.completed ? "x" : " "}] **${t.title}** (${t.status}, ${t.priority}) — ${t.description}${t.notes ? ` *(${t.notes})*` : ""}`
              )
              .join("\n")
      }`;
      return {
        title: `${projectDisplayName(project)} — Checklist`,
        markdown: md,
        text: md.replace(/^#+\s*/gm, "").replace(/\*\*/g, ""),
      };
    }
    case "project_summary": {
      const confirmed = (analysis?.requirements ?? []).filter(
        (r) => r.status === "confirmed"
      ).length;
      const total = analysis?.requirements.length ?? 0;
      const completedTasks = project.checklistTasks.filter(
        (t) => t.completed
      ).length;
      const md = `# ${projectDisplayName(project)} — Project Summary\n\n**Status:** ${project.status}\n**Description:** ${project.description}\n**Requirements:** ${confirmed}/${total} confirmed\n**Checklist:** ${completedTasks}/${project.checklistTasks.length} completed\n**Contradictions:** ${project.contradictions.filter((c) => c.resolutionStatus === "open").length} open\n`;
      return {
        title: `${projectDisplayName(project)} — Summary`,
        markdown: md,
        text: md.replace(/^#+\s*/gm, "").replace(/\*\*/g, ""),
      };
    }
  }
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function openPrintablePDFView(
  project: WorkspaceProject,
  scope: ExportScope
): boolean {
  const { title, markdown } = generateExportContent(project, scope);
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return false;

  const htmlLines = markdown
    .split("\n")
    .map((line) => {
      if (line.startsWith("# ")) return `<h1>${escapeHtml(line.slice(2))}</h1>`;
      if (line.startsWith("## ")) return `<h2>${escapeHtml(line.slice(3))}</h2>`;
      if (line.startsWith("### ")) return `<h3>${escapeHtml(line.slice(4))}</h3>`;
      if (line.startsWith("- ")) return `<li>${escapeHtml(line.slice(2))}</li>`;
      if (line.trim() === "---") return `<hr />`;
      if (!line.trim()) return `<div style="height:8px"></div>`;
      return `<p>${escapeHtml(line)}</p>`;
    })
    .join("\n");

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 20mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif; color: #0d1c2e; line-height: 1.55; max-width: 800px; margin: 0 auto; padding: 24px; }
    .cover { border-bottom: 2px solid #2563eb; padding-bottom: 18px; margin-bottom: 24px; }
    .meta { color: #434655; font-size: 12px; }
    h1 { font-size: 24px; color: #0d1c2e; margin: 16px 0 8px; }
    h2 { font-size: 17px; color: #1d4ed8; margin: 22px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    h3 { font-size: 14px; color: #0d1c2e; margin: 14px 0 4px; }
    p, li { font-size: 13px; margin: 4px 0; }
    li { margin-left: 18px; }
    footer { margin-top: 32px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="cover">
    <div class="meta">BriefReady — Software Requirements &amp; Project Preparation</div>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">Project Status: ${escapeHtml(project.status.toUpperCase())} · Generated ${escapeHtml(new Date().toLocaleString())}</div>
  </div>
  ${htmlLines}
  <footer>Generated by BriefReady · Evidence-Linked Requirements Platform</footer>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
  return true;
}

// --- Minimal zero-dependency valid OOXML (.docx) generator ---
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, file.data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += localHeader.length + size;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function downloadDocxFile(
  filename: string,
  project: WorkspaceProject,
  scope: ExportScope
): void {
  const { title, text } = generateExportContent(project, scope);
  const encoder = new TextEncoder();

  const paragraphs = [title, `Generated: ${new Date().toLocaleString()}`, "", ...text.split("\n")]
    .map(
      (line) =>
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
    )
    .join("");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}<w:sectPr/></w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zipBytes = buildZipStore([
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", data: encoder.encode(relsXml) },
    { name: "word/document.xml", data: encoder.encode(documentXml) },
  ]);

  const blob = new Blob([new Uint8Array(zipBytes)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
