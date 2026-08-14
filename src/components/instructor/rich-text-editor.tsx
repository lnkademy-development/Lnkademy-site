"use client";

import { useCallback, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link2,
  Code2,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

/**
 * Lightweight sanitized-rich-text editor used by the lesson authoring wizard.
 * Produces HTML that must be run through `sanitize()` before saving — the
 * student player renders lesson content through the same sanitizer. Kept
 * dependency-free (contentEditable + execCommand) to match this project's
 * no-new-dependency convention.
 */
export function RichTextEditor({ value, onChange, placeholder, minHeight = 220 }: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const [isEmpty, setIsEmpty] = useState(true);

  const syncFromExternal = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.innerHTML !== value) {
      el.innerHTML = value;
      setIsEmpty(!el.textContent || !el.textContent.trim());
    }
  }, [value]);

  const ensureInitialized = () => {
    if (!initialized.current) {
      initialized.current = true;
      syncFromExternal();
    }
  };

  const exec = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    flush();
  };

  const flush = () => {
    const el = ref.current;
    if (!el) return;
    onChange(el.innerHTML);
    setIsEmpty(!el.textContent || !el.textContent.trim());
  };

  const addLink = () => {
    const url = window.prompt("URL", "https://");
    if (url) exec("createLink", url);
  };

  const btn =
    "p-1.5 rounded-md text-text-muted hover:text-text hover:bg-surface transition-colors";

  return (
    <div className="border border-border rounded-lg bg-surface overflow-hidden">
      <div
        className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-border bg-surface-muted"
        onMouseDown={(e) => e.preventDefault()}
      >
        <button type="button" className={btn} onClick={() => exec("bold")} title="Bold">
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("italic")} title="Italic">
          <Italic className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("underline")} title="Underline">
          <Underline className="w-4 h-4" />
        </button>
        <span className="w-px h-4 bg-border mx-1" />
        <button type="button" className={btn} onClick={() => exec("formatBlock", "h2")} title="Heading">
          <Heading2 className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("formatBlock", "h3")} title="Subheading">
          <Heading3 className="w-4 h-4" />
        </button>
        <span className="w-px h-4 bg-border mx-1" />
        <button type="button" className={btn} onClick={() => exec("insertUnorderedList")} title="Bullet list">
          <List className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("insertOrderedList")} title="Numbered list">
          <ListOrdered className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("formatBlock", "blockquote")} title="Quote">
          <Quote className="w-4 h-4" />
        </button>
        <span className="w-px h-4 bg-border mx-1" />
        <button type="button" className={btn} onClick={addLink} title="Link">
          <Link2 className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => exec("formatBlock", "pre")} title="Code block">
          <Code2 className="w-4 h-4" />
        </button>
      </div>
      <div className="relative">
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          onFocus={ensureInitialized}
          onBlur={ensureInitialized}
          onInput={flush}
          className="prose prose-slate max-w-none p-4 text-text text-sm outline-none overflow-y-auto"
          style={{ minHeight, maxHeight: 480 }}
        />
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute top-4 left-4 text-sm text-text-muted">
            {placeholder}
          </div>
        )}
      </div>
    </div>
  );
}
