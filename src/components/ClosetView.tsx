"use client";

import { useRef, useState } from "react";
import { api, resizeImage } from "@/lib/client";
import { CATEGORIES, type Category, type Item } from "@/lib/types";
import { ItemCard, ItemThumb } from "./ItemCard";

interface Props {
  items: Item[];
  setItems: React.Dispatch<React.SetStateAction<Item[]>>;
}

interface UploadState {
  total: number;
  done: number;
  errors: string[];
}

export function ClosetView({ items, setItems }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [filter, setFilter] = useState<Category | "all">("all");
  const [editing, setEditing] = useState<Item | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    setUpload({ total: list.length, done: 0, errors: [] });

    // Upload a few at a time so a big batch doesn't hit rate limits.
    const queue = [...list];
    const worker = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        try {
          const small = await resizeImage(file);
          const form = new FormData();
          form.append("file", small);
          const { item } = await api<{ item: Item }>("/api/items", { method: "POST", body: form });
          setItems((prev) => [item, ...prev]);
        } catch (err) {
          const msg = `${file.name}: ${(err as Error).message}`;
          setUpload((u) => u && { ...u, errors: [...u.errors, msg] });
        } finally {
          setUpload((u) => u && { ...u, done: u.done + 1 });
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (fileInput.current) fileInput.current.value = "";
  }

  const shown = filter === "all" ? items : items.filter((i) => i.category === filter);
  const uploading = upload && upload.done < upload.total;

  return (
    <div className="space-y-6">
      {/* Upload area */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center"
      >
        <p className="text-lg font-medium text-stone-800">Add clothes to your closet</p>
        <p className="mt-1 text-sm text-stone-500">
          One item per photo works best. Drop photos here, or pick several at once. The AI tags each one.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          onClick={() => fileInput.current?.click()}
          disabled={!!uploading}
          className="mt-4 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
        >
          {uploading ? `Tagging ${upload.done}/${upload.total}…` : "Choose photos"}
        </button>
        {upload && upload.errors.length > 0 && (
          <ul className="mt-4 space-y-1 text-left text-sm text-red-600">
            {upload.errors.map((e) => (
              <li key={e}>⚠ {e}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(["all", ...CATEGORIES] as const).map((c) => {
          const n = c === "all" ? items.length : items.filter((i) => i.category === c).length;
          return (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`rounded-full px-4 py-1.5 text-sm capitalize ${
                filter === c ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"
              }`}
            >
              {c} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      {/* Grid */}
      {shown.length === 0 ? (
        <p className="py-12 text-center text-stone-500">
          {items.length === 0 ? "Your closet is empty. Upload a few photos to start." : "Nothing in this category yet."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((item) => (
            <ItemCard key={item.id} item={item} onClick={() => setEditing(item)} />
          ))}
        </div>
      )}

      {editing && (
        <EditItemDialog
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
            setEditing(null);
          }}
          onDeleted={(id) => {
            setItems((prev) => prev.filter((i) => i.id !== id));
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function EditItemDialog({
  item,
  onClose,
  onSaved,
  onDeleted,
}: {
  item: Item;
  onClose: () => void;
  onSaved: (i: Item) => void;
  onDeleted: (id: string) => void;
}) {
  const [form, setForm] = useState({
    name: item.name,
    category: item.category,
    subcategory: item.subcategory ?? "",
    colors: item.colors.join(", "),
    pattern: item.pattern ?? "",
    material: item.material ?? "",
    formality: item.formality ?? 2,
    style_tags: item.style_tags.join(", "),
    notes: item.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const { item: updated } = await api<{ item: Item }>(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, colors: split(form.colors), style_tags: split(form.style_tags) }),
      });
      onSaved(updated);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete "${item.name}" from your closet?`)) return;
    setBusy(true);
    try {
      await api(`/api/items/${item.id}`, { method: "DELETE" });
      onDeleted(item.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const field = "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm";
  const text = (key: keyof typeof form, label: string) => (
    <label className="block">
      <span className="text-xs font-medium text-stone-500">{label}</span>
      <input
        className={field}
        value={form[key] as string}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="sm:w-56">
            <ItemThumb item={item} />
          </div>
          <div className="flex-1 space-y-3">
            {text("name", "Name")}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-stone-500">Category</span>
                <select
                  className={field}
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              {text("subcategory", "Type")}
              {text("colors", "Colors (comma separated)")}
              {text("pattern", "Pattern")}
              {text("material", "Material")}
              <label className="block">
                <span className="text-xs font-medium text-stone-500">Formality: {form.formality}/5</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={form.formality}
                  onChange={(e) => setForm({ ...form, formality: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
            {text("style_tags", "Style tags (comma separated)")}
            {text("notes", "Your notes (e.g. \"a bit tight\", \"favorite\")")}
          </div>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex justify-between">
          <button onClick={remove} disabled={busy} className="text-sm text-red-600 hover:underline">
            Delete item
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-full px-5 py-2 text-sm text-stone-600">
              Cancel
            </button>
            <button
              onClick={save}
              disabled={busy}
              className="rounded-full bg-stone-900 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
