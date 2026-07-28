"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, GripVertical, Loader2, Save } from "lucide-react";
import { getRubric, createCriterion, updateCriterion, deleteCriterion } from "@/actions/rubric";

interface Criterion {
  id: string;
  title: string;
  maxScore: number;
  sortOrder: number;
  courseId: string;
  createdAt: Date;
}

interface RubricEditorProps {
  courseId: string;
}

export function RubricEditor({ courseId }: RubricEditorProps) {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newMaxScore, setNewMaxScore] = useState(5);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMaxScore, setEditMaxScore] = useState(5);

  useEffect(() => {
    async function load() {
      try {
        const rubric = await getRubric(courseId);
        setCriteria(rubric as Criterion[]);
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseId]);

  const handleAdd = async () => {
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      const criterion = await createCriterion({
        courseId,
        title: newTitle.trim(),
        maxScore: newMaxScore,
        sortOrder: criteria.length,
      });
      setCriteria((prev) => [...prev, criterion as Criterion]);
      setNewTitle("");
      setNewMaxScore(5);
    } catch {
      // error handling
    } finally {
      setAdding(false);
    }
  };

  const handleUpdate = async (id: string) => {
    try {
      const updated = await updateCriterion({ id, title: editTitle, maxScore: editMaxScore });
      setCriteria((prev) => prev.map((c) => (c.id === id ? (updated as Criterion) : c)));
      setEditingId(null);
    } catch {
      // error handling
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCriterion({ id });
      setCriteria((prev) => prev.filter((c) => c.id !== id));
    } catch {
      // error handling
    }
  };

  if (loading) {
    return (
      <div className="text-center py-4 text-text-muted text-sm">Loading rubric...</div>
    );
  }

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-text">Rubric Criteria</h4>

      {/* Existing Criteria */}
      <div className="space-y-2">
        {criteria.map((criterion) => (
          <div key={criterion.id} className="flex items-center gap-2 bg-surface-alt rounded-lg p-3">
            {editingId === criterion.id ? (
              <>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 px-2 py-1 bg-surface border border-border rounded text-sm text-text"
                />
                <input
                  type="number"
                  value={editMaxScore}
                  onChange={(e) => setEditMaxScore(Number(e.target.value))}
                  min={1}
                  max={10}
                  className="w-16 px-2 py-1 bg-surface border border-border rounded text-sm text-text text-center"
                />
                <button
                  onClick={() => handleUpdate(criterion.id)}
                  className="p-1 text-success hover:bg-success/10 rounded transition-colors"
                >
                  <Save className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="p-1 text-text-muted hover:bg-surface-muted rounded transition-colors text-xs"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <GripVertical className="w-4 h-4 text-text-muted" />
                <span className="flex-1 text-sm text-text">{criterion.title}</span>
                <span className="text-xs text-text-muted">Max: {criterion.maxScore}</span>
                <button
                  onClick={() => {
                    setEditingId(criterion.id);
                    setEditTitle(criterion.title);
                    setEditMaxScore(criterion.maxScore);
                  }}
                  className="p-1 text-text-muted hover:text-primary hover:bg-primary/10 rounded transition-colors text-xs"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(criterion.id)}
                  className="p-1 text-text-muted hover:text-error hover:bg-error/10 rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Add New */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="New criterion..."
          className="flex-1 px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <input
          type="number"
          value={newMaxScore}
          onChange={(e) => setNewMaxScore(Number(e.target.value))}
          min={1}
          max={10}
          className="w-16 px-2 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text text-center"
        />
        <button
          onClick={handleAdd}
          disabled={adding || !newTitle.trim()}
          className="p-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>

      {criteria.length === 0 && (
        <p className="text-xs text-text-muted text-center py-2">
          No rubric criteria defined. Add criteria above.
        </p>
      )}
    </div>
  );
}
