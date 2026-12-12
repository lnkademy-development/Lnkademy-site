import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const MOCK_COURSE = {
  id: "course-1",
  title: "Preview Course",
  slug: "preview-course",
  status: "PUBLISHED",
  deletedAt: null,
};

const MOCK_LESSON = {
  id: "lesson-1",
  title: "Preview Lesson",
  type: "TEXT",
  videoUrl: null,
  videoDurationSec: null,
  content: "",
  attachments: [],
};

const MALICIOUS_HTML = [
  "<p>Before</p>",
  "<script>window.__c01Marker = 'script';</script>",
  '<img src=x onerror="window.__c01Marker=\'onerror\'">',
  '<a href="javascript:window.__c01Marker=\'link\'">unsafe link</a>',
  "<p>After</p>",
].join("");

const FORMATTED_HTML =
  '<p>Intro <strong>bold</strong> and <a href="https://example.com">link</a>.</p>' +
  "<ul><li>First item</li><li>Second item</li></ul>";

const mocks = vi.hoisted(() => ({
  courseFindUnique: vi.fn(),
  lessonFindFirst: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    course: { findUnique: mocks.courseFindUnique },
    lesson: { findFirst: mocks.lessonFindFirst },
  },
}));

vi.mock("@/actions/enrollment", () => ({
  requireEnrollment: vi.fn(),
}));

vi.mock("@/lib/services/bunny-stream", () => ({
  bunnyVideoEmbedUrl: vi.fn(() => null),
  signBunnyEmbedUrl: vi.fn(() => null),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("next/link", async () => {
  const ReactModule = await import("react");

  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href?: string;
      children?: React.ReactNode;
      [key: string]: unknown;
    }) => ReactModule.createElement("a", { href, ...props }, children),
  };
});

vi.mock("lucide-react", () => ({
  PlayCircle: () => null,
  FileText: () => null,
  Download: () => null,
  Lock: () => null,
  ArrowLeft: () => null,
}));

import { loadPreviewLesson } from "@/lib/learn-course";
import { sanitize } from "@/lib/sanitize";
import { PreviewPlayer } from "@/components/learning/preview-player";

const componentsDir = path.resolve(process.cwd(), "src/components/learning");
const modalSource = fs.readFileSync(path.join(componentsDir, "preview-lesson-modal.tsx"), "utf8");
const playerSource = fs.readFileSync(path.join(componentsDir, "preview-player.tsx"), "utf8");

function setPreviewFound(lessonOverrides: Partial<typeof MOCK_LESSON> = {}) {
  mocks.courseFindUnique.mockResolvedValue(MOCK_COURSE);
  mocks.lessonFindFirst.mockResolvedValue({ ...MOCK_LESSON, ...lessonOverrides });
}

function expectDangerousHtmlRemoved(html: string) {
  expect(html).not.toContain("<script");
  expect(html).not.toContain("onerror");
  expect(html).not.toContain("javascript:");
  expect(html).not.toContain("__c01Marker");
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.courseFindUnique.mockResolvedValue(MOCK_COURSE);
  mocks.lessonFindFirst.mockResolvedValue(MOCK_LESSON);
});

describe("C-01 preview content sanitization", () => {
  it("removes script tags, event handlers, and dangerous URLs while preserving rich text", () => {
    const cleaned = sanitize(MALICIOUS_HTML);

    expectDangerousHtmlRemoved(cleaned);
    expect(cleaned).toContain("<p>Before</p>");
    expect(cleaned).toContain("<p>After</p>");
    expect(cleaned).toContain("unsafe link");
    expect(cleaned).toContain('<img src="x">');

    const formatted = sanitize(FORMATTED_HTML);

    expect(formatted).toContain("<p>");
    expect(formatted).toContain("<strong>bold</strong>");
    expect(formatted).toContain('<a href="https://example.com">link</a>');
    expect(formatted).toContain("<ul>");
    expect(formatted).toContain("<li>First item</li>");
  });

  it("returns sanitized preview content from loadPreviewLesson when the database holds malicious HTML", async () => {
    setPreviewFound({ content: MALICIOUS_HTML });

    const result = await loadPreviewLesson(MOCK_COURSE.slug, MOCK_LESSON.id);

    expectDangerousHtmlRemoved(result.lesson.content ?? "");
    expect(result.lesson.content).toContain("<p>Before</p>");
    expect(result.lesson.content).toContain("<p>After</p>");
    expect(result.lesson.content).toContain('<img src="x">');
    expect(result.courseSlug).toBe(MOCK_COURSE.slug);
    expect(mocks.lessonFindFirst).toHaveBeenCalledWith({
      where: {
        id: MOCK_LESSON.id,
        isPreview: true,
        module: { courseId: MOCK_COURSE.id },
      },
      select: {
        id: true,
        title: true,
        type: true,
        videoUrl: true,
        videoDurationSec: true,
        content: true,
        attachments: {
          select: { id: true, fileName: true, fileUrl: true, fileSize: true, description: true },
        },
      },
    });
  });

  it("preserves legitimate formatting in content returned by loadPreviewLesson", async () => {
    setPreviewFound({ content: FORMATTED_HTML });

    const result = await loadPreviewLesson(MOCK_COURSE.slug, MOCK_LESSON.id);

    expect(result.lesson.content).toContain("<strong>bold</strong>");
    expect(result.lesson.content).toContain('<a href="https://example.com">link</a>');
    expect(result.lesson.content).toContain("<li>Second item</li>");
  });

  it("still rejects unpublished courses and non-preview lessons", async () => {
    mocks.courseFindUnique.mockResolvedValue({ ...MOCK_COURSE, status: "DRAFT" });
    await expect(loadPreviewLesson(MOCK_COURSE.slug, MOCK_LESSON.id)).rejects.toThrow(
      "COURSE_NOT_AVAILABLE"
    );
    expect(mocks.lessonFindFirst).not.toHaveBeenCalled();

    mocks.courseFindUnique.mockResolvedValue(MOCK_COURSE);
    mocks.lessonFindFirst.mockResolvedValue(null);
    await expect(loadPreviewLesson(MOCK_COURSE.slug, MOCK_LESSON.id)).rejects.toThrow(
      "LESSON_NOT_PREVIEW"
    );
  });

  it("renders sanitized content in PreviewPlayer", () => {
    const markup = renderToStaticMarkup(
      React.createElement(PreviewPlayer, {
        courseTitle: MOCK_COURSE.title,
        courseSlug: MOCK_COURSE.slug,
        lesson: {
          ...MOCK_LESSON,
          content: MALICIOUS_HTML,
        },
      })
    );

    expectDangerousHtmlRemoved(markup);
    expect(markup).toContain("<p>Before</p>");
    expect(markup).toContain("<p>After</p>");
    expect(markup).toContain('src="x"');
  });

  it("keeps the modal and player HTML sinks wrapped in sanitize()", () => {
    expect(modalSource).toMatch(
      /dangerouslySetInnerHTML=\{\{\s*__html:\s*sanitize\(data\.lesson\.content\)\s*\}\}/
    );
    expect(playerSource).toMatch(
      /dangerouslySetInnerHTML=\{\{\s*__html:\s*sanitize\(lesson\.content\)\s*\}\}/
    );
  });
});
