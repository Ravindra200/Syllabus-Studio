
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BookOpen,
  CalendarDays,
  Download,
  FileText,
  LayoutDashboard,
  Library,
  NotebookPen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  SquarePen,
  Trash2,
} from "lucide-react";

const API = "http://127.0.0.1:8000/api";

interface UploadResult {
  filename: string;
  file_type: string;
  extracted_text: string;
}

interface Topic {
  id?: number;
  title: string;
}

interface Unit {
  title: string;
  topics: Topic[];
}

interface SavedSyllabus {
  id: number;
  filename: string;
  file_type: string;
  created_at: string;
}

interface GeneratedMaterial {
  id: number | null;
  topic_id?: number;
  content_type: string;
  generated_content: string;
  created_at?: string;
}

type Page = "dashboard" | "syllabuses" | "workspace" | "notes" | "settings";

const modes = [
  { value: "detailed_notes", label: "Detailed Notes", icon: "▤" },
  { value: "5_mark", label: "5-Mark Answer", icon: "5" },
  { value: "8_mark", label: "8-Mark Answer", icon: "8" },
  { value: "15_mark", label: "15-Mark Answer", icon: "15" },
  { value: "important_questions", label: "Important Questions", icon: "?" },
  { value: "mcqs", label: "MCQs", icon: "✓" },
];

function App() {
  const [page, setPage] = useState<Page>("dashboard");

  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [currentSyllabusId, setCurrentSyllabusId] =
    useState<number | null>(null);

  const [savedSyllabuses, setSavedSyllabuses] =
    useState<SavedSyllabus[]>([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [savingMaterialKey, setSavingMaterialKey] = useState<string | null>(null);
  const [deletingMaterialId, setDeletingMaterialId] = useState<number | null>(null);

  const [generatedMaterials, setGeneratedMaterials] =
    useState<Record<string, GeneratedMaterial[]>>({});

  const [contentType, setContentType] = useState("detailed_notes");
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [unitCursor, setUnitCursor] = useState(0);

  async function fetchSavedSyllabuses() {
    setLoadingSaved(true);
    try {
      const response = await fetch(`${API}/syllabuses`);
      const data = await response.json();
      if (!response.ok) throw new Error("Could not load saved syllabuses.");
      setSavedSyllabuses(data.syllabuses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Loading failed.");
    } finally {
      setLoadingSaved(false);
    }
  }

  useEffect(() => {
    fetchSavedSyllabuses();
  }, []);

  useEffect(() => {
    if (units.length === 0) {
      if (selectedKey !== null) setSelectedKey(null);
      return;
    }

    const [unitIndex, topicIndex] = (selectedKey ?? "").split("-").map(Number);
    const stillValid = Boolean(units[unitIndex]?.topics[topicIndex]);
    if (stillValid) return;

    const nextUnit = units.findIndex((unit) => unit.topics.length > 0);
    setSelectedKey(nextUnit >= 0 ? `${nextUnit}-0` : null);
  }, [units, selectedKey]);

  async function loadMaterialsForUnits(syllabusUnits: Unit[]) {
    const materialsMap: Record<string, GeneratedMaterial[]> = {};

    for (let unitIndex = 0; unitIndex < syllabusUnits.length; unitIndex++) {
      const unit = syllabusUnits[unitIndex];

      for (let topicIndex = 0; topicIndex < unit.topics.length; topicIndex++) {
        const topic = unit.topics[topicIndex];
        if (!topic.id) continue;

        const response = await fetch(
          `${API}/topics/${topic.id}/generated-materials`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Could not retrieve saved study materials.");
        }

        materialsMap[`${unitIndex}-${topicIndex}`] = data.materials || [];
      }
    }

    setGeneratedMaterials(materialsMap);
  }

  async function openSyllabus(id: number) {
    setLoading(true);
    setError("");
    setSaveMessage("");
    setGeneratedMaterials({});

    try {
      const response = await fetch(`${API}/syllabuses/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not open syllabus.");

      const syllabusUnits: Unit[] = data.units.map(
        (unit: { title: string; topics: Topic[] }) => ({
          title: unit.title,
          topics: unit.topics,
        })
      );

      setUpload({
        filename: data.filename,
        file_type: data.file_type,
        extracted_text: data.extracted_text,
      });

      setCurrentSyllabusId(data.id);
      setUnits(syllabusUnits);
      setFile(null);

      await loadMaterialsForUnits(syllabusUnits);
      setSaveMessage(`Opened: ${data.filename}`);
      setPage("workspace");
      setMobileMenu(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open syllabus.");
    } finally {
      setLoading(false);
    }
  }

  async function deleteSyllabus(id: number) {
    if (!window.confirm(
      "Delete this syllabus? Its units, topics and saved materials will also be permanently deleted."
    )) return;

    setDeletingId(id);
    setError("");
    setSaveMessage("");

    try {
      const response = await fetch(`${API}/syllabuses/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.detail || "Could not delete syllabus.");

      if (currentSyllabusId === id) {
        setCurrentSyllabusId(null);
        setUpload(null);
        setUnits([]);
        setFile(null);
        setGeneratedMaterials({});
      }

      setSaveMessage("Syllabus deleted successfully.");
      await fetchSavedSyllabuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
    } finally {
      setDeletingId(null);
    }
  }

  async function uploadAndAnalyze() {
    if (!file) {
      setError("Please select a PDF or DOCX file.");
      return;
    }

    setLoading(true);
    setError("");
    setSaveMessage("");
    setUpload(null);
    setUnits([]);
    setGeneratedMaterials({});
    setCurrentSyllabusId(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadResponse = await fetch(`${API}/syllabus/upload`, {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadResponse.json();

      if (!uploadResponse.ok) {
        throw new Error(uploadData.detail || "File upload failed.");
      }

      setUpload(uploadData);

      const analyzeResponse = await fetch(`${API}/syllabus/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: uploadData.extracted_text }),
      });
      const analyzeData = await analyzeResponse.json();

      if (!analyzeResponse.ok || analyzeData.error) {
        throw new Error(analyzeData.error || "Syllabus analysis failed.");
      }

      setUnits(
        (analyzeData.units || []).map(
          (unit: { title: string; topics: string[] }) => ({
            title: unit.title,
            topics: unit.topics.map((topic) => ({ title: topic })),
          })
        )
      );

      if (!analyzeData.units?.length) {
        setError("No units were detected. Check the syllabus format.");
      } else {
        setPage("workspace");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function saveSyllabus() {
    if (!upload || units.length === 0) {
      setSaveMessage("Upload and analyze a syllabus first.");
      return;
    }

    setSaving(true);
    setSaveMessage("");
    setError("");

    try {
      const isUpdating = currentSyllabusId !== null;
      const url = isUpdating
        ? `${API}/syllabuses/${currentSyllabusId}`
        : `${API}/syllabus/save`;

      const response = await fetch(url, {
        method: isUpdating ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: upload.filename,
          file_type: upload.file_type,
          extracted_text: upload.extracted_text,
          units: units.map((unit) => ({
            title: unit.title,
            topics: unit.topics.map((topic) => topic.title),
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save syllabus.");

      const syllabusId = isUpdating ? currentSyllabusId : data.syllabus_id;
      if (!syllabusId) throw new Error("Syllabus ID was not returned.");

      const detailsResponse = await fetch(`${API}/syllabuses/${syllabusId}`);
      const detailsData = await detailsResponse.json();

      if (!detailsResponse.ok) {
        throw new Error(detailsData.detail || "Could not reload saved syllabus.");
      }

      const updatedUnits: Unit[] = detailsData.units.map(
        (unit: { title: string; topics: Topic[] }) => ({
          title: unit.title,
          topics: unit.topics,
        })
      );

      setCurrentSyllabusId(detailsData.id);
      setUnits(updatedUnits);
      await loadMaterialsForUnits(updatedUnits);

      setSaveMessage(
        isUpdating
          ? "Syllabus updated successfully!"
          : `Syllabus saved successfully! ID: ${syllabusId}`
      );

      await fetchSavedSyllabuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Saving failed.");
    } finally {
      setSaving(false);
    }
  }

  async function generateStudyMaterial(unitIndex: number, topicIndex: number) {
    const topic = units[unitIndex]?.topics[topicIndex]?.title;

    if (!topic?.trim()) {
      setError("Please enter a topic before generating notes.");
      return;
    }

    const key = `${unitIndex}-${topicIndex}`;
    setGeneratingKey(key);
    setError("");

    try {
      const response = await fetch(`${API}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          unit_title: units[unitIndex].title,
          content_type: contentType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Study material generation failed.");
      }
      if (!data.generated_content) throw new Error("Gemini returned empty study material.");

      const newMaterial: GeneratedMaterial = {
        id: null,
        content_type: contentType,
        generated_content: data.generated_content,
      };

      setGeneratedMaterials((previous) => ({
        ...previous,
        [key]: [
          newMaterial,
          ...(previous[key] || []).filter(
            (item) => item.content_type !== contentType
          ),
        ],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate study material.");
    } finally {
      setGeneratingKey(null);
    }
  }

  async function saveGeneratedMaterial(
    unitIndex: number,
    topicIndex: number,
    material: GeneratedMaterial
  ) {
    const topic = units[unitIndex]?.topics[topicIndex];

    if (!topic?.id) {
      setError("Please save the syllabus before saving notes.");
      return;
    }

    const key = `${unitIndex}-${topicIndex}`;
    const savingKey = `${key}-${material.content_type}`;
    setSavingMaterialKey(savingKey);
    setError("");

    try {
      const response = await fetch(`${API}/generated-materials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic_id: topic.id,
          content_type: material.content_type,
          generated_content: material.generated_content,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save study material.");

      setGeneratedMaterials((previous) => ({
        ...previous,
        [key]: (previous[key] || []).map((item) =>
          item === material
            ? { ...item, id: data.material_id, topic_id: topic.id }
            : item
        ),
      }));

      setSaveMessage("Study material saved successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save notes.");
    } finally {
      setSavingMaterialKey(null);
    }
  }

  async function deleteGeneratedMaterial(
    unitIndex: number,
    topicIndex: number,
    materialId: number
  ) {
    if (!window.confirm("Delete this saved study material permanently?")) return;

    setDeletingMaterialId(materialId);
    setError("");

    try {
      const response = await fetch(`${API}/generated-materials/${materialId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.detail || "Could not delete study material.");

      const key = `${unitIndex}-${topicIndex}`;
      setGeneratedMaterials((previous) => ({
        ...previous,
        [key]: (previous[key] || []).filter((item) => item.id !== materialId),
      }));

      setSaveMessage("Saved study material deleted successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete notes.");
    } finally {
      setDeletingMaterialId(null);
    }
  }

  function updateUnit(unitIndex: number, title: string) {
    setUnits((previous) =>
      previous.map((unit, index) =>
        index === unitIndex ? { ...unit, title } : unit
      )
    );
  }

  function updateTopic(unitIndex: number, topicIndex: number, value: string) {
    setUnits((previous) =>
      previous.map((unit, index) => {
        if (index !== unitIndex) return unit;
        const updatedTopics = [...unit.topics];
        updatedTopics[topicIndex] = { ...updatedTopics[topicIndex], title: value };
        return { ...unit, topics: updatedTopics };
      })
    );
  }

  function addUnit() {
    setUnitCursor(units.length);
    setUnits((previous) => [
      ...previous,
      { title: `Unit ${previous.length + 1}`, topics: [] },
    ]);
  }

  function addTopic(unitIndex: number) {
    const nextIndex = units[unitIndex]?.topics.length ?? 0;
    setUnits((previous) =>
      previous.map((unit, index) =>
        index === unitIndex
          ? { ...unit, topics: [...unit.topics, { title: "" }] }
          : unit
      )
    );
    setSelectedKey(`${unitIndex}-${nextIndex}`);
  }

  function deleteUnit(unitIndex: number) {
    setUnits((previous) => previous.filter((_, index) => index !== unitIndex));
  }

  function deleteTopic(unitIndex: number, topicIndex: number) {
    setUnits((previous) =>
      previous.map((unit, index) =>
        index === unitIndex
          ? { ...unit, topics: unit.topics.filter((_, i) => i !== topicIndex) }
          : unit
      )
    );
  }

  const totalTopics = units.reduce(
    (total, unit) => total + unit.topics.length,
    0
  );

  const allMaterials = useMemo(() => {
    return Object.entries(generatedMaterials).flatMap(([key, materials]) => {
      const [unitIndex, topicIndex] = key.split("-").map(Number);
      const topic = units[unitIndex]?.topics[topicIndex];
      const unit = units[unitIndex];

      return materials.map((material) => ({
        ...material,
        topicTitle: topic?.title || "Unknown topic",
        unitTitle: unit?.title || "Unknown unit",
      }));
    });
  }, [generatedMaterials, units]);

  const savedMaterialCount = allMaterials.filter((m) => m.id !== null).length;

  const filteredSyllabuses = savedSyllabuses.filter((syllabus) =>
    syllabus.filename.toLowerCase().includes(search.toLowerCase())
  );

  function formatContentType(type: string) {
    return modes.find((mode) => mode.value === type)?.label || type;
  }

  function exportNotes() {
    if (allMaterials.length === 0) {
      setError("There are no notes to export yet.");
      return;
    }

    const body = allMaterials
      .map(
        (material) =>
          `# ${material.unitTitle}\n\n## ${material.topicTitle}\n\n### ${formatContentType(material.content_type)}\n\n${material.generated_content}`
      )
      .join("\n\n---\n\n");

    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(upload?.filename || "study-notes").replace(/\.[^.]+$/, "")}-notes.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const todayLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const selectedParts = selectedKey?.split("-").map(Number);
  const selectedUnitIndex = selectedParts?.[0] ?? -1;
  const selectedTopicIndex = selectedParts?.[1] ?? -1;

  function navigate(nextPage: Page) {
    setPage(nextPage);
    setMobileMenu(false);
    setError("");
  }

  const navItems: { page: Page; label: string; icon: typeof LayoutDashboard }[] = [
    { page: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { page: "syllabuses", label: "My Syllabuses", icon: Library },
    { page: "workspace", label: "Study Workspace", icon: SquarePen },
    { page: "notes", label: "My Notes", icon: NotebookPen },
  ];

  const visibleUnitIndex =
    units.length === 0 ? -1 : Math.min(unitCursor, units.length - 1);
  const visibleUnit = visibleUnitIndex >= 0 ? units[visibleUnitIndex] : undefined;

  function focusUnit(index: number) {
    setUnitCursor(index);
    const firstTopic = units[index]?.topics.length ? 0 : -1;
    setSelectedKey(firstTopic >= 0 ? `${index}-${firstTopic}` : null);
  }

  function MaterialActions({
    material,
    unitIndex,
    topicIndex,
  }: {
    material: GeneratedMaterial;
    unitIndex: number;
    topicIndex: number;
  }) {
    const savingKey = `${unitIndex}-${topicIndex}-${material.content_type}`;
    const isSaving = savingMaterialKey === savingKey;
    const topicId = units[unitIndex]?.topics[topicIndex]?.id;

    if (material.id === null) {
      return (
        <button
          onClick={() => saveGeneratedMaterial(unitIndex, topicIndex, material)}
          disabled={isSaving || !topicId}
          className="rounded-md bg-[#1f6b45] px-3 py-2 text-xs font-semibold text-white hover:bg-[#185538] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? "Saving..." : "Save notes"}
        </button>
      );
    }

    return (
      <button
        onClick={() => deleteGeneratedMaterial(unitIndex, topicIndex, material.id!)}
        disabled={deletingMaterialId !== null}
        className="inline-flex items-center gap-1 rounded-md border border-[#e7c7c2] px-3 py-2 text-xs font-semibold text-[#8d3b32] hover:bg-[#fdf4f2] disabled:opacity-50"
      >
        <Trash2 size={13} />
        {deletingMaterialId === material.id ? "Deleting..." : "Delete saved notes"}
      </button>
    );
  }

  function Sidebar() {
    return (
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-[#0e1c36] text-[#f4efe4] transition-transform duration-300 lg:translate-x-0 ${
          mobileMenu ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-white/10 px-6 py-7 text-center">
          <div className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full border border-[#c4a35a] text-[#e8d7a8]">
            <BookOpen size={28} strokeWidth={1.4} />
          </div>
          <h1 className="display mt-4 text-[1.35rem] leading-tight text-[#f7f1e4]">
            AI Study Studio
          </h1>
          <p className="mt-2 text-[10px] font-semibold tracking-[0.22em] text-[#c4a35a]">
            ACADEMIC COMPANION
          </p>
        </div>

        <nav className="flex-1 space-y-1 px-4 py-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.page;
            return (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  active
                    ? "border border-[#c4a35a] bg-[#162848] text-[#f6edd4]"
                    : "border border-transparent text-[#d9d3c7] hover:bg-white/5"
                }`}
              >
                <Icon size={16} strokeWidth={1.7} />
                <span>{item.label}</span>
                {item.page === "notes" && savedMaterialCount > 0 && (
                  <span className="ml-auto text-xs text-[#c4a35a]">{savedMaterialCount}</span>
                )}
              </button>
            );
          })}
          <button
            onClick={() => navigate("settings")}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
              page === "settings"
                ? "border border-[#c4a35a] bg-[#162848] text-[#f6edd4]"
                : "border border-transparent text-[#d9d3c7] hover:bg-white/5"
            }`}
          >
            <Settings size={16} strokeWidth={1.7} />
            Settings
          </button>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c4a35a] text-sm font-semibold text-[#e8d7a8]">
              S
            </div>
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-semibold">Student</p>
              <p className="truncate text-xs text-[#b7b1a6]">Personal workspace</p>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  function TopBar() {
    return (
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-[#e4d9c6] bg-[#f3eee4]/95 px-4 backdrop-blur md:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            onClick={() => setMobileMenu(!mobileMenu)}
            className="rounded-md border border-[#e4d9c6] bg-[#fffdf8] px-2.5 py-2 text-sm text-[#0e1c36] lg:hidden"
            aria-label="Toggle menu"
          >
            Menu
          </button>
          <label className="relative hidden max-w-md flex-1 sm:block">
            <span className="sr-only">Search syllabuses</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8174]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search syllabuses..."
              className="w-full rounded-full border border-[#e4d9c6] bg-[#fffdf8] py-2 pr-4 pl-9 text-sm outline-none focus:border-[#c4a35a]"
            />
          </label>
        </div>
        <div className="flex items-center gap-4 text-sm text-[#5e574e]">
          <p className="hidden items-center gap-2 md:flex">
            <CalendarDays size={15} />
            {todayLabel}
          </p>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#c4a35a] bg-[#fffdf8] text-sm font-semibold text-[#0e1c36]">
            S
          </div>
        </div>
      </header>
    );
  }

  function Dashboard() {
    const stats = [
      { label: "Active syllabuses", value: savedSyllabuses.length, note: "Saved in your library" },
      { label: "Topics in workspace", value: totalTopics, note: "From the open syllabus" },
      { label: "Saved notes", value: savedMaterialCount, note: "Loaded for this syllabus" },
      { label: "Study units", value: units.length, note: "In the current workspace" },
    ];

    return (
      <div className="space-y-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#8c6a2f]">
            ACADEMIC PLATFORM / DASHBOARD
          </p>
          <h2 className="display mt-2 text-4xl text-[#0e1c36]">Scholar's Dashboard</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <article key={stat.label} className="panel px-5 py-4">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6a2f]">{stat.label.toUpperCase()}</p>
              <p className="display mt-3 text-4xl text-[#0e1c36]">{stat.value}</p>
              <p className="mt-2 text-xs text-[#6f675d]">{stat.note}</p>
            </article>
          ))}
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_0.9fr]">
          <section className="panel overflow-hidden">
            <div className="flex items-end justify-between gap-3 px-5 pt-5">
              <div>
                <h3 className="text-sm font-semibold tracking-[0.14em] text-[#8c6a2f]">RECENT SYLLABUSES</h3>
                <p className="mt-1 text-sm text-[#6f675d]">Open a saved syllabus to continue studying.</p>
              </div>
              <button onClick={() => navigate("syllabuses")} className="text-sm font-semibold text-[#8c6a2f] hover:text-[#0e1c36]">
                View all
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-[11px] tracking-[0.12em] text-[#8a8174]">
                  <tr className="border-y border-[#efe6d6]">
                    <th className="px-5 py-3 font-semibold">COURSE FILE</th>
                    <th className="px-3 py-3 font-semibold">TYPE</th>
                    <th className="px-3 py-3 font-semibold">ADDED</th>
                    <th className="px-5 py-3 font-semibold"> </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSyllabuses.slice(0, 6).map((syllabus) => (
                    <tr key={syllabus.id} className="border-b border-[#f1e9db]">
                      <td className="px-5 py-3 font-medium text-[#1c1914]">{syllabus.filename}</td>
                      <td className="px-3 py-3 text-[#6f675d]">{syllabus.file_type.toUpperCase()}</td>
                      <td className="px-3 py-3 text-[#6f675d]">{new Date(syllabus.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => openSyllabus(syllabus.id)}
                          disabled={loading}
                          className="text-sm font-semibold text-[#0e1c36] underline decoration-[#c4a35a] underline-offset-4 disabled:opacity-50"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredSyllabuses.length === 0 && (
                <p className="px-5 py-10 text-center text-sm text-[#6f675d]">
                  No syllabuses yet. Upload one to begin.
                </p>
              )}
            </div>
          </section>

          <section className="panel p-5">
            <h3 className="text-sm font-semibold tracking-[0.14em] text-[#8c6a2f]">QUICK ACTIONS</h3>
            <div className="mt-4 space-y-2">
              {[
                { label: "Upload a syllabus", note: "Analyze a PDF or DOCX", page: "syllabuses" as Page, icon: FileText },
                { label: "Open study workspace", note: "Generate notes from a topic", page: "workspace" as Page, icon: Sparkles },
                { label: "Review my notes", note: "Read saved study material", page: "notes" as Page, icon: NotebookPen },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    onClick={() => navigate(action.page)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#f7f1e4]"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-md border border-[#eadfca] bg-[#f8f3e8] text-[#8c6a2f]">
                      <Icon size={16} />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-[#1c1914]">{action.label}</span>
                      <span className="block text-xs text-[#6f675d]">{action.note}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <section className="rounded-lg border border-[#c4a35a] bg-[#0e1c36] px-6 py-5 text-[#f7f1e4] md:flex md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#c4a35a]">STUDY WORKSPACE</p>
            <p className="display mt-2 text-2xl">Turn the open syllabus into study material.</p>
          </div>
          <button
            onClick={() => navigate("workspace")}
            className="mt-4 rounded-md bg-[#f4efe4] px-4 py-2.5 text-sm font-semibold text-[#0e1c36] hover:bg-white md:mt-0"
          >
            Open workspace
          </button>
        </section>
      </div>
    );
  }

  function SyllabusesPage() {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#8c6a2f]">LIBRARY / MY SYLLABUSES</p>
          <h2 className="display mt-2 text-4xl text-[#0e1c36]">My Syllabuses</h2>
          <p className="mt-2 text-sm text-[#6f675d]">Upload a PDF or DOCX, then review the detected units.</p>
        </div>

        <section className="panel p-6">
          <h3 className="display text-xl text-[#0e1c36]">Upload new syllabus</h3>
          <label className="mt-4 flex cursor-pointer flex-col items-center rounded-lg border border-dashed border-[#c4a35a] bg-[#fbf7ef] px-5 py-10 text-center">
            <FileText className="text-[#8c6a2f]" />
            <span className="mt-3 text-sm font-semibold text-[#1c1914]">
              {file ? file.name : "Choose a syllabus file"}
            </span>
            <span className="mt-1 text-xs text-[#6f675d]">PDF or DOCX, up to 20 MB</span>
            <input
              type="file"
              accept=".pdf,.docx"
              className="hidden"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
                setError("");
                setSaveMessage("");
              }}
            />
          </label>
          <button
            onClick={uploadAndAnalyze}
            disabled={loading || !file}
            className="mt-4 rounded-md bg-[#0e1c36] px-5 py-2.5 text-sm font-semibold text-[#f7f1e4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Processing syllabus..." : "Upload and analyze"}
          </button>
        </section>

        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
            <div>
              <h3 className="text-sm font-semibold tracking-[0.14em] text-[#8c6a2f]">SAVED SYLLABUSES</h3>
              <p className="mt-1 text-sm text-[#6f675d]">{savedSyllabuses.length} saved documents</p>
            </div>
            <button
              onClick={fetchSavedSyllabuses}
              disabled={loadingSaved}
              className="inline-flex items-center gap-2 rounded-md border border-[#e4d9c6] bg-white px-3 py-2 text-sm text-[#0e1c36] disabled:opacity-50"
            >
              <RefreshCw size={14} />
              {loadingSaved ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          <div className="mt-4 px-5 sm:hidden">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search syllabuses..."
              className="w-full rounded-md border border-[#e4d9c6] bg-white px-3 py-2 text-sm outline-none focus:border-[#c4a35a]"
            />
          </div>
          {loadingSaved ? (
            <p className="px-5 py-8 text-sm text-[#6f675d]">Loading saved syllabuses...</p>
          ) : filteredSyllabuses.length === 0 ? (
            <p className="px-5 py-10 text-sm text-[#6f675d]">No matching syllabuses.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] tracking-[0.12em] text-[#8a8174]">
                  <tr className="border-y border-[#efe6d6]">
                    <th className="px-5 py-3 font-semibold">FILE</th>
                    <th className="px-3 py-3 font-semibold">TYPE</th>
                    <th className="px-3 py-3 font-semibold">ADDED</th>
                    <th className="px-5 py-3 font-semibold"> </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSyllabuses.map((syllabus) => (
                    <tr key={syllabus.id} className="border-b border-[#f1e9db]">
                      <td className="px-5 py-3 font-medium">{syllabus.filename}</td>
                      <td className="px-3 py-3 text-[#6f675d]">{syllabus.file_type.toUpperCase()}</td>
                      <td className="px-3 py-3 text-[#6f675d]">{new Date(syllabus.created_at).toLocaleString()}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openSyllabus(syllabus.id)}
                            disabled={loading || deletingId !== null}
                            className="rounded-md bg-[#0e1c36] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => deleteSyllabus(syllabus.id)}
                            disabled={deletingId !== null || loading}
                            className="rounded-md border border-[#e7c7c2] px-3 py-1.5 text-xs font-semibold text-[#8d3b32] disabled:opacity-50"
                          >
                            {deletingId === syllabus.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  function WorkspacePage() {
    const activeTopicIndex = selectedUnitIndex === visibleUnitIndex ? selectedTopicIndex : -1;
    const activeTopic = activeTopicIndex >= 0 ? visibleUnit?.topics[activeTopicIndex] : undefined;
    const activeKey = activeTopicIndex >= 0 ? `${visibleUnitIndex}-${activeTopicIndex}` : null;
    const activeMaterials = activeKey ? generatedMaterials[activeKey] || [] : [];
    const isGenerating = generatingKey !== null && generatingKey === activeKey;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#8c6a2f]">
              SYLLABUS SUITE / STUDY WORKSPACE
            </p>
            <h2 className="display mt-2 text-4xl text-[#0e1c36]">Study Workspace</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={saveSyllabus}
              disabled={saving || units.length === 0}
              className="rounded-md bg-[#1f6b45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#185538] disabled:opacity-50"
            >
              {saving ? "Saving..." : currentSyllabusId !== null ? "Update syllabus" : "Save syllabus"}
            </button>
            <button
              onClick={exportNotes}
              className="inline-flex items-center gap-2 rounded-md border border-[#d9c7a2] bg-[#fffdf8] px-4 py-2.5 text-sm font-semibold text-[#0e1c36]"
            >
              <Download size={15} />
              Export notes
            </button>
          </div>
        </div>

        {!upload && units.length === 0 ? (
          <section className="panel px-6 py-16 text-center">
            <BookOpen className="mx-auto text-[#8c6a2f]" size={28} />
            <h3 className="display mt-4 text-2xl text-[#0e1c36]">Your workspace is empty</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6f675d]">
              Open a saved syllabus or upload a new one. Analysis detects units such as Unit 1, Module IV, or Chapter 2.
            </p>
            <button
              onClick={() => navigate("syllabuses")}
              className="mt-5 rounded-md bg-[#0e1c36] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Choose a syllabus
            </button>
          </section>
        ) : (
          <>
            <section className="panel flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-md border border-[#eadfca] bg-[#f8f3e8] text-[#8c6a2f]">
                  <FileText size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="display truncate text-lg text-[#0e1c36]">{upload?.filename || "Untitled syllabus"}</h3>
                  <p className="text-xs text-[#6f675d]">
                    {upload?.file_type?.toUpperCase() || "TEXT"}
                    {currentSyllabusId ? ` · Saved #${currentSyllabusId}` : " · Not saved yet"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-6 text-center">
                {[
                  ["Units", units.length],
                  ["Topics", totalTopics],
                  ["Saved notes", savedMaterialCount],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <p className="display text-2xl text-[#0e1c36]">{value}</p>
                    <p className="text-[11px] tracking-[0.12em] text-[#8a8174]">{String(label).toUpperCase()}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
              <section className="panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6a2f]">SYLLABUS CURRICULUM</p>
                  <button onClick={addUnit} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e1c36]">
                    <Plus size={13} /> Unit
                  </button>
                </div>

                {visibleUnit && (
                  <>
                    <label className="mt-3 block text-xs text-[#6f675d]" htmlFor="unit-picker">
                      Unit
                    </label>
                    <select
                      id="unit-picker"
                      value={visibleUnitIndex}
                      onChange={(event) => focusUnit(Number(event.target.value))}
                      className="mt-1 w-full rounded-md border border-[#e4d9c6] bg-white px-3 py-2 text-sm outline-none focus:border-[#c4a35a]"
                    >
                      {units.map((unit, index) => (
                        <option key={index} value={index}>
                          {unit.title || `Unit ${index + 1}`}
                        </option>
                      ))}
                    </select>
                    <input
                      value={visibleUnit.title}
                      onChange={(event) => updateUnit(visibleUnitIndex, event.target.value)}
                      className="display mt-3 w-full rounded-md border border-transparent bg-transparent px-1 py-1 text-lg text-[#0e1c36] outline-none focus:border-[#e4d9c6]"
                    />
                    <div className="mt-1 flex justify-end">
                      <button
                        onClick={() => deleteUnit(visibleUnitIndex)}
                        className="text-xs font-semibold text-[#8d3b32]"
                      >
                        Delete unit
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {visibleUnit.topics.map((topic, topicIndex) => {
                        const key = `${visibleUnitIndex}-${topicIndex}`;
                        const active = key === selectedKey;
                        return (
                          <div
                            key={key}
                            className={`rounded-md border px-2 py-2 ${
                              active ? "border-[#c4a35a] bg-[#fbf6ea]" : "border-[#efe6d6] bg-white"
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <button
                                onClick={() => {
                                  setUnitCursor(visibleUnitIndex);
                                  setSelectedKey(key);
                                }}
                                className="mt-2 text-xs font-semibold text-[#8c6a2f]"
                              >
                                {visibleUnitIndex + 1}.{topicIndex + 1}
                              </button>
                              <textarea
                                value={topic.title}
                                onFocus={() => {
                                  setUnitCursor(visibleUnitIndex);
                                  setSelectedKey(key);
                                }}
                                onChange={(event) => updateTopic(visibleUnitIndex, topicIndex, event.target.value)}
                                rows={2}
                                placeholder="Topic title"
                                className="min-w-0 flex-1 resize-y bg-transparent text-sm leading-5 text-[#1c1914] outline-none"
                              />
                              <button
                                onClick={() => deleteTopic(visibleUnitIndex, topicIndex)}
                                aria-label="Delete topic"
                                className="mt-1 text-[#8d3b32]"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <button
                        onClick={() => addTopic(visibleUnitIndex)}
                        className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-[#d9c7a2] py-2.5 text-sm text-[#6f675d] hover:bg-[#fbf6ea]"
                      >
                        <Plus size={14} /> Add topic
                      </button>
                    </div>

                    <div className="mt-4 border-t border-[#efe6d6] pt-4">
                      <label className="text-xs font-semibold tracking-[0.12em] text-[#8a8174]" htmlFor="output-format">
                        OUTPUT FORMAT
                      </label>
                      <select
                        id="output-format"
                        value={contentType}
                        onChange={(event) => setContentType(event.target.value)}
                        disabled={generatingKey !== null}
                        className="mt-2 w-full rounded-md border border-[#e4d9c6] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#c4a35a]"
                      >
                        {modes.map((mode) => (
                          <option key={mode.value} value={mode.value}>{mode.label}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => {
                          if (visibleUnitIndex < 0 || activeTopicIndex < 0) return;
                          generateStudyMaterial(visibleUnitIndex, activeTopicIndex);
                        }}
                        disabled={!activeTopic?.title.trim() || generatingKey !== null}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0e1c36] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        <Sparkles size={15} />
                        {isGenerating ? "Generating..." : "Generate material"}
                      </button>
                      {isGenerating && (
                        <p className="mt-2 text-xs text-[#8c6a2f]">Preparing study material for the selected topic.</p>
                      )}
                    </div>
                  </>
                )}
              </section>

              <section className="manuscript min-h-[560px] rounded-lg px-6 py-6 md:px-10">
                {!activeTopic ? (
                  <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
                    <p className="display text-2xl text-[#0e1c36]">Select a topic</p>
                    <p className="mt-2 max-w-sm text-sm text-[#6f675d]">
                      Choose a topic on the left, then generate notes, answers, questions, or MCQs.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efe6d6] pb-4">
                      <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6a2f]">
                        STUDY NOTES · {visibleUnit?.title?.toUpperCase()}
                      </p>
                      {activeMaterials.some((material) => material.id !== null) && (
                        <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-semibold text-[#1f6b45]">
                          Saved
                        </span>
                      )}
                    </div>
                    <h3 className="display mt-6 text-2xl leading-snug text-[#0e1c36]">
                      {activeTopic.title || "Untitled topic"}
                    </h3>
                    {activeMaterials.length === 0 ? (
                      <p className="mt-6 text-sm text-[#6f675d]">
                        No study material for this topic yet. Choose an output format and generate it.
                      </p>
                    ) : (
                      activeMaterials.map((material, materialIndex) => (
                        <article key={material.id ?? `${material.content_type}-${materialIndex}`} className="mt-6 border-t border-[#efe6d6] pt-5">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs font-semibold tracking-[0.12em] text-[#8c6a2f]">
                              {formatContentType(material.content_type).toUpperCase()}
                            </p>
                            <MaterialActions
                              material={material}
                              unitIndex={visibleUnitIndex}
                              topicIndex={activeTopicIndex}
                            />
                          </div>
                          <div className="markdown-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {material.generated_content}
                            </ReactMarkdown>
                          </div>
                          {!activeTopic.id && material.id === null && (
                            <p className="mt-3 text-xs text-[#8c6a2f]">Save the syllabus before saving these notes.</p>
                          )}
                        </article>
                      ))
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    );
  }

  function NotesPage() {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#8c6a2f]">LIBRARY / MY NOTES</p>
          <h2 className="display mt-2 text-4xl text-[#0e1c36]">My Notes</h2>
          <p className="mt-2 text-sm text-[#6f675d]">Study material loaded with the current syllabus.</p>
        </div>

        {!currentSyllabusId ? (
          <section className="panel px-6 py-14 text-center">
            <h3 className="display text-2xl text-[#0e1c36]">Open a saved syllabus first</h3>
            <p className="mt-2 text-sm text-[#6f675d]">Saved notes appear when their syllabus is open.</p>
            <button onClick={() => navigate("syllabuses")} className="mt-5 rounded-md bg-[#0e1c36] px-5 py-2.5 text-sm font-semibold text-white">
              Browse syllabuses
            </button>
          </section>
        ) : allMaterials.length === 0 ? (
          <section className="panel px-6 py-14 text-center">
            <h3 className="display text-2xl text-[#0e1c36]">No study material loaded</h3>
            <button onClick={() => navigate("workspace")} className="mt-5 rounded-md bg-[#0e1c36] px-5 py-2.5 text-sm font-semibold text-white">
              Go to workspace
            </button>
          </section>
        ) : (
          units.map((unit, unitIndex) => {
            const hasNotes = unit.topics.some((_, topicIndex) => (generatedMaterials[`${unitIndex}-${topicIndex}`] || []).length > 0);
            if (!hasNotes) return null;
            return (
              <section key={unitIndex} className="manuscript rounded-lg px-6 py-6 md:px-10">
                <h3 className="display text-2xl text-[#0e1c36]">{unit.title}</h3>
                {unit.topics.map((topic, topicIndex) => {
                  const materials = generatedMaterials[`${unitIndex}-${topicIndex}`] || [];
                  if (materials.length === 0) return null;
                  return (
                    <div key={topicIndex} className="mt-6 border-t border-[#efe6d6] pt-5">
                      <h4 className="display text-xl text-[#0e1c36]">{topic.title}</h4>
                      {materials.map((material, materialIndex) => (
                        <article key={material.id ?? `${material.content_type}-${materialIndex}`} className="mt-4">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs font-semibold tracking-[0.12em] text-[#8c6a2f]">
                              {formatContentType(material.content_type).toUpperCase()}
                            </p>
                            <MaterialActions material={material} unitIndex={unitIndex} topicIndex={topicIndex} />
                          </div>
                          <div className="markdown-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{material.generated_content}</ReactMarkdown>
                          </div>
                        </article>
                      ))}
                    </div>
                  );
                })}
              </section>
            );
          })
        )}
      </div>
    );
  }

  function SettingsPage() {
    return (
      <div className="max-w-2xl space-y-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#8c6a2f]">PREFERENCES / SETTINGS</p>
          <h2 className="display mt-2 text-4xl text-[#0e1c36]">Settings</h2>
        </div>
        <section className="panel p-6">
          <h3 className="display text-xl text-[#0e1c36]">About AI Study Studio</h3>
          <p className="mt-3 text-sm leading-6 text-[#4e483f]">
            Upload a syllabus, split it into units and topics, generate study material, and save notes for later.
          </p>
          <dl className="mt-5 space-y-3 border-t border-[#efe6d6] pt-5 text-sm">
            {[
              ["Frontend", "React + TypeScript"],
              ["Backend", "FastAPI"],
              ["Database", "MySQL"],
              ["AI generation", "Gemini"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-[#6f675d]">{label}</dt>
                <dd className="font-medium text-[#1c1914]">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3eee4] text-[#1c1914]">
      <Sidebar />
      {mobileMenu && (
        <button
          aria-label="Close menu overlay"
          onClick={() => setMobileMenu(false)}
          className="fixed inset-0 z-30 bg-[#0e1c36]/40 lg:hidden"
        />
      )}
      <div className="min-h-screen lg:pl-[248px]">
        <TopBar />
        <main className="mx-auto max-w-[1440px] px-4 py-7 md:px-8 md:py-8">
          {error && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-md border border-[#e7c7c2] bg-[#fdf4f2] px-4 py-3 text-sm text-[#8d3b32]">
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Dismiss error">×</button>
            </div>
          )}
          {saveMessage && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-md border border-[#cfe3d6] bg-[#f3faf6] px-4 py-3 text-sm text-[#1f6b45]">
              <span>{saveMessage}</span>
              <button onClick={() => setSaveMessage("")} aria-label="Dismiss message">×</button>
            </div>
          )}
          {page === "dashboard" && <Dashboard />}
          {page === "syllabuses" && <SyllabusesPage />}
          {page === "workspace" && <WorkspacePage />}
          {page === "notes" && <NotesPage />}
          {page === "settings" && <SettingsPage />}
        </main>
      </div>
    </div>
  );
}

export default App;
