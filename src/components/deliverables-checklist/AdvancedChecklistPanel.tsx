"use client";

import { useMemo, useState } from "react";
import {
  CheckSquare,
  GripVertical,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PriorityLevel, RequirementItem } from "@/types/analysis";
import {
  AdvancedChecklistTask,
  ChecklistTaskStatus,
} from "@/types/project";
import { generateAITasksFromConfirmedRequirements } from "@/lib/analysis/intelligence";

interface AdvancedChecklistPanelProps {
  tasks: AdvancedChecklistTask[];
  requirements: RequirementItem[];
  onChangeTasks: (next: AdvancedChecklistTask[]) => void;
}

export function AdvancedChecklistPanel({
  tasks,
  requirements,
  onChangeTasks,
}: AdvancedChecklistPanelProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ChecklistTaskStatus | "all">(
    "all"
  );
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | "all">(
    "all"
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<PriorityLevel>("medium");
  const [newDueDate, setNewDueDate] = useState("");

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .sort((a, b) => a.order - b.order)
      .filter((t) => {
        if (statusFilter !== "all" && t.status !== statusFilter) return false;
        if (priorityFilter !== "all" && t.priority !== priorityFilter)
          return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      });
  }, [tasks, search, statusFilter, priorityFilter]);

  const completedCount = tasks.filter(
    (t) => t.status === "completed" || t.completed
  ).length;
  const progressPct =
    tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  const updateTask = (id: string, patch: Partial<AdvancedChecklistTask>) => {
    onChangeTasks(
      tasks.map((t) => {
        if (t.id !== id) return t;
        const nextStatus = patch.status ?? t.status;
        return {
          ...t,
          ...patch,
          completed:
            patch.completed !== undefined
              ? patch.completed
              : nextStatus === "completed",
        };
      })
    );
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const next: AdvancedChecklistTask = {
      id: `manual-task-${crypto.randomUUID().slice(0, 8)}`,
      title: newTitle.trim(),
      description: newDesc.trim() || "Manually added project task.",
      priority: newPriority,
      status: "todo",
      category: "Custom Task",
      dueDate: newDueDate || undefined,
      notes: "",
      completed: false,
      source: "manual",
      order: tasks.length,
    };
    onChangeTasks([...tasks, next]);
    setNewTitle("");
    setNewDesc("");
    setNewDueDate("");
  };

  const handleGenerateAITasks = () => {
    const generated = generateAITasksFromConfirmedRequirements(
      requirements,
      tasks
    );
    if (generated.length > 0) {
      onChangeTasks([...tasks, ...generated]);
    }
  };

  const handleBulkComplete = () => {
    if (selectedIds.size === 0) return;
    onChangeTasks(
      tasks.map((t) =>
        selectedIds.has(t.id)
          ? { ...t, status: "completed", completed: true }
          : t
      )
    );
    setSelectedIds(new Set());
  };

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ordered = [...tasks].sort((a, b) => a.order - b.order);
    const fromIdx = ordered.findIndex((t) => t.id === draggedId);
    const toIdx = ordered.findIndex((t) => t.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    onChangeTasks(ordered.map((t, i) => ({ ...t, order: i })));
    setDraggedId(null);
  };

  return (
    <div className="space-y-4">
      {/* Progress & AI Generation */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Project Preparation Checklist ({completedCount}/{tasks.length} completed)
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Drag tasks to reorder, track blockers, or generate tasks from
              confirmed requirements.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleBulkComplete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Complete Selected ({selectedIds.size})
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerateAITasks}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Tasks from Confirmed Requirements
            </button>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#2563eb] to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Add Manual Task */}
      <form
        onSubmit={handleAddTask}
        className="grid gap-2 rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="New task title..."
          aria-label="New task title"
          className="sm:col-span-4 rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="text"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder="Description (optional)"
          aria-label="New task description"
          className="sm:col-span-3 rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
          aria-label="New task priority"
          className="sm:col-span-2 rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <input
          type="date"
          value={newDueDate}
          onChange={(e) => setNewDueDate(e.target.value)}
          aria-label="Optional due date"
          className="sm:col-span-2 rounded-lg border border-[#c3c6d7] px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="submit"
          className="sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0d1c2e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e293b]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search checklist tasks"
            className="w-full rounded-lg border border-[#c3c6d7] bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as ChecklistTaskStatus | "all")
          }
          aria-label="Filter tasks by status"
          className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="all">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="blocked">Blocked</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as PriorityLevel | "all")
          }
          aria-label="Filter tasks by priority"
          className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="all">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c3c6d7] bg-white p-8 text-center text-xs text-[#64748b] dark:border-slate-700 dark:bg-slate-900">
            No tasks match your current filters.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              draggable
              onDragStart={() => setDraggedId(task.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(task.id)}
              className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#c3c6d7] dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <GripVertical
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-[#94a3b8]"
                    aria-hidden="true"
                  />
                  <input
                    type="checkbox"
                    checked={selectedIds.has(task.id)}
                    onChange={(e) => {
                      const next = new Set(selectedIds);
                      if (e.target.checked) next.add(task.id);
                      else next.delete(task.id);
                      setSelectedIds(next);
                    }}
                    aria-label={`Select ${task.title}`}
                    className="mt-1 h-4 w-4 rounded border-[#c3c6d7]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          task.status === "completed"
                            ? "line-through text-[#64748b]"
                            : "text-[#0d1c2e] dark:text-white"
                        }`}
                      >
                        {task.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          task.source === "ai_generated"
                            ? "bg-indigo-50 text-indigo-700"
                            : task.source === "manual"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {task.source.replace("_", " ")}
                      </span>
                      {task.relatedRequirementId && (
                        <span className="font-mono text-[10px] text-[#64748b]">
                          {task.relatedRequirementId}
                        </span>
                      )}
                      {task.dueDate && (
                        <span className="text-[10px] text-[#434655]">
                          Due: {task.dueDate}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#434655] dark:text-slate-400">
                      {task.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={task.status}
                    onChange={(e) =>
                      updateTask(task.id, {
                        status: e.target.value as ChecklistTaskStatus,
                      })
                    }
                    aria-label={`Status for ${task.title}`}
                    className="rounded-lg border border-[#c3c6d7] bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="blocked">Blocked</option>
                  </select>
                  <select
                    value={task.priority}
                    onChange={(e) =>
                      updateTask(task.id, {
                        priority: e.target.value as PriorityLevel,
                      })
                    }
                    aria-label={`Priority for ${task.title}`}
                    className="rounded-lg border border-[#c3c6d7] bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeTasks(tasks.filter((t) => t.id !== task.id))
                    }
                    aria-label={`Delete ${task.title}`}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-2 pl-10">
                <input
                  type="text"
                  value={task.notes}
                  onChange={(e) =>
                    updateTask(task.id, { notes: e.target.value })
                  }
                  placeholder="Task notes..."
                  className="w-full rounded-lg border border-transparent bg-[#f8f9ff] px-2.5 py-1 text-xs text-[#0d1c2e] focus:border-[#c3c6d7] focus:bg-white focus:outline-none dark:bg-slate-800/50 dark:text-slate-200"
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
