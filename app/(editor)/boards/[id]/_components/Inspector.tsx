"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MarkerType, type Edge, type Node } from "@xyflow/react";
import { Type, Image as ImageIcon, Palette, Link2, Spline, ArrowLeftRight, ChevronUp, Copy, Pencil, Sigma, Table2, Trash2, type LucideIcon } from "lucide-react";
import { useCanvasStore } from "../_store/canvasStore";
import { swapEdgeEnds, updateEdgeLabel, updateEdgeStyle, updateNodeData } from "@/app/lib/board-client";

type NodeData = {
  alt?: string;
  notes?: string;
  icons?: string[];
  tags?: string[];
  hex?: string;
  url?: string;
  title?: string;
  image?: string;
  varText?: string;
  showVars?: boolean;
  align?: "left" | "center" | "right";
  fontSize?: number;
  fontFamily?: "sans" | "serif" | "mono";
};

type Actions = { onEditText: (id: string) => void; onDuplicate: (id: string) => void; onDelete: (item: { node?: string; edge?: string }) => void };

export function Inspector({
  boardId,
  node,
  edge,
  ...actions
}: {
  boardId: string;
  node: Node | null;
  edge: Edge | null;
} & Actions) {
  if (node) return <NodeInspector key={node.id} boardId={boardId} node={node} {...actions} />;
  if (edge && !edge.id.startsWith("tree:")) return <EdgeInspector key={edge.id} boardId={boardId} edge={edge} onDelete={actions.onDelete} />;
  return null;
}

// On a phone this is a bar at the bottom, so it doesn't cover the card you just tapped. The title opens the rest.
function Panel({ title, icon: Icon, actions, children }: { title: string; icon: LucideIcon; actions: { label: string; icon: LucideIcon; run: () => void }[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const body = useId();
  return (
    <aside aria-label={title} className="gb-pop-in pointer-events-auto absolute right-3 top-[4.25rem] z-20 flex max-h-[80vh] w-64 flex-col overflow-hidden rounded-panel border border-outline-variant bg-surface-container/97 text-on-surface shadow-elev-3 backdrop-blur max-sm:bottom-7 max-sm:left-3 max-sm:top-auto max-sm:w-auto max-sm:max-h-[55vh]">
      <div className="flex items-center gap-1 border-b border-outline-variant px-2 py-1.5">
        <span className="flex flex-1 items-center gap-1.5 px-1 text-xs font-semibold text-on-surface-variant max-sm:hidden"><Icon size={14} /> {title}</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={body} className="flex flex-1 items-center gap-1.5 rounded px-1 py-2 text-sm font-medium sm:hidden">
          <Icon size={16} /> {title} <ChevronUp size={16} className={`transition ${open ? "rotate-180" : ""}`} />
        </button>
        {actions.map((a) => (
          <button key={a.label} type="button" onClick={a.run} aria-label={a.label} title={a.label} className="flex items-center justify-center rounded p-1.5 text-on-surface-variant transition hover:bg-surface-variant hover:text-on-surface max-sm:h-10 max-sm:w-10">
            <a.icon size={16} />
          </button>
        ))}
      </div>
      <div id={body} className={`overflow-y-auto p-3 ${open ? "" : "max-sm:hidden"}`}>{children}</div>
    </aside>
  );
}

const FIELD = "w-full rounded-control border border-outline-variant bg-surface px-2 py-1 text-sm outline-none focus-visible:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[11px] text-on-surface-variant">{label}</span>
      {children}
    </label>
  );
}

function Slider({ label, value, shown, ...input }: { label: string; value: number; shown: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value">) {
  return (
    <label className="mb-3 flex items-center gap-2 text-[11px] text-on-surface-variant">
      {label}
      <input type="range" value={value} {...input} className="min-w-0 flex-1 accent-primary" />
      <span className="shrink-0 text-right tabular-nums">{shown}</span>
    </label>
  );
}

function More({ open, children }: { open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="border-t border-outline-variant pt-2">
      <summary className="mb-2 cursor-pointer rounded text-xs font-medium text-on-surface-variant hover:text-on-surface">More</summary>
      {children}
    </details>
  );
}

const NODE_ICON: Record<string, LucideIcon> = { text: Type, image: ImageIcon, swatch: Palette, link: Link2, spreadsheet: Table2, tracker: Sigma };
const NODE_NAME: Record<string, string> = { text: "Text", image: "Image", swatch: "Color", link: "Link", spreadsheet: "Spreadsheet", tracker: "Tracker" };

function NodeInspector({ boardId, node, onEditText, onDuplicate, onDelete }: { boardId: string; node: Node } & Actions) {
  const setData = useCanvasStore((s) => s.updateNodeData);
  const d = (node.data ?? {}) as NodeData;
  const [notes, setNotes] = useState(d.notes ?? "");
  const [tags, setTags] = useState((d.tags ?? []).join(", "));
  const [icons, setIcons] = useState<string[]>(d.icons ?? []);
  const [iconInput, setIconInput] = useState("");
  const [alt, setAlt] = useState(d.alt ?? "");
  const [linkUrl, setLinkUrl] = useState(d.url ?? "");
  const [linkTitle, setLinkTitle] = useState(d.title ?? "");
  const [linkImage, setLinkImage] = useState(d.image ?? "");
  const [varText, setVarText] = useState(d.varText ?? "");
  const [hadMore] = useState(!!(d.icons?.length || d.tags?.length || d.varText)); // start open only if there's something in it
  const [showVars, setShowVars] = useState(d.showVars ?? false);
  const [align, setAlign] = useState<"left" | "center" | "right">(d.align ?? "left");
  const [fontFamily, setFontFamily] = useState<"sans" | "serif" | "mono">(d.fontFamily ?? "sans");
  const [fontSize, setFontSize] = useState<number>(typeof d.fontSize === "number" ? d.fontSize : 14);

  const commit = (patch: Partial<NodeData>) => {
    setData(node.id, patch as Record<string, unknown>);
    void updateNodeData(boardId, node.id, patch as Record<string, unknown>);
  };
  // URL is schema-validated server-side (must be a valid URL), so only commit a parseable one.
  const commitUrl = () => {
    const u = linkUrl.trim();
    if (u && URL.canParse(u)) commit({ url: u });
  };
  const commitTags = () => commit({ tags: tags.split(",").map((t) => t.trim()).filter(Boolean) });
  const addIcon = () => {
    const v = iconInput.trim();
    if (!v) return;
    const next = [...icons, v].slice(0, 24);
    setIcons(next);
    setIconInput("");
    commit({ icons: next });
  };

  const saveSize = (e: React.SyntheticEvent<HTMLInputElement>) => void updateNodeData(boardId, node.id, { fontSize: Number(e.currentTarget.value) });

  return (
    <Panel
      title={NODE_NAME[node.type ?? ""] ?? "Card"}
      icon={NODE_ICON[node.type as string] ?? Type}
      actions={[
        ...(node.type === "text" ? [{ label: "Edit text", icon: Pencil, run: () => onEditText(node.id) }] : []),
        { label: "Duplicate", icon: Copy, run: () => onDuplicate(node.id) },
        { label: "Delete", icon: Trash2, run: () => onDelete({ node: node.id }) },
      ]}
    >
      {node.type === "text" && (
        <>
          <Seg
            label="Alignment"
            value={align}
            onChange={(v) => { setAlign(v); commit({ align: v }); }}
            options={[{ v: "left", label: "Left" }, { v: "center", label: "Center" }, { v: "right", label: "Right" }]}
          />
          <Seg
            label="Font"
            value={fontFamily}
            onChange={(v) => { setFontFamily(v); commit({ fontFamily: v }); }}
            options={[{ v: "sans", label: "Sans" }, { v: "serif", label: "Serif" }, { v: "mono", label: "Mono" }]}
          />
          <Slider
            label="Size"
            min={10}
            max={48}
            value={fontSize}
            shown={`${fontSize}px`}
            // live preview via the store; persist once on release so a drag isn't dozens of saves
            onChange={(e) => { const n = Number(e.target.value); setFontSize(n); setData(node.id, { fontSize: n }); }}
            onPointerUp={saveSize}
            onKeyUp={saveSize}
          />
        </>
      )}

      {node.type === "swatch" && (
        <Field label={`Color ${d.hex ?? ""}`}>
          <input
            type="color"
            value={d.hex ?? "#6d28d9"}
            onChange={(e) => commit({ hex: e.target.value })}
            className="h-9 w-full cursor-pointer rounded-control border border-outline-variant bg-surface"
          />
        </Field>
      )}

      {node.type === "image" && (
        <Field label="Caption / alt text">
          <input placeholder="What's in the picture?" value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={() => commit({ alt })} className={FIELD} />
        </Field>
      )}

      {node.type === "link" && (
        <>
          <Field label="Title">
            <input value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} onBlur={() => commit({ title: linkTitle.trim() || undefined })} placeholder="Card title (overrides the preview)" className={FIELD} />
          </Field>
          <Field label="Link URL">
            <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} onBlur={commitUrl} placeholder="https://…" className={FIELD} />
          </Field>
          <p className="mb-3 -mt-2 text-[10px] text-on-surface-variant">Tip: double-click the card to open it.</p>
          <Field label="Image URL">
            <input value={linkImage} onChange={(e) => setLinkImage(e.target.value)} onBlur={() => commit({ image: linkImage.trim() || undefined })} placeholder="Paste an image URL from the site" className={FIELD} />
          </Field>
          {linkImage.trim() && (
            // eslint-disable-next-line @next/next/no-img-element -- external thumbnail preview
            <img
              src={linkImage.trim()}
              alt=""
              className="mb-3 h-20 w-full rounded-control border border-outline-variant object-cover"
              onError={(e) => ((e.currentTarget.style.display = "none"))}
            />
          )}
        </>
      )}

      <Field label="Notes (hidden on the board)">
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => commit({ notes })} rows={4} placeholder="Longer notes, in Markdown" className={`resize-none ${FIELD}`} />
      </Field>

      <More open={hadMore}>
        {node.type === "text" && icons.length > 0 && (
          <div className="mb-1 flex flex-wrap gap-1">
            {icons.map((ic, i) => (
              <button
                key={i}
                onClick={() => {
                  const next = icons.filter((_, j) => j !== i);
                  setIcons(next);
                  commit({ icons: next });
                }}
                className="rounded bg-surface-variant px-1 text-sm"
                aria-label={`Remove ${ic}`}
                title="Remove"
              >
                {ic}
              </button>
            ))}
          </div>
        )}
        {node.type === "text" && (
          <Field label="Emoji">
            <input value={iconInput} onChange={(e) => setIconInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addIcon())} placeholder="Type one and press Enter" className={FIELD} />
          </Field>
        )}
        <Field label="Tags (comma-separated)">
          <input value={tags} onChange={(e) => setTags(e.target.value)} onBlur={commitTags} placeholder="reference, hero, v2" className={FIELD} />
        </Field>
        <Field label="Variables">
          <textarea value={varText} onChange={(e) => setVarText(e.target.value)} onBlur={() => commit({ varText: varText.slice(0, 500) })} rows={2} placeholder="$PricePer($40) • $UnitsReq(10)" className={`resize-none ${FIELD}`} />
        </Field>
        <p className="mb-2 -mt-2 text-[10px] leading-snug text-on-surface-variant">
          Write <code className="rounded bg-surface-variant px-1">$cost(30)</code> to track a number across the board.
        </p>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-on-surface-variant">
          <input
            type="checkbox"
            checked={showVars}
            onChange={(e) => {
              const v = e.target.checked;
              setShowVars(v);
              commit({ showVars: v });
            }}
            className="accent-primary"
          />
          Show variables on the card
        </label>
      </More>
    </Panel>
  );
}

type EdgeStyle = {
  color?: string;
  width?: number;
  lineStyle?: "flow" | "solid" | "dashed" | "dotted";
  routing?: "avoid" | "bezier" | "smoothstep" | "step" | "straight";
  avoidStyle?: "snake" | "curve";
  anchor?: "auto" | "fixed";
  waypoints?: { x: number; y: number }[];
  stub?: number;
  arrow?: "none" | "start" | "end" | "both";
  flowSpeed?: number;
};

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; label: string; name?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="mb-3" role="group" aria-label={label}>
      <span className="mb-1 block text-[11px] text-on-surface-variant" aria-hidden>{label}</span>
      <div className="flex overflow-hidden rounded-control border border-outline-variant">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          aria-label={o.name}
          title={o.name}
          onClick={() => onChange(o.v)}
          className={`flex-1 px-1.5 py-1 text-xs transition-colors ${
            value === o.v ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant hover:bg-surface-variant"
          }`}
        >
          {o.label}
        </button>
      ))}
      </div>
    </div>
  );
}

function EdgeInspector({ boardId, edge, onDelete }: { boardId: string; edge: Edge } & Pick<Actions, "onDelete">) {
  const updateEdge = useCanvasStore((s) => s.updateEdge);
  const d = (edge.data ?? {}) as EdgeStyle;
  const [label, setLabel] = useState(typeof edge.label === "string" ? edge.label : "");
  const [style, setStyle] = useState<EdgeStyle>({
    color: d.color ?? "#8b5cf6",
    width: d.width ?? 2,
    lineStyle: d.lineStyle ?? "flow",
    routing: d.routing ?? "avoid",
    avoidStyle: d.avoidStyle ?? "snake",
    anchor: d.anchor ?? "fixed",
    stub: d.stub ?? 32,
    arrow: d.arrow ?? "end",
    flowSpeed: d.flowSpeed ?? 1,
  });

  // Debounced persistence: the store update is immediate (live preview); the server action +
  // full-board cache bust is coalesced (color/width sliders fire many times per drag).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ data: Record<string, unknown>; animated: boolean } | null>(null);
  const flush = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (pending.current) {
      void updateEdgeStyle(boardId, edge.id, pending.current);
      pending.current = null;
    }
  };
  useEffect(() => () => flush(), []); // flush on unmount / selection change (key=edge.id remounts)

  const apply = (patch: Partial<EdgeStyle>) => {
    const next = { ...style, ...patch };
    setStyle(next);
    const color = next.color ?? "#8b5cf6";
    const marker = { type: MarkerType.ArrowClosed, color, width: 16, height: 16 };
    const a = next.arrow ?? "end";
    const animated = false; // AnimatedEdge animates itself (comet); RF's built-in animation is off
    updateEdge(edge.id, {
      data: patch,
      animated,
      markerEnd: a === "end" || a === "both" ? marker : undefined,
      markerStart: a === "start" || a === "both" ? marker : undefined,
    });
    pending.current = { data: { ...(pending.current?.data ?? {}), ...patch }, animated };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 300);
  };

  // Swap which node/anchor is the source vs the target (flips the connector end-for-end).
  const swap = () => {
    updateEdge(edge.id, {
      source: edge.target,
      target: edge.source,
      sourceHandle: edge.targetHandle,
      targetHandle: edge.sourceHandle,
    });
    void swapEdgeEnds(boardId, edge.id);
  };

  const small = "mb-3 flex w-full items-center justify-center gap-1.5 rounded-control border border-outline-variant px-2.5 py-1.5 text-xs text-on-surface-variant transition hover:bg-surface-variant hover:text-on-surface active:scale-[.98]";

  return (
    <Panel title="Connector" icon={Spline} actions={[{ label: "Delete", icon: Trash2, run: () => onDelete({ edge: edge.id }) }]}>
      <Field label="Label">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => {
            updateEdge(edge.id, { label: label || undefined });
            void updateEdgeLabel(boardId, edge.id, label);
          }}
          placeholder="flows to…"
          className={FIELD}
        />
      </Field>
      <Seg
        label="Direction"
        value={style.arrow ?? "end"}
        onChange={(v) => apply({ arrow: v })}
        options={[
          { v: "none", label: "—", name: "No arrow" },
          { v: "start", label: "←", name: "Arrow at the start" },
          { v: "end", label: "→", name: "Arrow at the end" },
          { v: "both", label: "↔", name: "Arrows at both ends" },
        ]}
      />
      <Seg
        label="Line type"
        value={style.lineStyle ?? "flow"}
        onChange={(v) => apply({ lineStyle: v })}
        options={[
          { v: "flow", label: "Flow" },
          { v: "solid", label: "Solid" },
          { v: "dashed", label: "Dashed" },
          { v: "dotted", label: "Dotted" },
        ]}
      />
      {(style.lineStyle ?? "flow") === "flow" && (
        <Slider label="Flow speed" min={0.25} max={3} step={0.25} value={style.flowSpeed ?? 1} shown={`${(style.flowSpeed ?? 1).toFixed(2)}×`} onChange={(e) => apply({ flowSpeed: Number(e.target.value) })} />
      )}
      <Field label="Color">
        <input type="color" value={style.color ?? "#8b5cf6"} onChange={(e) => apply({ color: e.target.value })} className="h-8 w-full cursor-pointer rounded-control border border-outline-variant bg-surface" />
      </Field>
      <Slider label="Width" min={1} max={8} value={style.width ?? 2} shown={String(style.width ?? 2)} onChange={(e) => apply({ width: Number(e.target.value) })} />

      <More>
        <button type="button" onClick={swap} className={small} title="Swap source and target ends">
          <ArrowLeftRight size={14} /> Swap ends
        </button>
        {(d.waypoints?.length ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => {
              updateEdge(edge.id, { data: { waypoints: [] } });
              void updateEdgeStyle(boardId, edge.id, { data: { waypoints: [] } });
            }}
            className={small}
            title="Remove all manual bends and return to auto-routing"
          >
            Clear bends ({d.waypoints?.length})
          </button>
        )}
        <Seg
          label="Ends"
          value={style.anchor ?? "fixed"}
          onChange={(v) => apply({ anchor: v })}
          options={[
            { v: "fixed", label: "Fixed" },
            { v: "auto", label: "Auto" },
          ]}
        />
        {(style.anchor ?? "fixed") === "auto" && (
          <p className="mb-3 -mt-2 text-[10px] text-on-surface-variant">Ends slide around each card, always facing the other end.</p>
        )}
        <Seg
          label="Routing"
          value={style.routing ?? "avoid"}
          onChange={(v) => apply({ routing: v })}
          options={[
            { v: "avoid", label: "Avoid" },
            { v: "bezier", label: "Curve" },
            { v: "smoothstep", label: "Elbow" },
            { v: "step", label: "Step" },
            { v: "straight", label: "Line" },
          ]}
        />
        {(style.routing ?? "avoid") === "avoid" && (
          <>
            <p className="mb-2 -mt-2 text-[10px] text-on-surface-variant">Curves normally, and bends around any card in its way.</p>
            <Seg
              label="Detour shape"
              value={style.avoidStyle ?? "snake"}
              onChange={(v) => apply({ avoidStyle: v })}
              options={[
                { v: "snake", label: "Snake" },
                { v: "curve", label: "Curve" },
              ]}
            />
            <Slider label="Approach" title="How far the line runs straight into or out of a card before it turns" min={16} max={64} step={4} value={style.stub ?? 32} shown={`${style.stub ?? 32}px`} onChange={(e) => apply({ stub: Number(e.target.value) })} />
          </>
        )}
      </More>
    </Panel>
  );
}
