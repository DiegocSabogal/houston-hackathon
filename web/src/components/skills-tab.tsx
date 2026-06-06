// Skills tab — lista, crea, edita y explora skills del agente.
//
// Skills = capacidades reutilizables que el agente puede invocar.
// Son scripts con nombre que viven en .agents/skills/ del workspace.

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Save, Trash2, ChevronLeft, Loader2, Search,
  Download, Star, Code2, RefreshCw,
} from "lucide-react";
import type { Agent, SkillSummary, SkillDetail, CommunitySkill } from "@houston-ai/engine-client";
import { getEngine, useEngineReady } from "../lib/engine";

interface Props {
  agent: Agent;
}

type View = "list" | "editor" | "community";

export function SkillsTab({ agent }: Props) {
  const [view, setView] = useState<View>("list");
  const [editingSkill, setEditingSkill] = useState<SkillDetail | null>(null);

  const openNew = () => {
    setEditingSkill({ name: "", description: "", version: 0, content: DEFAULT_SKILL });
    setView("editor");
  };

  const openEdit = (skill: SkillDetail) => {
    setEditingSkill(skill);
    setView("editor");
  };

  if (view === "editor" && editingSkill !== null) {
    return (
      <SkillEditor
        agent={agent}
        skill={editingSkill}
        isNew={editingSkill.version === 0 && !editingSkill.name}
        onBack={() => { setView("list"); setEditingSkill(null); }}
      />
    );
  }

  if (view === "community") {
    return (
      <CommunityBrowser
        agent={agent}
        onBack={() => setView("list")}
      />
    );
  }

  return (
    <SkillList
      agent={agent}
      onNew={openNew}
      onEdit={openEdit}
      onCommunity={() => setView("community")}
    />
  );
}

// ─── Skill list ───────────────────────────────────────────────────────────────

function SkillList({
  agent, onNew, onEdit, onCommunity,
}: {
  agent: Agent;
  onNew: () => void;
  onEdit: (s: SkillDetail) => void;
  onCommunity: () => void;
}) {
  const ready = useEngineReady();
  const qc = useQueryClient();

  const { data: skills, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["skills", agent.folderPath],
    enabled: ready,
    queryFn: () => getEngine().listSkills(agent.folderPath),
  });

  const loadAndEdit = useMutation({
    mutationFn: (name: string) => getEngine().loadSkill(agent.folderPath, name),
    onSuccess: (detail) => onEdit(detail),
  });

  const deleteSkill = useMutation({
    mutationFn: (name: string) => getEngine().deleteSkill(agent.folderPath, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["skills", agent.folderPath] }),
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <div>
          <h2 className="text-sm font-semibold">Skills</h2>
          <p className="text-xs text-muted-foreground">
            Capacidades reutilizables del agente
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-1.5 rounded hover:bg-accent"
            title="Actualizar"
          >
            <RefreshCw className={`size-3.5 text-muted-foreground ${isFetching ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={onCommunity}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-accent"
          >
            <Star className="size-3.5" />
            Explorar
          </button>
          <button
            onClick={onNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Nuevo skill
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        )}

        {!isLoading && (!skills || skills.length === 0) && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-8 gap-3">
            <div className="size-12 rounded-full bg-muted flex items-center justify-center">
              <Code2 className="size-5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">Sin skills aún</p>
              <p className="text-xs text-muted-foreground mt-1">
                Los skills son capacidades que el agente puede invocar. Crea uno o explora los de la comunidad.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onNew}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-primary text-primary-foreground"
              >
                <Plus className="size-3.5" /> Crear skill
              </button>
              <button
                onClick={onCommunity}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-border hover:bg-accent"
              >
                <Star className="size-3.5" /> Explorar comunidad
              </button>
            </div>
          </div>
        )}

        {(skills ?? []).map((skill) => (
          <SkillRow
            key={skill.name}
            skill={skill}
            loading={loadAndEdit.isPending && loadAndEdit.variables === skill.name}
            deleting={deleteSkill.isPending && deleteSkill.variables === skill.name}
            onEdit={() => loadAndEdit.mutate(skill.name)}
            onDelete={() => {
              if (confirm(`¿Eliminar el skill "${skill.name}"?`)) {
                deleteSkill.mutate(skill.name);
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}

function SkillRow({
  skill, loading, deleting, onEdit, onDelete,
}: {
  skill: SkillSummary;
  loading: boolean;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border hover:bg-accent/20 group">
      <div
        className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 cursor-pointer"
        onClick={onEdit}
      >
        <Code2 className="size-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0 cursor-pointer" onClick={onEdit}>
        <p className="text-sm font-medium">{skill.name}</p>
        {skill.description && (
          <p className="text-xs text-muted-foreground truncate">{skill.description}</p>
        )}
        {skill.tags?.length > 0 && (
          <div className="flex gap-1 mt-0.5 flex-wrap">
            {skill.tags.map((t) => (
              <span key={t} className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={onEdit}
          disabled={loading}
          className="p-1.5 rounded hover:bg-accent text-muted-foreground"
          title="Editar"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Code2 className="size-3.5" />}
        </button>
        <button
          onClick={onDelete}
          disabled={deleting}
          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
          title="Eliminar"
        >
          {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}

// ─── Skill editor ─────────────────────────────────────────────────────────────

function SkillEditor({
  agent, skill, isNew, onBack,
}: {
  agent: Agent;
  skill: SkillDetail;
  isNew: boolean;
  onBack: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(skill.name);
  const [description, setDescription] = useState(skill.description);
  const [content, setContent] = useState(skill.content);

  const create = useMutation({
    mutationFn: () =>
      getEngine().createSkill({
        workspacePath: agent.folderPath,
        name: name.trim(),
        description: description.trim(),
        content,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["skills", agent.folderPath] });
      onBack();
    },
  });

  const save = useMutation({
    mutationFn: () =>
      getEngine().saveSkill(skill.name, {
        workspacePath: agent.folderPath,
        content,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["skills", agent.folderPath] });
      onBack();
    },
  });

  const isDirty = content !== skill.content || (isNew && (name || description));
  const canSave = isNew ? name.trim() && content.trim() : isDirty;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border shrink-0">
        <button onClick={onBack} className="p-1 rounded hover:bg-accent">
          <ChevronLeft className="size-4 text-muted-foreground" />
        </button>
        <div className="flex-1 min-w-0">
          {isNew ? (
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre del skill…"
              className="text-sm font-semibold bg-transparent outline-none w-full placeholder:text-muted-foreground"
            />
          ) : (
            <p className="text-sm font-semibold truncate">{skill.name}</p>
          )}
        </div>
        <button
          onClick={() => isNew ? create.mutate() : save.mutate()}
          disabled={!canSave || create.isPending || save.isPending}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
        >
          {(create.isPending || save.isPending)
            ? <Loader2 className="size-3.5 animate-spin" />
            : <Save className="size-3.5" />}
          {isNew ? "Crear" : "Guardar"}
        </button>
      </div>

      {/* Description (new only) */}
      {isNew && (
        <div className="px-4 py-2 border-b border-border shrink-0">
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción breve del skill…"
            className="w-full text-xs text-muted-foreground bg-transparent outline-none"
          />
        </div>
      )}

      {/* Code editor */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        className="flex-1 w-full p-4 text-xs font-mono bg-muted/20 resize-none outline-none focus:bg-muted/30 transition-colors"
        placeholder="// Escribe el skill aquí…"
      />

      {(create.isError || save.isError) && (
        <p className="px-4 py-2 text-xs text-destructive border-t border-border shrink-0">
          Error al guardar. Intenta de nuevo.
        </p>
      )}
    </div>
  );
}

// ─── Community browser ────────────────────────────────────────────────────────

function CommunityBrowser({ agent, onBack }: { agent: Agent; onBack: () => void }) {
  const ready = useEngineReady();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);

  const popular = useQuery({
    queryKey: ["skills-community-popular"],
    enabled: ready,
    queryFn: () => getEngine().popularCommunitySkills(),
    staleTime: 60_000,
  });

  const search = useMutation({
    mutationFn: (q: string) => getEngine().searchCommunitySkills(q),
  });

  const install = useMutation({
    mutationFn: (skill: CommunitySkill) =>
      getEngine().installCommunitySkill({
        workspacePath: agent.folderPath,
        source: skill.source,
        skillId: skill.skillId,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["skills", agent.folderPath] }),
  });

  const results: CommunitySkill[] = searched
    ? (search.data ?? [])
    : (popular.data ?? []);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border shrink-0">
        <button onClick={onBack} className="p-1 rounded hover:bg-accent">
          <ChevronLeft className="size-4 text-muted-foreground" />
        </button>
        <p className="text-sm font-semibold flex-1">Skills de la comunidad</p>
      </div>

      {/* Search */}
      <div className="px-4 py-2 border-b border-border shrink-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && query.trim()) {
                  setSearched(true);
                  search.mutate(query.trim());
                }
              }}
              placeholder="Buscar skills… (ej: 'send email', 'search web')"
              className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-border bg-muted/40 outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={() => { setSearched(true); search.mutate(query.trim()); }}
            disabled={!query.trim() || search.isPending}
            className="px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
          >
            {search.isPending ? <Loader2 className="size-3.5 animate-spin" /> : "Buscar"}
          </button>
          {searched && (
            <button
              onClick={() => { setSearched(false); setQuery(""); }}
              className="px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-accent"
            >
              Popular
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto">
        {(popular.isLoading || search.isPending) && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        )}

        {!searched && !popular.isLoading && (
          <p className="px-4 pt-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Skills populares
          </p>
        )}

        {results.map((skill) => (
          <div
            key={skill.id}
            className="flex items-center gap-3 px-4 py-3 border-b border-border hover:bg-accent/20"
          >
            <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Code2 className="size-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{skill.name}</p>
              <p className="text-xs text-muted-foreground">
                {skill.installs.toLocaleString()} instalaciones
              </p>
            </div>
            <button
              onClick={() => install.mutate(skill)}
              disabled={install.isPending && install.variables?.id === skill.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-accent hover:border-primary/40 disabled:opacity-50 shrink-0"
            >
              {install.isPending && install.variables?.id === skill.id
                ? <Loader2 className="size-3.5 animate-spin" />
                : <Download className="size-3.5" />}
              Instalar
            </button>
          </div>
        ))}

        {searched && results.length === 0 && !search.isPending && (
          <p className="text-sm text-muted-foreground text-center py-8">
            Sin resultados para "{query}"
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Default skill template ───────────────────────────────────────────────────

const DEFAULT_SKILL = `# Describe qué hace este skill
# El agente lo invocará cuando necesite esta capacidad.

## Cuándo usar este skill
- Describe aquí los casos de uso

## Instrucciones
1. Paso uno
2. Paso dos

## Ejemplo
\`\`\`
Ejemplo de uso del skill
\`\`\`
`;
