import { useEffect, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ISLAND_NOTE_RESULT_EVENT, sendIslandAction } from "../api";
import { useIslandData } from "../data";
import { useStored } from "../hooks";
import type { IslandNoteResult } from "../types";

const REPLY_TIMEOUT_MS = 5000;

const splitTags = (raw: string) => raw.split(/[,\s]+/).map((t) => t.replace(/^#/, "")).filter(Boolean);

async function saveNote(file: string, tags: string[], text: string): Promise<IslandNoteResult> {
  const requestId = crypto.randomUUID();
  const fail = (error: string): IslandNoteResult => ({ requestId, ok: false, path: null, error });
  let settle!: (result: IslandNoteResult) => void;
  const reply = new Promise<IslandNoteResult>((resolve) => {
    settle = resolve;
  });
  let stop = () => {};
  let timer: number | undefined;
  try {
    const { listen } = await import("@tauri-apps/api/event");
    stop = await listen<IslandNoteResult>(ISLAND_NOTE_RESULT_EVENT, (e) => {
      if (e.payload.requestId === requestId) settle(e.payload);
    });
    timer = window.setTimeout(() => settle(fail("The main window did not answer")), REPLY_TIMEOUT_MS);
    await sendIslandAction({ type: "note", requestId, file, tags, text });
    return await reply;
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Could not send the note");
  } finally {
    window.clearTimeout(timer);
    stop();
  }
}

export function NotesTab() {
  const { snapshot } = useIslandData();
  const [file, setFile] = useStored("island.noteFile", "");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const ready = snapshot?.vaultReady === true;
  useEffect(() => void sendIslandAction({ type: "note-tags" }).catch(() => undefined), []);
  const draftTag = tagDraft.replace(/^#/, "").toLowerCase();
  const suggestions = (snapshot?.noteTags ?? [])
    .filter((t) => !tags.some((chosen) => chosen.toLowerCase() === t.toLowerCase()) && (!draftTag || t.toLowerCase().includes(draftTag)))
    .slice(0, 8);
  const addTags = (raw: string) => {
    const next = splitTags(raw);
    if (next.length) setTags((current) => [...new Set([...current, ...next])]);
    setTagDraft("");
    return next;
  };

  const submit = async () => {
    if (!ready || busy || !text.trim()) return;
    const allTags = [...new Set([...tags, ...splitTags(tagDraft)])];
    setBusy(true);
    setStatus(null);
    const result = await saveNote(file, allTags, text);
    setBusy(false);
    if (result.ok) {
      setText("");
      setTags([]);
      setTagDraft("");
      setStatus({ ok: true, text: `Saved to ${result.path}` });
    } else {
      setStatus({ ok: false, text: result.error ?? "Could not save the note" });
    }
  };

  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "," || e.key === " " || e.key === "Enter") {
      e.preventDefault();
      addTags(tagDraft);
    } else if (e.key === "Backspace" && !tagDraft && tags.length) {
      setTags(tags.slice(0, -1));
    }
  };

  const onTextKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submit();
    }
  };

  return (
      <div className="flex h-full min-w-0 flex-col gap-2 p-1 text-xs text-white">
        {!ready && <p className="island-enter text-amber-300">{snapshot ? "Set up a vault in the main window to save notes." : "Waiting for the app..."}</p>}

        <div className="space-y-1">
          <label htmlFor="island-note-file" className="text-white/70">
            File name
          </label>
          <Input
            id="island-note-file"
            value={file}
            onChange={(e) => setFile(e.target.value)}
            placeholder="Inbox or Ideas/Later"
            disabled={!ready}
            className="h-8 bg-white/5 text-xs md:text-xs"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="island-note-tags" className="text-white/70">
            Tags
          </label>
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-input bg-white/5 px-2 py-1">
            {tags.map((tag) => (
              <span key={tag} className="island-enter flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5">
                #{tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => setTags(tags.filter((t) => t !== tag))}
                  className="rounded-full outline-none hover:text-red-300 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              id="island-note-tags"
              value={tagDraft}
              onChange={(e) => (/[,\s]$/.test(e.target.value) ? addTags(e.target.value) : setTagDraft(e.target.value))}
              onKeyDown={onTagKey}
              onBlur={() => addTags(tagDraft)}
              placeholder={tags.length ? "" : "idea, work"}
              disabled={!ready}
              className="min-w-16 flex-1 bg-transparent py-0.5 outline-none placeholder:text-white/40"
            />
          </div>
          {suggestions.length > 0 && (
            <div className="island-enter flex flex-wrap gap-1" aria-label="Suggested tags">
              {suggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  disabled={!ready}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => addTags(tag)}
                  className="rounded-full bg-white/5 px-2 py-0.5 text-white/60 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-1">
          <label htmlFor="island-note-text" className="text-white/70">
            Note
          </label>
          <Textarea
            id="island-note-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onTextKey}
            disabled={!ready}
            placeholder="Write something (Ctrl+Enter to save)"
            className="min-h-[56px] flex-1 resize-none bg-white/5 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => void submit()} disabled={!ready || busy || !text.trim()}>
            {busy ? "Saving..." : "Save"}
          </Button>
          {status && (
            <span key={status.text} role="status" className={status.ok ? "island-enter min-w-0 truncate text-emerald-400" : "island-enter min-w-0 truncate text-red-400"} title={status.text}>
              {status.text}
            </span>
          )}
        </div>
      </div>
  );
}
