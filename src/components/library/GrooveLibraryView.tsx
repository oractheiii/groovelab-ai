"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  FolderHeart,
  FolderPlus,
  HardDriveDownload,
  HardDriveUpload,
  Play,
  Plus,
  Search,
  Sliders,
  Star,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { GENRE_CATALOG, COMMON_TIME_SIGNATURES } from "@/lib/music/constants";
import { formatTimeSignature } from "@/lib/music/timing";
import { exportGrooveToMidi, importMidiToGroove } from "@/lib/midi/midiEngine";
import { downloadMidiBytes } from "../layout/StudioHeader";
import { studioDb, StudioBackupPayload } from "@/lib/storage/indexedDb";

export function GrooveLibraryView() {
  const {
    groove: activeGroove,
    savedGrooves,
    collections,
    saveActiveGrooveToLibrary,
    saveGrooveToLibrary,
    deleteGrooveFromLibrary,
    toggleFavoriteGroove,
    renameLibraryGroove,
    updateLibraryGrooveTags,
    assignGrooveCollection,
    createCollection,
    deleteCollection,
    refreshLibrary,
    setGroove,
    setActiveTab,
    auditionGroove,
    activeMidiProfile,
    notify,
  } = useStudio();

  const [query, setQuery] = useState("");
  const [genreFilter, setGenreFilter] = useState("all");
  const [tsFilter, setTsFilter] = useState("all");
  const [minBpm, setMinBpm] = useState<string>("");
  const [maxBpm, setMaxBpm] = useState<string>("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeCollectionId, setActiveCollectionId] = useState<string | "all">("all");

  const [newCollectionName, setNewCollectionName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [tagDraftById, setTagDraftById] = useState<Record<string, string>>({});

  const midiInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const filteredGrooves = useMemo(() => {
    return savedGrooves.filter((g) => {
      if (favoritesOnly && !g.favorite) return false;
      if (activeCollectionId !== "all" && g.collectionId !== activeCollectionId) return false;
      if (genreFilter !== "all" && g.genre !== genreFilter) return false;
      if (tsFilter !== "all" && formatTimeSignature(g.timeSignature) !== tsFilter) return false;
      if (minBpm && g.bpm < Number(minBpm)) return false;
      if (maxBpm && g.bpm > Number(maxBpm)) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${g.name} ${g.genre} ${g.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeCollectionId,
    favoritesOnly,
    genreFilter,
    maxBpm,
    minBpm,
    query,
    savedGrooves,
    tsFilter,
  ]);

  const handleImportMidiToLibrary = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const imported = importMidiToGroove(
        buf,
        activeMidiProfile,
        file.name.replace(/\.mid(i)?$/i, "")
      );
      await saveGrooveToLibrary(imported.groove);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to import MIDI.", "error");
    } finally {
      if (midiInputRef.current) midiInputRef.current.value = "";
    }
  };

  const handleExportBackup = async () => {
    try {
      const payload = await studioDb.exportProjectBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `groovelab-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(
        `Exported backup (${payload.grooves.length} grooves, ${payload.arrangements.length} songs, ${payload.customMidiMaps.length} maps).`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Backup export failed.", "error");
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioBackupPayload;
      const stats = await studioDb.importProjectBackup(parsed);
      await refreshLibrary();
      notify(
        `Restored backup: ${stats.groovesImported} grooves, ${stats.collectionsImported} collections, ${stats.arrangementsImported} songs.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid backup JSON.", "error");
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = "";
    }
  };

  const handleAddTag = async (grooveId: string, existingTags: string[]) => {
    const raw = (tagDraftById[grooveId] || "").trim().toLowerCase();
    if (!raw || existingTags.includes(raw)) return;
    await updateLibraryGrooveTags(grooveId, [...existingTags, raw]);
    setTagDraftById((p) => ({ ...p, [grooveId]: "" }));
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Sidebar: Collections & Backup */}
      <div className="space-y-4 lg:col-span-3">
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <FolderHeart className="h-4 w-4 text-purple-400" />
            Collections
          </h3>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setActiveCollectionId("all");
                setFavoritesOnly(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium ${
                activeCollectionId === "all" && !favoritesOnly
                  ? "bg-purple-600/25 text-purple-200 ring-1 ring-purple-500/40"
                  : "text-slate-300 hover:bg-[#1a1e2c]"
              }`}
            >
              <span>All Saved Grooves</span>
              <span className="font-mono-studio text-[10px]">{savedGrooves.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCollectionId("all");
                setFavoritesOnly(true);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium ${
                favoritesOnly
                  ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40"
                  : "text-slate-300 hover:bg-[#1a1e2c]"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 text-amber-400" /> Favorites
              </span>
              <span className="font-mono-studio text-[10px]">
                {savedGrooves.filter((g) => g.favorite).length}
              </span>
            </button>

            {collections.map((c) => (
              <div key={c.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCollectionId(c.id);
                    setFavoritesOnly(false);
                  }}
                  className={`flex flex-1 items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                    activeCollectionId === c.id
                      ? "bg-purple-600/25 text-purple-200 ring-1 ring-purple-500/40"
                      : "text-slate-300 hover:bg-[#1a1e2c]"
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  <span className="font-mono-studio text-[10px]">
                    {savedGrooves.filter((g) => g.collectionId === c.id).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteCollection(c.id)}
                  title="Delete collection"
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-1.5">
            <input
              type="text"
              placeholder="New collection…"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              className="flex-1 rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCollectionName.trim()) return;
                createCollection(newCollectionName);
                setNewCollectionName("");
              }}
              className="rounded-lg bg-purple-600 px-2.5 py-1.5 text-white hover:bg-purple-500"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* IndexedDB Project Backup & Restore */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Local IndexedDB Backups
          </h3>
          <p className="text-[11px] text-slate-400">
            Export all saved grooves, collections, songs, and custom SD3 MIDI maps as a portable
            JSON backup.
          </p>
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1c2130] py-2 text-xs font-medium text-slate-200 ring-1 ring-[#2f364e] hover:bg-[#252c40]"
          >
            <HardDriveDownload className="h-3.5 w-3.5 text-emerald-400" />
            Export Project Backup (.json)
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportBackup}
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1c2130] py-2 text-xs font-medium text-slate-200 ring-1 ring-[#2f364e] hover:bg-[#252c40]"
          >
            <HardDriveUpload className="h-3.5 w-3.5 text-sky-400" />
            Restore Backup (.json)
          </button>
        </div>
      </div>

      {/* Main Library Search & Cards */}
      <div className="space-y-4 lg:col-span-9">
        {/* Top Action & Filter Bar */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Groove Library (IndexedDB)</h2>
              <p className="text-xs text-slate-400">
                Save, tag, filter, and organize your personal drum grooves locally in your browser.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveActiveGrooveToLibrary()}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Save Current Studio Groove
              </button>
              <input
                ref={midiInputRef}
                type="file"
                accept=".mid,.midi"
                className="hidden"
                onChange={handleImportMidiToLibrary}
              />
              <button
                type="button"
                onClick={() => midiInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg bg-[#1c2130] px-3 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-[#2f364e] hover:bg-[#252c40]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import .mid to Library
              </button>
            </div>
          </div>

          {/* Search Filters: Query, Genre, Time Signature, Min/Max BPM */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, tag, or genre…"
                className="w-full rounded-lg bg-[#0c0e14] py-1.5 pr-3 pl-8 text-xs text-white outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
              />
            </div>

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200 outline-none ring-1 ring-[#2a2f42]"
            >
              <option value="all">All Genres</option>
              {GENRE_CATALOG.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
              <option value="imported">Imported MIDI</option>
              <option value="academy">Academy</option>
            </select>

            <select
              value={tsFilter}
              onChange={(e) => setTsFilter(e.target.value)}
              className="rounded-lg bg-[#0c0e14] px-2.5 py-1.5 font-mono-studio text-xs text-slate-200 outline-none ring-1 ring-[#2a2f42]"
            >
              <option value="all">All Meters</option>
              {COMMON_TIME_SIGNATURES.map((ts) => (
                <option key={ts.label} value={ts.label}>
                  {ts.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <input
                type="number"
                placeholder="Min BPM"
                value={minBpm}
                onChange={(e) => setMinBpm(e.target.value)}
                className="w-1/2 rounded-lg bg-[#0c0e14] px-2 py-1.5 font-mono-studio text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              />
              <input
                type="number"
                placeholder="Max BPM"
                value={maxBpm}
                onChange={(e) => setMaxBpm(e.target.value)}
                className="w-1/2 rounded-lg bg-[#0c0e14] px-2 py-1.5 font-mono-studio text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              />
            </div>
          </div>
        </div>

        {/* Saved Grooves List */}
        {filteredGrooves.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#2c3144] bg-[#12151f] px-6 py-14 text-center">
            <FolderHeart className="mx-auto mb-3 h-8 w-8 text-purple-400/60" />
            <p className="text-sm font-medium text-slate-200">
              {savedGrooves.length === 0
                ? "Your Groove Library is empty"
                : "No grooves match your current filters"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Click{" "}
              <strong className="text-emerald-300">Save Current Studio Groove</strong> or import a{" "}
              <code>.mid</code> file to start building your personal SD3 groove vault (current studio:{" "}
              {activeGroove.name}).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredGrooves.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-[#272c3f] bg-[#141721] p-3.5 transition hover:border-purple-500/45"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {editingId === g.id ? (
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              renameLibraryGroove(g.id, editingName);
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 rounded bg-[#0b0d14] px-2 py-1 text-xs text-white ring-1 ring-purple-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            renameLibraryGroove(g.id, editingName);
                            setEditingId(null);
                          }}
                          className="rounded bg-purple-600 px-2 text-[11px] text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(g.id);
                          setEditingName(g.name);
                        }}
                        title="Click to rename"
                        className="truncate text-left text-sm font-bold text-white hover:text-purple-300"
                      >
                        {g.name}
                      </button>
                    )}
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-studio text-[11px] text-slate-400">
                      <span className="text-emerald-300">{Math.round(g.bpm)} BPM</span>
                      <span className="text-sky-300">{formatTimeSignature(g.timeSignature)}</span>
                      <span>{g.bars} bars</span>
                      <span>{g.notes.length} hits</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavoriteGroove(g.id)}
                    title="Favorite"
                    className={`rounded p-1.5 transition ${
                      g.favorite ? "text-amber-400" : "text-slate-500 hover:text-amber-300"
                    }`}
                  >
                    <Star className={`h-4 w-4 ${g.favorite ? "fill-current" : ""}`} />
                  </button>
                </div>

                {/* Tags & Collection Assignment */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {g.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#1b2030] px-2 py-0.5 text-[10px] text-purple-200"
                    >
                      <Tag className="h-2.5 w-2.5" />
                      {tag}
                    </span>
                  ))}
                  <input
                    type="text"
                    placeholder="+tag"
                    value={tagDraftById[g.id] || ""}
                    onChange={(e) =>
                      setTagDraftById((p) => ({ ...p, [g.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddTag(g.id, g.tags);
                    }}
                    className="w-16 rounded-full bg-[#0c0e14] px-2 py-0.5 text-[10px] text-slate-200 outline-none ring-1 ring-[#2a2f42]"
                  />
                  <select
                    aria-label="Assign Collection"
                    value={g.collectionId ?? ""}
                    onChange={(e) =>
                      assignGrooveCollection(g.id, e.target.value || null)
                    }
                    className="ml-auto rounded bg-[#0c0e14] px-2 py-0.5 text-[10px] text-slate-300 ring-1 ring-[#262b3b]"
                  >
                    <option value="">No Collection</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action Row */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#232737] pt-2.5">
                  <button
                    type="button"
                    onClick={() => auditionGroove(g)}
                    className="flex items-center gap-1 rounded-lg bg-[#1c2130] px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-[#252c40]"
                  >
                    <Play className="h-3 w-3 fill-current" /> Play
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGroove(g, true);
                      setActiveTab("studio");
                      notify(`Loaded "${g.name}" into Drum Studio.`, "success");
                    }}
                    className="flex items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-purple-500"
                  >
                    <Sliders className="h-3 w-3" /> Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const exp = exportGrooveToMidi(g, activeMidiProfile);
                      downloadMidiBytes(exp.bytes, exp.fileName);
                      notify(`Exported "${exp.fileName}".`, "success");
                    }}
                    className="flex items-center gap-1 rounded-lg bg-[#1c2130] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-[#252c40]"
                  >
                    <Download className="h-3 w-3" /> .mid
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteGrooveFromLibrary(g.id)}
                    className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
