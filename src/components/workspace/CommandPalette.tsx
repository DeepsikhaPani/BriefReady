"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Sparkles,
  FileText,
  ListTree,
  HelpCircle,
  CheckSquare,
  Mic,
  History,
  Share2,
  LayoutDashboard,
} from "lucide-react";

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  keywords?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  commands: CommandItem[];
}

export function CommandPalette({
  open,
  onClose,
  commands,
}: CommandPaletteProps) {
  if (!open) return null;
  return <CommandPaletteDialog onClose={onClose} commands={commands} />;
}

function CommandPaletteDialog({
  onClose,
  commands,
}: {
  onClose: () => void;
  commands: CommandItem[];
}) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.keywords && c.keywords.toLowerCase().includes(q))
    );
  }, [commands, query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) =>
          filtered.length === 0 ? 0 : (i + 1) % filtered.length
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) =>
          filtered.length === 0
            ? 0
            : (i - 1 + filtered.length) % filtered.length
        );
      } else if (e.key === "Enter" && filtered[selectedIdx]) {
        e.preventDefault();
        filtered[selectedIdx].onSelect();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, selectedIdx, onClose]);

  const iconForCategory = (cat: string) => {
    switch (cat) {
      case "Projects":
        return Plus;
      case "Analysis":
        return Sparkles;
      case "Requirements":
        return ListTree;
      case "Questions":
        return HelpCircle;
      case "Checklist":
        return CheckSquare;
      case "Assistant":
        return Mic;
      case "History":
        return History;
      case "Export":
        return Share2;
      case "Overview":
        return LayoutDashboard;
      default:
        return FileText;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/40 p-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#c3c6d7] bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#e2e8f0] px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-[#64748b]" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder="Type a command or search requirements..."
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-[#0d1c2e] placeholder:text-[#94a3b8] focus:outline-none dark:text-slate-100"
          />
          <kbd className="rounded border border-[#e2e8f0] px-1.5 py-0.5 text-[10px] font-mono text-[#64748b] dark:border-slate-700">
            ESC
          </kbd>
        </div>

        <ul
          role="listbox"
          aria-label="Available commands"
          className="max-h-80 overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-[#64748b]">
              No matching commands found.
            </li>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = iconForCategory(cmd.category);
              const active = idx === selectedIdx;
              return (
                <li
                  key={cmd.id}
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    cmd.onSelect();
                    onClose();
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-[#eff4ff] text-[#004ac6] dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-[#0d1c2e] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 opacity-80" aria-hidden="true" />
                    <span className="font-medium">{cmd.label}</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#64748b]">
                    {cmd.category}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
