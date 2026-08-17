"use client";

import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { GripVertical, Save, RefreshCw } from "lucide-react";
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from "@hello-pangea/dnd";

type CatalogItem = {
  id: string;
  title: string;
  slug: string;
  type: "course" | "diploma";
  thumbnailUrl: string | null;
  enrolledCount?: number;
  totalEnrolled?: number;
  displayOrder: number | null;
};

interface CatalogOrderClientProps {
  courses: CatalogItem[];
  diplomas: CatalogItem[];
}

export function CatalogOrderClient({ courses: initialCourses, diplomas: initialDiplomas }: CatalogOrderClientProps) {
  const t = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [courses, setCourses] = useState<CatalogItem[]>(initialCourses);
  const [diplomas, setDiplomas] = useState<CatalogItem[]>(initialDiplomas);
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleDragEnd = useCallback(
    (result: DropResult, type: "course" | "diploma") => {
      if (!result.destination) return;

      const setter = type === "course" ? setCourses : setDiplomas;
      setter((prev) => {
        const items = [...prev];
        const [removed] = items.splice(result.source.index, 1);
        items.splice(result.destination!.index, 0, removed);
        return items.map((item, index) => ({ ...item, displayOrder: index + 1 }));
      });
      setHasChanges(true);
    },
    []
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const allItems = [
        ...courses.map((c) => ({ id: c.id, type: c.type, displayOrder: c.displayOrder })),
        ...diplomas.map((d) => ({ id: d.id, type: d.type, displayOrder: d.displayOrder })),
      ];

      const response = await fetch("/api/admin/catalog-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: allItems }),
      });

      if (!response.ok) {
        throw new Error("Failed to save");
      }

      setHasChanges(false);
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      console.error("Failed to save catalog order:", error);
    } finally {
      setSaving(false);
    }
  }, [courses, diplomas, router]);

  const handleReset = useCallback(() => {
    setCourses(initialCourses);
    setDiplomas(initialDiplomas);
    setHasChanges(false);
  }, [initialCourses, initialDiplomas]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-text">{t('admin.catalogOrder.title', { defaultValue: 'Catalog Display Order' })}</h2>
          <p className="text-sm text-text-muted mt-1">
            {t('admin.catalogOrder.subtitle', { defaultValue: 'Drag and drop to reorder courses and diplomas in the catalog' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {hasChanges && (
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-text-muted hover:text-text border border-border rounded-lg hover:bg-surface-muted transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {t('common.reset', { defaultValue: 'Reset' })}
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? t('common.saving', { defaultValue: 'Saving...' }) : t('common.save', { defaultValue: 'Save' })}
          </button>
        </div>
      </div>

      {/* Courses Section */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <h3 className="text-md font-medium text-text mb-3">
          {t('admin.catalogOrder.courses', { defaultValue: 'Courses' })}
          <span className="text-text-muted ml-2">({courses.length})</span>
        </h3>
        <DragDropContext
          onDragEnd={(result) => handleDragEnd(result, "course")}
        >
          <Droppable droppableId="courses">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="space-y-2"
              >
                {courses.map((course, index) => (
                  <Draggable key={course.id} draggableId={course.id} index={index}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={`flex items-center gap-3 p-3 bg-surface-alt border border-border rounded-lg transition-colors ${
                          snapshot.isDragging ? "shadow-lg border-primary/50" : ""
                        }`}
                      >
                        <div
                          {...provided.dragHandleProps}
                          className="text-text-muted hover:text-text cursor-grab"
                        >
                          <GripVertical className="w-5 h-5" />
                        </div>
                        {course.thumbnailUrl ? (
                          <img
                            src={course.thumbnailUrl}
                            alt={course.title}
                            className="w-12 h-8 object-cover rounded"
                          />
                        ) : (
                          <div className="w-12 h-8 bg-surface-muted rounded flex items-center justify-center">
                            <span className="text-xs text-text-muted">No img</span>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">
                            {course.title}
                          </p>
                          <p className="text-xs text-text-muted">
                            {course.enrolledCount?.toLocaleString() ?? 0} enrolled
                          </p>
                        </div>
                        <span className="text-xs text-text-muted">
                          #{index + 1}
                        </span>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>

      {/* Diplomas Section */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <h3 className="text-md font-medium text-text mb-3">
          {t('admin.catalogOrder.diplomas', { defaultValue: 'Diplomas' })}
          <span className="text-text-muted ml-2">({diplomas.length})</span>
        </h3>
        <DragDropContext
          onDragEnd={(result) => handleDragEnd(result, "diploma")}
        >
          <Droppable droppableId="diplomas">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="space-y-2"
              >
                {diplomas.map((diploma, index) => (
                  <Draggable key={diploma.id} draggableId={diploma.id} index={index}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={`flex items-center gap-3 p-3 bg-surface-alt border border-border rounded-lg transition-colors ${
                          snapshot.isDragging ? "shadow-lg border-primary/50" : ""
                        }`}
                      >
                        <div
                          {...provided.dragHandleProps}
                          className="text-text-muted hover:text-text cursor-grab"
                        >
                          <GripVertical className="w-5 h-5" />
                        </div>
                        {diploma.thumbnailUrl ? (
                          <img
                            src={diploma.thumbnailUrl}
                            alt={diploma.title}
                            className="w-12 h-8 object-cover rounded"
                          />
                        ) : (
                          <div className="w-12 h-8 bg-surface-muted rounded flex items-center justify-center">
                            <span className="text-xs text-text-muted">No img</span>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">
                            {diploma.title}
                          </p>
                          <p className="text-xs text-text-muted">
                            {diploma.totalEnrolled?.toLocaleString() ?? 0} enrolled
                          </p>
                        </div>
                        <span className="text-xs text-text-muted">
                          #{index + 1}
                        </span>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>
    </div>
  );
}
