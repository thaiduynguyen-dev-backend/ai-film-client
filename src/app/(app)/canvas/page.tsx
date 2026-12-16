"use client";

import "@xyflow/react/dist/style.css";
import "@/components/canvas/canvas.css";
import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Connection, type Edge, type Node, type Viewport } from "@xyflow/react";
import { Camera, Check, CircleHelp, Download, History as HistoryIcon, Images, Replace, Scissors, SkipForward, Film, ImageIcon, LayoutGrid, Music, Play, Plus, Search, Type, Video, Waypoints, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VideoEditor from "@/components/canvas/VideoEditor";
import { downloadUrl } from "@/lib/download";
import HistoryDialog from "@/components/canvas/HistoryDialog";
import { extractAudio, uploadClipVideo, videoMeta } from "@/lib/videoOps";
import { useTrims } from "@/lib/trims";
import ClipPanel from "@/components/canvas/ClipPanel";
import { CanvasCtx, type CanvasCtxValue } from "@/components/canvas/ctx";
import { nodeTypes } from "@/components/canvas/nodes";
import { useToast } from "@/components/Toast";
import { Btn } from "@/components/ui";
import { audioSeconds, checkAudio, checkImage, generateAssetImage, saveLastFrameAsset, uploadAssetAudio, uploadAssetImage, useAssetUrl } from "@/lib/assetImages";
import { useImageModel } from "@/lib/imageModels";
import VariantDialog, { type VariantInput } from "@/components/canvas/VariantDialog";
import { captureFrame, type FrameAt } from "@/lib/frameCapture";
import { buildEdges, buildNodes, clipNodeId, customNodeId, DIM, indexNames, viewOfClip, type ClipView } from "@/lib/canvasGraph";
import { useCanvasState, type CustomKind, type CustomNode } from "@/lib/canvasState";
import type { Clip } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useImportedScript, type ImportedPrompt } from "@/lib/scriptImport";
import { getClipRun, startClipRun } from "@/lib/clipWriter";
import { clipRunOf, MOCK_VIDEO, useRuns } from "@/lib/runs";
import { useArkMode } from "@/lib/arkMode";
import { costOf, usd, type ModelId } from "@/lib/ark";
import { useAlert, useConfirm } from "@/components/ConfirmDialog";
import BusyOverlay from "@/components/BusyOverlay";
import TrialView from "@/components/TrialView";
import AudioTrimDialog from "@/components/canvas/AudioTrimDialog";
import { cutAudio, shareSeconds } from "@/lib/audioCut";
import { useGenerateAsset } from "@/components/useGenerateAsset";
import { scriptContextOf, writeImagePrompt } from "@/lib/imagePrompt";
import { useProject } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";

const FIT_PAD = { top: "70px", bottom: "70px", left: "40px", right: "490px" } as const;

type FlowProps = {
  initialNodes: Node[];
  edges: Edge[];
  onOpen: (id: string) => void;
  onClose: () => void;
  onPersist: (pos: Record<string, { x: number; y: number }>) => void;
  onConnect: (c: Connection) => void;
  onEdgesDelete: (e: Edge[]) => void;
  onNodesDelete: (n: Node[]) => void;
  validate: (c: Connection | Edge) => boolean;
  onPaneMenu: (e: MouseEvent | React.MouseEvent) => void;
  onNodeMenu: (e: React.MouseEvent, n: Node) => void;
  viewport: Viewport | undefined;
  onView: (v: Viewport) => void;
  /** Đang kéo ảnh hoặc audio ngang qua tài sản (hoặc giọng) tên này; null khi rời đi */
  onHover: (name: string | null) => void;
  /** Thả ảnh/audio lên tài sản (hoặc giọng): gán file đó cho tài sản */
  onDropOn: (nodeId: string, targetName: string) => void;
  /** Danh sách node đang chọn đổi */
  onSelect: (ids: string[]) => void;
};

/** Điểm con trỏ của sự kiện kéo (chuột hoặc cảm ứng). */
const pointOf = (e: MouseEvent | TouchEvent | React.MouseEvent | React.TouchEvent) => {
  const t = "touches" in e ? (e.touches[0] ?? e.changedTouches[0]) : e;
  return { x: t.clientX, y: t.clientY };
};

function Flow({ initialNodes, edges, onOpen, onClose, onPersist, onConnect, onEdgesDelete, onNodesDelete, validate, onPaneMenu, onNodeMenu, viewport, onView, onHover, onDropOn, onSelect }: FlowProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const { getNode } = useReactFlow();
  const startPos = useRef<Record<string, { x: number; y: number }>>({});
  const hovered = useRef<string | null>(null);

  /**
   * Tài sản hoặc giọng nằm dưới con trỏ khi đang kéo một node ảnh (hoặc audio) tự thêm. Ảnh thả lên tài sản, audio thả lên giọng.
   * Dò theo con trỏ (không theo khung chồng nhau) để thả vào đâu là gán vào đó, không nhầm sang node bên cạnh.
   */
  const dropTargetOf = (e: MouseEvent | TouchEvent, dragged: Node) => {
    const want = dragged.type === "cimage" ? "asset" : dragged.type === "caudio" ? "voice" : null;
    if (!want) return null;
    const p = pointOf(e);
    for (const el of document.elementsFromPoint(p.x, p.y)) {
      const id = (el.closest(".react-flow__node") as HTMLElement | null)?.dataset.id;
      if (!id || id === dragged.id) continue;
      const n = getNode(id);
      if (n?.type === want) return { id, name: (n.data as { name: string }).name };
    }
    return null;
  };
  const setHover = (name: string | null) => { if (hovered.current !== name) { hovered.current = name; onHover(name); } };
  // Góc nhìn đầu tiên: khung tài sản và hai clip đầu, đủ lớn để đọc được chữ (nhìn cả tập thì dùng nút "Vừa khung")
  const first = initialNodes.filter((n) => n.id === "f:assets" || n.type === "clip").slice(0, 3).map((n) => ({ id: n.id }));
  return (
    <ReactFlow
      className="rf-theme"
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStart={(_, n) => { startPos.current[n.id] = { ...n.position }; }}
      onNodeDrag={(e, n) => setHover(dropTargetOf(e, n)?.name ?? null)}
      onNodeDragStop={(e, node, all) => {
        const hit = dropTargetOf(e, node);
        setHover(null);
        const keep = all.filter((n) => n.type !== "frame" && n.type !== "lane" && !(hit && n.id === node.id));
        if (hit) {
          // Thả lên tài sản: gán file, rồi đưa node ảnh về chỗ cũ (không để nó đè lên tài sản)
          const back = startPos.current[node.id];
          if (back) setNodes((ns) => ns.map((n) => (n.id === node.id ? { ...n, position: back } : n)));
          onDropOn(node.id, hit.name);
        }
        onPersist(Object.fromEntries(keep.map((n) => [n.id, n.position])));
      }}
      onSelectionChange={({ nodes: sel }) => onSelect(sel.map((n) => n.id))}
      multiSelectionKeyCode={["Shift", "Meta", "Control"]}
      onNodeClick={(_, n) => { if (n.type === "clip") onOpen((n.data as { id: string }).id); }}
      onPaneClick={onClose}
      onPaneContextMenu={onPaneMenu}
      onNodeContextMenu={onNodeMenu}
      onConnect={onConnect}
      onEdgesDelete={onEdgesDelete}
      onNodesDelete={onNodesDelete}
      isValidConnection={validate}
      defaultViewport={viewport}
      onMoveEnd={(_, v) => onView(v)}
      fitView={!viewport}
      fitViewOptions={{ padding: 0.06, maxZoom: 0.9, nodes: first }}
      minZoom={0.15}
      maxZoom={1.6}
      deleteKeyCode={["Backspace", "Delete"]}
      nodesConnectable
      onlyRenderVisibleElements
      elevateEdgesOnSelect
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="var(--line-strong)" />
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap
        position="bottom-right"
        pannable
        zoomable
        className="rf-minimap"
        nodeStrokeWidth={0}
        nodeColor={(n) => (n.type === "clip" ? "var(--accent)" : n.type === "frame" || n.type === "lane" ? "transparent" : "var(--subtle)")}
        maskColor="color-mix(in srgb, var(--bg) 70%, transparent)"
      />
    </ReactFlow>
  );
}

function CanvasInner() {
  const ep = useEpisode();
  const { project, episode } = useWorkspace();
  const { versions, saveVersion } = useProject();
  const { stored, setAssetImage, setAssetStatus, setVoiceFile, setPrompts, setImagePrompt } = useImportedScript();
  const cs0 = useCanvasState();
  const toast = useToast();
  const ask = useConfirm();
  const alertErr = useAlert();
  const { generate: genAsset, generating } = useGenerateAsset();
  const [trimA, setTrimA] = useState<string | null>(null);
  const [writingImg, setWritingImg] = useState<ReadonlySet<string>>(new Set());
  const runs = useRuns();
  const arkMode = useArkMode();
  const { trims, setTrim } = useTrims();
  const { fitView } = useReactFlow();

  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState<string | null>(null);
  const [trialOpen, setTrialOpen] = useState(false);
  const [resetN, setResetN] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const target = useRef("");
  const manyRef = useRef<HTMLInputElement>(null);
  const manyAt = useRef({ x: 0, y: 0 });
  /** Đang kéo file từ máy vào canvas */
  const [dragging, setDragging] = useState(false);
  /** Tài sản hoặc giọng sẽ nhận ảnh/audio đang kéo */
  const [dropName, setDropName] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; at: { x: number; y: number }; clip?: string } | null>(null);
  const [shoot, setShoot] = useState<{ clip: string; url: string } | null>(null);
  const [shooting, setShooting] = useState(false);
  const [hist, setHist] = useState<string | null>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef("");
  const [vp, setVp] = useState<{ ep: string; v: Viewport } | null>(null);
  const { screenToFlowPosition, getNode, getNodes, getViewport } = useReactFlow();
  // Thêm hoặc bớt node thì canvas dựng lại; chốt góc nhìn trước đó để màn hình không tự nhảy về chỗ khác
  const keepView = useCallback(() => setVp({ ep: episode, v: getViewport() }), [episode, getViewport]);
  const cs = useMemo(() => ({ ...cs0, addCustom: (n: CustomNode) => { keepView(); cs0.addCustom(n); }, removeCustom: (id: string) => { keepView(); cs0.removeCustom(id); } }), [cs0, keepView]);

  // Tên bạn đã đổi chỉ áp dụng trên canvas: tài sản/giọng của kịch bản mang tên mới, tên gốc vẫn giữ để tải ảnh lên đúng chỗ
  const rn = cs.saved.rename;
  const origOf = useCallback((n: string) => Object.keys(rn).find((k) => rn[k] === n) ?? n, [rn]);
  const assets = useMemo(() => ep.assets.map((a) => (rn[a.name] ? { ...a, name: rn[a.name] } : a)), [ep.assets, rn]);
  const voices = useMemo(() => ep.voices.map((v) => (rn[v.name] ? { ...v, name: rn[v.name] } : v)), [ep.voices, rn]);
  const names = useMemo(() => indexNames(assets, voices, cs.saved.custom), [assets, voices, cs.saved.custom]);
  const customMap = useMemo(() => new Map(cs.saved.custom.map((c) => [c.id, c])), [cs.saved.custom]);

  // Clip tự tạo trên canvas: prompt là một đoạn tự do, kết quả chạy cũng theo mô phỏng
  const freeClips = useMemo<Clip[]>(
    () => cs.saved.custom.filter((c) => c.kind === "video").map((c) => {
      const run = clipRunOf(runs.runs[c.id], runs.now);
      return {
        id: c.id, scene: "", dur: 5, shots: 1, refs: [], audio: [], risk: "Thấp", versions: 0, checks: [], blocks: {}, free: true, run,
        status: run ? (run.status === "running" ? "Đang chạy" : run.status === "failed" ? "Lỗi" : "Thành công") : "Nháp",
      };
    }),
    [cs.saved.custom, runs.runs, runs.now],
  );
  const allClips = useMemo(() => [...ep.clips, ...freeClips], [ep.clips, freeClips]);
  const views = useMemo(
    () => allClips.map((c) => viewOfClip(c, names, cs.saved, versions[c.id], project.ratio)),
    [allClips, names, cs.saved, versions, project.ratio],
  );
  const scriptViews = useMemo(() => views.filter((v) => !v.clip.free), [views]);
  const viewMap = useMemo(() => new Map<string, ClipView>(views.map((v) => [v.clip.id, v])), [views]);
  const openView = open ? viewMap.get(open) : undefined;
  const related = useMemo(() => new Set(openView?.refs ?? []), [openView]);
  const edges = useMemo(() => buildEdges(views, names, openView ? openView.clip.id : null), [views, names, openView]);

  // Node chỉ dựng lại khi cấu trúc đổi (thêm bớt clip, tài sản, giọng) hoặc khi xếp lại bố cục
  const structure = `${episode}|${resetN}|${ep.clips.map((c) => c.id).join()}|${assets.map((a) => a.name).join()}|${voices.map((v) => v.name).join()}|${cs.saved.custom.map((c) => `${c.id}${c.name}`).join()}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialNodes = useMemo(() => buildNodes(ep.clips, assets, voices, cs.saved, `Tập ${ep.tap ?? ""}`.trim()), [structure]);

  const openClip = useCallback((id: string) => {
    setOpen(id);
    const v = viewMap.get(id);
    const ids = [clipNodeId(id), ...(v?.refs ?? []).flatMap((n) => { const x = names.get(n); return x ? [x.nodeId] : []; })];
    setTimeout(() => fitView({ nodes: ids.map((nid) => ({ id: nid })), padding: FIT_PAD, duration: 450, maxZoom: 0.95 }), 40);
  }, [viewMap, names, fitView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { if (trialOpen) setTrialOpen(false); else { setOpen(null); setMenu(null); } } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trialOpen]);

  const pickImage = useCallback((name: string) => { target.current = name; fileRef.current?.click(); }, []);
  /** Tải một ảnh lên làm ảnh của tài sản (hoặc ảnh tự thêm) tên `name`. Trả về true nếu xong. */
  const putAssetImage = async (name: string, f: File): Promise<boolean> => {
    const why = await checkImage(f);
    if (why) { toast({ title: "Ảnh chưa dùng được", desc: `${f.name}: ${why}`, tone: "error" }); return false; }
    setBusy(name);
    try {
      const r = await uploadAssetImage(project.id, name, f);
      const mine = names.get(name)?.custom;
      if (mine) {
        cs.updateCustom(mine.id, { file: { key: r.key, fileName: f.name } });
        toast({ title: `Đã tải ảnh cho ${name}`, desc: "Ảnh tự thêm tính là tài sản đã duyệt, gõ @" + name + " trong prompt để dùng.", tone: "success" });
      } else {
        setAssetImage(origOf(name), { key: r.key, fileName: f.name });
        // Ảnh bạn tự tải lên coi như đã duyệt, không cần bấm Duyệt nữa
        setAssetStatus([origOf(name)], "Đã duyệt");
        toast({ title: `Đã tải ảnh cho ${name}`, desc: "Ảnh đã được duyệt, dùng được ngay cho clip.", tone: "success" });
      }
      return true;
    } catch (err) {
      toast({ title: "Không tải được ảnh", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
      return false;
    } finally {
      setBusy(null);
    }
  };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const name = target.current;
    if (!f || !name) return;
    await putAssetImage(name, f);
  };

  const approve = useCallback((name: string) => setAssetStatus([origOf(name)], "Đã duyệt"), [setAssetStatus, origOf]);

  const pickAudio = useCallback((name: string) => { target.current = name; audioRef.current?.click(); }, []);
  /** Tải một file audio lên làm giọng tên `name` (giọng của kịch bản hoặc audio tự thêm). */
  const putVoiceFile = async (name: string, f: File): Promise<boolean> => {
    const mine = names.get(name)?.custom;
    if (!mine && !names.get(name)?.voice) return false;
    const why = checkAudio(f);
    if (why) { toast({ title: "Audio chưa dùng được", desc: `${f.name}: ${why}`, tone: "error" }); return false; }
    setBusy(name);
    try {
      const r = await uploadAssetAudio(project.id, name, f);
      // Giọng của kịch bản lưu theo tên gốc trong kịch bản; node tự tạo lưu trên canvas
      if (mine) cs.updateCustom(mine.id, { file: { key: r.key, fileName: f.name } });
      else setVoiceFile(origOf(name), { key: r.key, fileName: f.name });
      toast({ title: `Đã tải audio cho ${name}`, desc: "Nối vào clip hoặc gõ @" + name + " trong prompt.", tone: "success" });
      return true;
    } catch (err) {
      toast({ title: "Không tải được audio", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
      return false;
    } finally {
      setBusy(null);
    }
  };
  const onAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const name = target.current;
    if (!f || !name) return;
    await putVoiceFile(name, f);
  };

  // ----- Nhập nhiều file, kéo thả từ máy vào canvas, kéo ảnh vào tài sản -----
  /** Tên tài sản/giọng ở node nằm dưới điểm (x, y) trên màn hình; chỉ tài sản và giọng của kịch bản, không tính node tự thêm. */
  const nameAt = (x: number, y: number): { name: string; kind: "asset" | "voice" } | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const id = (el.closest(".react-flow__node") as HTMLElement | null)?.dataset.id;
      const n = id ? getNode(id) : undefined;
      if (n?.type === "asset" || n?.type === "voice") return { name: (n.data as { name: string }).name, kind: n.type };
    }
    return null;
  };

  /**
   * Nhập nhiều file vào canvas: mỗi ảnh thành một node ảnh, mỗi audio thành một node âm thanh, xếp lưới từ điểm `at`.
   * Nếu thả đúng lên một tài sản (hoặc giọng) và chỉ có một file hợp loại thì gán thẳng cho tài sản đó.
   */
  const importFiles = async (files: File[], at: { x: number; y: number }, hit?: { name: string; kind: "asset" | "voice" } | null) => {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    const auds = files.filter((f) => /^audio\//.test(f.type) || /\.(mp3|wav)$/i.test(f.name));
    const skipped = files.length - imgs.length - auds.length;
    if (files.length > 24) { toast({ title: "Nhiều file quá", desc: "Mỗi lần nhập tối đa 24 file. Chia làm nhiều lần.", tone: "error" }); return; }
    if (!imgs.length && !auds.length) { toast({ title: "Không có file dùng được", desc: "Chỉ nhận ảnh PNG, JPG, WEBP và audio MP3, WAV.", tone: "error" }); return; }
    if (hit && files.length === 1) {
      if (hit.kind === "asset" && imgs.length) { await putAssetImage(hit.name, imgs[0]); return; }
      if (hit.kind === "voice" && auds.length) { await putVoiceFile(hit.name, auds[0]); return; }
    }
    const used = new Set(names.keys());
    const nextId = (p: string, extra: number) => cs.saved.custom.reduce((m, c) => (c.id.startsWith(p) ? Math.max(m, Number(c.id.slice(p.length)) || 0) : m), 0) + extra;
    // Giữ tên theo file đã đặt (bỏ đuôi, bỏ dấu, chỉ giữ chữ và số vì tên tham chiếu không cho ký tự khác). Trùng thì thêm số, file không có tên dùng được thì dùng Img/Audio.
    const refName = (f: File, fallback: string) => {
      const stem = f.name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[\s-]+/g, "_").replace(/[^A-Za-z0-9_]/g, "").replace(/^_+|_+$/g, "").slice(0, 60);
      return /^[A-Za-z]/.test(stem) ? stem : stem ? `${fallback}${stem}` : fallback;
    };
    const fresh = (base: string) => {
      if (!used.has(base)) { used.add(base); return base; }
      let i = 2;
      while (used.has(`${base}${i}`)) i++;
      used.add(`${base}${i}`);
      return `${base}${i}`;
    };
    const { assetW, assetH } = DIM;
    let ok = 0, bad = 0, ni = 0, na = 0;
    const total = imgs.length + auds.length;
    setBusy("import");
    try {
      for (const f of [...imgs, ...auds]) {
        const isImg = f.type.startsWith("image/");
        const k = ok + bad;
        const x = at.x + (k % 4) * (assetW + 24), y = at.y + Math.floor(k / 4) * (assetH + 24);
        const name = fresh(refName(f, isImg ? "Img" : "Audio"));
        try {
          if (isImg) {
            const why = await checkImage(f);
            if (why) throw new Error(why);
            const r = await uploadAssetImage(project.id, name, f);
            cs.addCustom({ id: `i${nextId("i", ++ni)}`, kind: "image", name, x, y, file: { key: r.key, fileName: f.name } });
          } else {
            const why = checkAudio(f);
            if (why) throw new Error(why);
            const r = await uploadAssetAudio(project.id, name, f);
            cs.addCustom({ id: `a${nextId("a", ++na)}`, kind: "audio", name, x, y, file: { key: r.key, fileName: f.name } });
          }
          ok++;
        } catch (err) {
          bad++;
          used.delete(name);
          toast({ title: `Không nhập được ${f.name}`, desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
        }
      }
    } finally {
      setBusy(null);
    }
    if (ok) toast({ title: `Đã nhập ${ok}/${total} file vào canvas`, desc: `Mỗi file là một node tên Img1, Img2… (đổi tên bằng bút trên node). Kéo ảnh thả lên một tài sản để gán làm ảnh của tài sản đó.${skipped ? ` Bỏ qua ${skipped} file không phải ảnh hoặc audio.` : ""}`, tone: "success" });
  };

  /** Bạn kéo node ảnh (hoặc audio) tự thêm thả lên một tài sản (hoặc giọng): gán file đó cho tài sản. */
  const dropOn = async (nodeId: string, targetName: string) => {
    const cid = nodeId.startsWith("x:") ? nodeId.slice(2) : "";
    const c = cs.saved.custom.find((x) => x.id === cid);
    if (!c) return;
    const info = names.get(targetName);
    if (!c.file) { toast({ title: `${c.name} chưa có file`, desc: "Tải ảnh lên node này trước rồi mới gán được.", tone: "error" }); return; }
    if (c.kind === "image" && info?.kind === "asset") {
      if (info.asset?.image && !(await ask({ title: `Thay ảnh của ${targetName}?`, desc: `${targetName} đang có ảnh. Ảnh ${c.name} sẽ thay vào, ảnh cũ không còn dùng cho tài sản này.`, tone: "warn", confirmLabel: "Thay ảnh" }))) return;
      setAssetImage(origOf(targetName), c.file);
      setAssetStatus([origOf(targetName)], "Đã duyệt");
      toast({ title: `Đã gán ${c.name} làm ảnh của ${targetName}`, desc: `Ảnh đã duyệt, dùng được ngay cho clip. Node ${c.name} vẫn còn trên canvas, xóa nếu không cần.`, tone: "success" });
    } else if (c.kind === "audio" && info?.kind === "voice") {
      setVoiceFile(origOf(targetName), c.file);
      toast({ title: `Đã gán ${c.name} làm giọng của ${targetName}`, desc: `Node ${c.name} vẫn còn trên canvas, xóa nếu không cần.`, tone: "success" });
    } else {
      toast({ title: "Không gán được", desc: c.kind === "image" ? "Ảnh chỉ thả được lên tài sản (nhân vật, địa điểm, đạo cụ…)." : "Audio chỉ thả được lên giọng.", tone: "error" });
    }
  };

  /** Các ảnh/audio tự thêm đang được chọn (kéo khung hoặc giữ Shift rồi bấm) */
  const [picked, setPicked] = useState<string[]>([]);
  /** Node đang chọn dùng làm tham chiếu: tài sản và giọng của tập, hoặc ảnh/audio tự thêm */
  const pickedRefs = useMemo(
    () => picked.flatMap((id) => {
      const m = /^([av]|x):(.+)$/.exec(id);
      if (!m) return [];
      if (m[1] === "x") { const c = customMap.get(m[2]); return c && (c.kind === "image" || c.kind === "audio") && c.file ? [{ name: c.name, nodeId: id, x: c.x, y: c.y }] : []; }
      return [{ name: m[2], nodeId: id, x: 0, y: 0 }];
    }),
    [picked, customMap],
  );
  /** Tạo một clip tự do bên cạnh các ảnh đã chọn, prompt có sẵn @Tên của từng ảnh, rồi mở bảng soạn */
  const clipFromPicked = () => {
    if (!pickedRefs.length) return;
    const all = cs.saved.custom;
    const k = all.reduce((m, c) => (c.id.startsWith("V") ? Math.max(m, Number(c.id.slice(1)) || 0) : m), 0) + 1;
    const pos = pickedRefs.map((c) => getNode(c.nodeId)?.position ?? { x: c.x, y: c.y });
    const x = Math.max(...pos.map((p) => p.x)) + DIM.assetW + 90;
    const y = Math.min(...pos.map((p) => p.y));
    const id = `V${k}`;
    cs.addCustom({ id, kind: "video", name: id, x, y });
    const tags = pickedRefs.map((c) => `@${c.name}`).join(", ");
    cs.setDraft(id, `Shot 1, 5 s: ${tags}. Mô tả hành động, góc máy và thoại ở đây (viết tiếng Anh).`);
    setTimeout(() => setOpen(id), 60);
    toast({ title: `Đã tạo ${id} từ ${pickedRefs.length} tài sản`, desc: "Prompt đã có sẵn @Tên của các node đã chọn. Sửa phần mô tả rồi bấm Tạo clip.", tone: "success" });
  };

  /** Tạo ảnh khác bằng Seedream từ ảnh của một tài sản hoặc node ảnh (có thể lấy ảnh gốc làm tham chiếu) */
  const [variant, setVariant] = useState<string | null>(null);
  const [genNames, setGenNames] = useState<Set<string>>(() => new Set());
  const [imgModel] = useImageModel();
  const variantInfo = variant ? names.get(variant) : undefined;
  const variantKey = variantInfo?.asset?.image?.key;
  const variantUrl = useAssetUrl(variantKey);
  /** Ô trống gần `from` nhất để đặt node ảnh mới, không đè lên node nào đang có (ưu tiên bên phải, rồi xuống hàng dưới) */
  const freeSpotNear = (from: { x: number; y: number }) => {
    const boxes = getNodes().filter((n) => n.type !== "frame" && n.type !== "lane").map((n) => ({ x: n.position.x, y: n.position.y, w: n.measured?.width ?? DIM.assetW, h: n.measured?.height ?? DIM.assetH }));
    return freeSpotIn(from, boxes);
  };
  const freeSpotIn = (from: { x: number; y: number }, boxes: { x: number; y: number; w: number; h: number }[]) => {
    const stepX = DIM.assetW + 24, stepY = DIM.assetH + 24;
    const cand: { x: number; y: number; d: number }[] = [];
    for (let r = 0; r <= 8; r++) for (let c = -3; c <= 8; c++) if (r > 0 || c > 0) cand.push({ x: from.x + c * stepX, y: from.y + r * stepY, d: r * 2 + Math.abs(c) + (c < 0 ? 1 : 0) });
    cand.sort((a, b) => a.d - b.d);
    const hit = (p: { x: number; y: number }) => boxes.some((b) => p.x < b.x + b.w + 12 && p.x + DIM.assetW + 12 > b.x && p.y < b.y + b.h + 12 && p.y + DIM.assetH + 12 > b.y);
    return cand.find((p) => !hit(p)) ?? { x: from.x + stepX, y: from.y + stepY * 9 };
  };
  /** Xếp lại: ngoài đưa tài sản và clip về chỗ gốc, gỡ luôn các node tự thêm đang đè lên node khác (đẩy sang ô trống gần nhất) */
  const relayout = () => {
    const sizeOf = (k: string) => (k === "video" ? { w: DIM.clipW, h: DIM.clipH } : { w: DIM.assetW, h: DIM.assetH });
    const base = buildNodes(ep.clips, assets, voices, { ...cs.saved, pos: {}, custom: [] }, `Tập ${ep.tap ?? ""}`.trim())
      .filter((n) => n.type !== "frame" && n.type !== "lane")
      .map((n) => ({ x: n.position.x, y: n.position.y, ...(n.type === "clip" ? { w: DIM.clipW, h: DIM.clipH } : n.type === "voice" ? { w: DIM.assetW, h: DIM.voiceH } : { w: DIM.assetW, h: DIM.assetH }) }));
    const placed = [...base];
    const hit = (p: { x: number; y: number }, z: { w: number; h: number }) => placed.some((b) => p.x < b.x + b.w + 8 && p.x + z.w + 8 > b.x && p.y < b.y + b.h + 8 && p.y + z.h + 8 > b.y);
    let moved = 0;
    for (const c of cs.saved.custom) {
      const z = sizeOf(c.kind);
      let at = { x: c.x, y: c.y };
      if (hit(at, z)) { at = freeSpotIn(at, placed); cs0.updateCustom(c.id, { x: at.x, y: at.y }); moved++; }
      placed.push({ ...at, ...z });
    }
    cs.resetLayout();
    setVp(null);
    setResetN((n) => n + 1);
    setOpen(null);
    if (moved) toast({ title: `Đã gỡ đè ${moved} node`, desc: "Các node tự thêm đang nằm chồng lên node khác được dời sang ô trống gần nhất.", tone: "success" });
  };
  const submitVariant = async (v: VariantInput) => {
    const src = variant;
    const info = src ? names.get(src) : undefined;
    if (!src || !info) return;
    if (v.mode === "replace") {
      // Tạo lại chính node này: ảnh cũ giữ tới khi ảnh mới xong, lỗi thì ảnh cũ còn nguyên
      const useRef = v.useRef && !!variantKey;
      setGenNames((s) => new Set(s).add(src));
      setVariant(null);
      try {
        const r = await generateAssetImage(project.id, src, v.prompt, v.ratio, v.model, useRef && variantKey ? [variantKey] : []);
        const file = { key: r.key, fileName: `${src}-seedream.png` };
        if (info.custom) cs.updateCustom(info.custom.id, { file });
        else { setAssetImage(origOf(src), file); }
        toast({ title: `Đã tạo lại ${src}`, desc: info.custom ? (useRef ? "Dùng ảnh cũ làm tham chiếu, ảnh mới đã thay vào node." : "Tạo từ prompt, ảnh mới đã thay vào node.") : "Ảnh tài sản đã thay, đang ở trạng thái Chờ duyệt: xem rồi duyệt.", tone: "success" });
      } catch (e) {
        void alertErr({ title: `Không tạo lại được ${src}`, desc: "BytePlus hoặc máy chủ từ chối. Ảnh cũ còn nguyên, không bị tính phí.", detail: (e as Error).message });
      } finally {
        setGenNames((s) => { const n = new Set(s); n.delete(src); return n; });
      }
      return;
    }
    let i = 1;
    while (names.has(`Img${i}`)) i++;
    const name = `Img${i}`;
    // Node mới hiện ngay (chưa có ảnh, quay hiệu ứng đang tạo); đóng hộp thoại để bạn làm việc khác
    const all = cs.saved.custom;
    const id = `i${all.reduce((m, c) => (c.id.startsWith("i") ? Math.max(m, Number(c.id.slice(1)) || 0) : m), 0) + 1}`;
    const pos = getNode(info.nodeId)?.position ?? { x: 0, y: 0 };
    const useRef = v.useRef && !!variantKey;
    const refKey = variantKey;
    const spot = freeSpotNear(pos);
    cs.addCustom({ id, kind: "image", name, x: spot.x, y: spot.y, from: `tạo từ ${src}` });
    setGenNames((s) => new Set(s).add(name));
    setVariant(null);
    try {
      const r = await generateAssetImage(project.id, name, v.prompt, v.ratio, v.model, useRef && refKey ? [refKey] : []);
      cs.updateCustom(id, { file: { key: r.key, fileName: `${name}-seedream.png` } });
      toast({ title: `Đã tạo ${name} từ ${src}`, desc: useRef ? `Dùng ${src} làm tham chiếu. Ảnh mới là node ${name} cạnh ảnh gốc.` : `Tạo từ prompt, không dùng tham chiếu. Ảnh mới là node ${name}.`, tone: "success" });
    } catch (e) {
      cs.removeCustom(id);
      void alertErr({ title: "Không tạo được ảnh", desc: "BytePlus hoặc máy chủ từ chối. Không bị tính phí.", detail: (e as Error).message });
    } finally {
      setGenNames((s) => { const n = new Set(s); n.delete(name); return n; });
    }
  };

  const pickMany = (at: { x: number; y: number }) => { manyAt.current = at; setMenu(null); manyRef.current?.click(); };

  /** Đổi tên tham chiếu. Trả về lý do nếu không đổi được. */
  const rename = useCallback((name: string, next: string): string | null => {
    const fail = (desc: string) => { toast({ title: "Chưa đổi được tên", desc, tone: "error" }); return desc; };
    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(next)) return fail("Tên chỉ gồm chữ, số và gạch dưới, không dấu, bắt đầu bằng chữ (ví dụ Mara_Voice).");
    if (names.has(next) || Object.keys(rn).includes(next)) return fail(`Đã có tài sản tên ${next}.`);
    const mine = names.get(name)?.custom;
    cs.renameRef(name, next, mine?.id);
    toast({ title: `Đã đổi ${name} thành ${next}`, desc: `Các @${name} trong mô tả đã đổi theo. Chỉ áp dụng trên canvas.`, tone: "success" });
    return null;
  }, [names, rn, cs, toast]);

  // ----- Tạo node, chụp khung hình -----
  const createNode = useCallback((kind: CustomKind, at: { x: number; y: number }) => {
    const all = cs.saved.custom;
    const next = (p: string) => all.reduce((m, c) => (c.id.startsWith(p) ? Math.max(m, Number(c.id.slice(p.length)) || 0) : m), 0) + 1;
    const free = (base: string) => { let i = 1; while (names.has(`${base}${i}`)) i++; return `${base}${i}`; };
    let n: CustomNode;
    if (kind === "video") { const k = next("V"); n = { id: `V${k}`, kind, name: `V${k}`, x: at.x, y: at.y }; }
    else if (kind === "image") n = { id: `i${next("i")}`, kind, name: free("Img"), x: at.x, y: at.y };
    else if (kind === "audio") n = { id: `a${next("a")}`, kind, name: free("Audio"), x: at.x, y: at.y };
    else n = { id: `t${next("t")}`, kind, name: "Văn bản", x: at.x, y: at.y, text: "" };
    cs.addCustom(n);
    setMenu(null);
    if (kind === "video") setTimeout(() => setOpen(n.id), 60);
  }, [cs, names]);

  /** Nối ảnh bối cảnh vào clip: tham chiếu của clip tính từ @Tên trong mô tả, nên chèn một dòng gọi ảnh vào mô tả */
  const attachScene = useCallback((clip: string, name: string, from: string) => {
    const v = viewMap.get(clip);
    if (!v) return;
    if (!v.refs.includes(name)) {
      const line = `Scene continues from ${from}: setting and character positions as in @${name}.`;
      cs.setDraft(clip, v.text.trim() ? `${v.text.trimEnd()}\n${line}` : line);
    }
    toast({ title: `Đã dùng cảnh cuối ${from} làm bối cảnh cho ${clip}`, desc: `Đã thêm dòng gọi @${name} vào cuối mô tả, bạn sửa hoặc chuyển lên đầu nếu muốn. Ảnh hiện trong "Tham chiếu của clip".`, tone: "success" });
  }, [viewMap, cs, toast]);

  const shootFrame = useCallback(async (clipId: string, at: FrameAt, linkClip?: string) => {
    const v = viewMap.get(clipId);
    const url = v?.clip.run?.videoUrl;
    if (!url) return;
    setShooting(true);
    try {
      // Khung cuối của clip thật: lấy bản gốc BytePlus trả về (bản chụp lại từ video bị BytePlus coi là mặt người thật)
      const lastTask = at === "last" ? v?.clip.run?.lastTaskId : undefined;
      const file = lastTask ? null : await captureFrame(url, at);
      if (file) {
        const why = await checkImage(file);
        if (why) throw new Error(why);
      }
      const tag = at === "first" ? "First" : at === "last" ? "Last" : `At${Math.round(at * 10)}`;
      let name = `${clipId}${tag}`, i = 1;
      while (names.has(name)) name = `${clipId}${tag}${++i}`;
      const r = lastTask ? await saveLastFrameAsset(project.id, lastTask, name) : await uploadAssetImage(project.id, name, file!);
      const pos = getNode(clipNodeId(clipId))?.position ?? { x: 0, y: 0 };
      const all = cs.saved.custom;
      const id = `i${all.reduce((m, c) => (c.id.startsWith("i") ? Math.max(m, Number(c.id.slice(1)) || 0) : m), 0) + 1}`;
      const taken = all.filter((c) => c.from?.startsWith(`${clipId} · `)).length;
      const label = at === "first" ? "đầu" : at === "last" ? "cuối" : `${at.toFixed(1)}s`;
      cs.addCustom({ id, kind: "image", name, x: pos.x + DIM.clipW + 70 + (taken % 2) * (DIM.assetW + 24), y: pos.y + 20 + Math.floor(taken / 2) * (DIM.assetH + 24), file: { key: r.key, fileName: file?.name ?? `${name}.png` }, from: `${clipId} · ${label}` });
      if (linkClip) {
        attachScene(linkClip, name, clipId);
        return;
      }
      toast({ title: `Đã chụp khung ${label} của ${clipId}`, desc: `Ảnh tên ${name}, tính là tài sản ảnh đã duyệt. Nối vào clip khác hoặc gõ @${name} trong prompt. Bấm bút trên node để đổi tên.`, tone: "success" });
    } catch (err) {
      toast({ title: "Không chụp được khung hình", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setShooting(false);
    }
  }, [viewMap, names, project.id, getNode, cs, toast, attachScene]);

  const editVideo = useCallback((clipId: string) => {
    const url = viewMap.get(clipId)?.clip.run?.videoUrl;
    if (url) setShoot({ clip: clipId, url });
  }, [viewMap]);

  // ----- Thao tác trên video: tách audio, thay video, tải xuống -----
  const audioOf = useCallback(async (clipId: string) => {
    const v = viewMap.get(clipId);
    const task = v?.clip.run?.exportTaskId;
    if (!task) { toast({ title: "Chưa tách được audio", desc: "Chỉ clip gửi thật (hoặc video tải lên) mới có file để tách. Clip mô phỏng không có âm thanh thật.", tone: "error" }); return; }
    setShooting(true);
    try {
      let name = `${clipId}Audio`, i = 1;
      while (names.has(name)) name = `${clipId}Audio${++i}`;
      const r = await extractAudio(task, project.id, name, trims[clipId]);
      const pos = getNode(clipNodeId(clipId))?.position ?? { x: 0, y: 0 };
      const all = cs.saved.custom;
      const id = `a${all.reduce((m, c) => (c.id.startsWith("a") ? Math.max(m, Number(c.id.slice(1)) || 0) : m), 0) + 1}`;
      const taken = all.filter((c) => c.from?.startsWith(`${clipId} · `)).length;
      cs.addCustom({ id, kind: "audio", name, x: pos.x + DIM.clipW + 70, y: pos.y + 20 + taken * (DIM.assetH + 24), file: { key: r.key, fileName: `${name}.mp3` }, from: `${clipId} · audio` });
      toast({ title: `Đã tách audio của ${clipId}`, desc: `Thành node âm thanh tên ${name}${trims[clipId] ? " (đúng đoạn đã cắt)" : ""}. Gõ @${name} trong prompt hoặc nối vào clip khác.`, tone: "success" });
    } catch (err) {
      toast({ title: "Không tách được audio", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setShooting(false);
    }
  }, [viewMap, names, project.id, trims, getNode, cs, toast]);

  const pickVideo = useCallback((clipId: string) => { replaceTarget.current = clipId; videoRef.current?.click(); }, []);
  const onVideoFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const clipId = replaceTarget.current;
    if (!f || !clipId) return;
    if (!(await ask({ title: `Thay video của ${clipId}?`, desc: "Video bạn chọn thành bản hiện tại của clip (giá 0). Các bản cũ vẫn còn trong Lịch sử, dùng lại được bất cứ lúc nào.", confirmLabel: "Thay video" }))) return;
    setBusy(clipId);
    try {
      const meta = await videoMeta(f);
      const view = viewMap.get(clipId);
      const t = await uploadClipVideo(project.id, clipId, (runs.runs[clipId]?.length ?? 0) + 1, project.ratio, f);
      runs.addUpload(clipId, t, { fileName: f.name, dur: meta.dur || view?.clip.dur || 0, res: meta.h >= 1000 ? "1080p" : meta.h >= 700 ? "720p" : "480p" });
      toast({ title: `Đã thay video của ${clipId}`, desc: "Ghép và xuất sẽ dùng video này. Bản cũ còn trong Lịch sử.", tone: "success" });
    } catch (err) {
      toast({ title: "Không thay được video", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setBusy(null);
    }
  }, [ask, viewMap, project.id, project.ratio, runs, toast]);

  // Thêm node ở giữa vùng đang nhìn (nút + ở thanh công cụ dưới)
  const addAtCenter = (kind: CustomKind) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    createNode(kind, screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 }));
  };
  const openMenu = (e: MouseEvent | React.MouseEvent, clip?: string) => {
    e.preventDefault();
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    setMenu({ x: Math.min(e.clientX - r.left, r.width - 210), y: Math.min(e.clientY - r.top, r.height - (clip ? 150 : 200)), at: screenToFlowPosition({ x: e.clientX, y: e.clientY }), clip });
  };
  const onNodeMenu = (e: React.MouseEvent, n: Node) => {
    if (n.type !== "clip") return;
    const id = (n.data as { id: string }).id;
    if (viewMap.get(id)?.clip.run?.videoUrl) openMenu(e, id);
  };
  // Tạo clip: mô phỏng (mặc định, video giả, không tốn tiền) hoặc gửi thật BytePlus (công tắc trên thanh đầu, tốn tiền thật)
  const send = useCallback(async (id: string) => {
    const v = viewMap.get(id);
    if (!v || !v.ready) return;
    const model = v.opts.draft ? "2.5" : v.opts.model;
    const dur = v.opts.dur && v.opts.dur > 0 ? v.opts.dur : v.clip.dur;
    const o = { draft: v.opts.draft, model, res: v.opts.res, dur, cost: v.cost } as const;
    if (!arkMode.real) {
      runs.start(id, o);
      toast({ title: `Đang tạo ${id} (mô phỏng)`, desc: "Video giả, không gọi BytePlus, không tốn tiền. Khoảng 6 giây.", tone: "success" });
      return;
    }
    // Gửi thật: tài sản phải có file trên R2, theo đúng thứ tự tham chiếu của clip
    const images: { name: string; key: string }[] = [];
    const audios: { name: string; key: string }[] = [];
    const missing: string[] = [];
    for (const n of v.refs) {
      const info = names.get(n);
      if (!info) continue;
      if (info.kind === "asset") { const k = info.asset?.image?.key; if (k) images.push({ name: n, key: k }); else missing.push(n); }
      else { const k = info.voice?.file?.key; if (k) audios.push({ name: n, key: k }); else missing.push(`${n} (audio)`); }
    }
    if (missing.length) {
      toast({ title: `Chưa gửi thật được ${id}`, desc: `Thiếu file đã tải lên cho: ${missing.join(", ")}. Tải ảnh hoặc audio lên node đó rồi thử lại.`, tone: "warn" });
      return;
    }
    // Seedance 2.0 (chế độ tham chiếu) chỉ nhận tổng audio tham chiếu tối đa 15,2 giây: kiểm trước để khỏi gửi rồi mới bị từ chối
    if (audios.length && model.startsWith("2.0")) {
      const secs = await Promise.all(audios.map((a) => audioSeconds(a.key)));
      const total = secs.reduce<number>((s, x) => s + (x ?? 0), 0);
      if (total > 15.2) {
        const keep = shareSeconds(secs.map((x) => x ?? 0), 15);
        const cut = await ask({
          title: `Audio của ${id} dài ${total.toFixed(1)} giây, quá 15,2 giây`,
          desc: `Seedance ${model} chỉ nhận tổng audio tham chiếu tối đa 15,2 giây mỗi clip. Tool cắt gọn từng giọng cho vừa (lấy đoạn đầu có tiếng) và chỉ dùng bản cắt cho lần gửi này. File giọng gốc không đổi.`,
          tone: "warn",
          rows: audios.map((a, i) => ({ label: a.name, value: `${secs[i] != null ? secs[i]!.toFixed(1) : "?"}s → ${keep[i].toFixed(1)}s` })),
          note: "Muốn giữ đoạn khác của giọng thì Hủy rồi cắt bằng nút cái kéo trên node giọng, hoặc gỡ bớt giọng không nói trong clip này.",
          confirmLabel: "Tự cắt rồi tiếp tục",
        });
        if (!cut) return;
        try {
          for (let i = 0; i < audios.length; i++) {
            if ((secs[i] ?? 0) <= keep[i] + 0.05) continue;
            const f = await cutAudio(audios[i].key, keep[i]);
            const r = await uploadAssetAudio(project.id, `${id}_${audios[i].name}_cut`, f);
            audios[i] = { ...audios[i], key: r.key };
          }
        } catch (err) {
          void alertErr({ title: `Không tự cắt được audio của ${id}`, desc: "Chưa gửi gì, không tốn tiền.", detail: (err as Error).message, note: "Cắt tay bằng nút cái kéo trên node giọng, hoặc kiểm tra R2 đã bật CORS." });
          return;
        }
      }
    }
    const label = v.opts.draft ? "bản thử 480p" : v.opts.res;
    // Clip nối tiếp clip trước mà chưa lấy khung cuối làm bối cảnh: báo rõ trước khi tốn tiền
    const pi = ep.clips.findIndex((c) => c.id === id);
    const pv = pi > 0 ? viewMap.get(ep.clips[pi - 1].id) : undefined;
    const chained = !!pv && v.refs.some((n) => names.get(n)?.custom?.from === `${pv.clip.id} · cuối`);
    const chainWarn = pv && !chained
      ? (pv.clip.run?.videoUrl
        ? `Chưa nối khung cuối của ${pv.clip.id} làm bối cảnh. Hủy, mở clip rồi bấm "Dùng khung cuối làm bối cảnh" nếu cần liền mạch. `
        : `${pv.clip.id} chưa tạo xong nên chưa có khung cuối: clip này sẽ không bắt nhịp theo ${pv.clip.id} (gửi song song). Hủy và chờ ${pv.clip.id} xong nếu cần liền mạch. `)
      : "";
    const ok = await ask({
      title: `Gửi ${id} lên BytePlus?`,
      desc: "Lệnh sẽ được gửi thật và tốn tiền thật.",
      tone: "danger",
      rows: [
        { label: "Model", value: `Seedance ${model}` },
        { label: "Chất lượng", value: label },
        { label: "Độ dài", value: `${dur} giây` },
        { label: "Tham chiếu", value: `${images.length} ảnh, ${audios.length} audio` },
      ],
      amount: usd(v.cost),
      note: `${chainWarn}Tiền trừ vào tài khoản BytePlus. Clip bị lỗi hoặc bị chặn kiểm duyệt thì không tính phí.`,
      confirmLabel: chainWarn ? "Vẫn gửi" : "Gửi thật",
    });
    if (!ok) return;
    setBusy(id);
    try {
      await runs.startReal(id, o, { project: project.id, episode, clip: id, prompt: v.text, model, res: v.opts.res, draft: v.opts.draft, dur, ratio: project.ratio, images, audios });
      toast({ title: `Đã gửi ${id} lên BytePlus`, desc: "Thường mất vài phút. Có thể mở trang khác, tool vẫn theo dõi.", tone: "success" });
    } catch (err) {
      const raw = (err as Error).message;
      // BytePlus chỉ nói "content[n]": đổi thành tên ảnh để biết ảnh nào bị chặn (content[0] là prompt, ảnh bắt đầu từ content[1])
      const named = raw.replace(/content\[(\d+)\]/g, (m, n: string) => { const im = images[Number(n) - 1]; return im ? `${im.name}` : m; });
      const real = /RealPerson|real person|SensitiveContent/i.test(raw);
      void alertErr({
        title: `Không gửi được ${id}`,
        desc: real ? "BytePlus chặn ảnh tham chiếu vì nhận ra giống mặt người thật. Không bị tính phí." : "BytePlus hoặc máy chủ từ chối lệnh gửi. Không bị tính phí.",
        detail: named === raw ? raw : `${named}

— Nguyên văn —
${raw}`,
        note: real ? "Dùng ảnh nhân vật do model BytePlus tạo, nhân vật số có sẵn, hoặc ảnh đã đăng ký asset:// có cấp phép (ảnh nhân vật là ảnh thật hoặc giống người thật sẽ bị chặn)." : undefined,
      });
    } finally {
      setBusy(null);
    }
  }, [viewMap, runs, toast, ask, alertErr, arkMode.real, names, project.id, project.ratio, episode, ep.clips]);
  const finalize = useCallback(async (id: string) => {
    const v = viewMap.get(id);
    const df = v?.clip.run?.draftFinal;
    if (!v?.clip.run || !df || df.done) return;
    const cost = costOf(v.clip.run.model as ModelId, "1080p", project.ratio, v.clip.run.dur);
    const ok = await ask({
      title: `Render bản cuối ${id}?`,
      desc: "Bản cuối render từ đúng bản thử bạn đã xem, giữ nguyên nội dung.",
      tone: "danger",
      rows: [
        { label: "Model", value: `Seedance ${v.clip.run.model}` },
        { label: "Chất lượng", value: "1080p" },
        { label: "Độ dài", value: `${v.clip.run.dur} giây` },
      ],
      amount: usd(cost),
      note: "Tiền thật, tính riêng với bản thử đã chạy.",
      confirmLabel: "Render bản cuối",
    });
    if (!ok) return;
    setFinalizing(id);
    try {
      await runs.finalize(id, df.runId, cost);
      toast({ title: `Đã gửi render bản cuối ${id}`, desc: "Thường mất vài phút. Tool vẫn theo dõi nếu bạn mở trang khác.", tone: "success" });
    } catch (err) {
      void alertErr({ title: `Không render được bản cuối ${id}`, desc: "BytePlus hoặc máy chủ từ chối lệnh render. Không bị tính phí.", detail: (err as Error).message });
    } finally {
      setFinalizing(null);
    }
  }, [viewMap, runs, toast, ask, alertErr, project.ratio]);
  // Xác nhận khung cuối xong thì tự nối khung cuối gốc của BytePlus làm ảnh bối cảnh cho clip kế (nếu clip kế chưa tạo video và chưa nối),
  // rồi mở clip kế để bạn xem prompt. Không gửi gì, không tốn tiền.
  const confirmLast = useCallback((id: string) => {
    runs.confirm(id);
    const i = ep.clips.findIndex((c) => c.id === id);
    const next = i >= 0 ? ep.clips[i + 1] : undefined;
    const nv = next ? viewMap.get(next.id) : undefined;
    if (!next || !nv || nv.clip.run?.videoUrl) {
      toast({ title: `Đã xác nhận khung cuối ${id}`, desc: "Muốn dùng khung cuối làm ảnh tham chiếu cho clip khác thì chuột phải vào clip, chọn Chụp khung hình.", tone: "success" });
      return;
    }
    const old = cs.saved.custom.find((c) => c.kind === "image" && c.file && c.from === `${id} · cuối`);
    if (old) { if (!nv.refs.includes(old.name)) attachScene(next.id, old.name, id); }
    else void shootFrame(id, "last", next.id);
    setOpen(next.id);
  }, [runs, toast, ep.clips, viewMap, cs, attachScene, shootFrame]);

  /**
   * Nhờ Agent viết prompt cho một clip theo đúng các tham chiếu bạn đã chọn (và mô tả bạn đang gõ), tự chạy bộ kiểm của skill và tự sửa.
   * Chỉ viết vào ô prompt để bạn xem, không gửi video, không tự lưu phiên bản. Tốn tiền Claude (vài cent).
   */
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const aiWrite = async (id: string) => {
    const v = viewMap.get(id);
    if (!v || aiBusy) return;
    setAiBusy(id);
    try {
      const data = stored?.data;
      const job = data?.clips.find((c) => c.clip === id);
      const plain = v.clip.free || v.clip.plain !== undefined;
      const refs = v.refs.map((n) => ({ n, i: names.get(n) })).filter((x): x is { n: string; i: NonNullable<typeof x.i> } => !!x.i);
      const assets = refs.filter((x) => x.i.kind === "asset").map((x) => ({ name: x.n, type: x.i.asset?.type ?? "Đạo cụ", desc: x.i.asset?.prompt?.slice(0, 200) }));
      const voices = refs.filter((x) => x.i.kind === "voice").map((x) => ({ name: x.n, who: x.n.replace(/Voice$/, "") }));
      if (!assets.length && !voices.length) throw new Error("Chọn ít nhất một tham chiếu (nhân vật, bối cảnh...) cho clip trước, để Agent biết dùng gì.");
      const seconds = Math.max(4, Math.min(15, Math.round(v.opts.dur ?? v.clip.dur)));
      const run0 = await startClipRun({
        ratio: project.ratio, picked: true, assets, voices,
        clips: [{
          clip: id, seconds, shots: job?.shots ?? v.clip.shots, scene: v.clip.scene || undefined, note: v.text.replace(/^Voices:.*$/gm, "").trim() || undefined,
          beats: job && data ? data.beats.filter((b) => job.beats.includes(b.id)).map((b) => ({ text: b.text, dialogs: b.dialogs.map((d) => ({ speaker: d.speaker, quote: d.quote })) })) : [],
        }],
      });
      let r = run0;
      while (r.status === "running") {
        await new Promise((res) => setTimeout(res, 3000));
        r = await getClipRun(run0.id);
      }
      const c = r.clips[0];
      if (r.status === "failed" || !c?.prompt) throw new Error(r.error ?? "Agent không viết được prompt.");
      if (plain) cs.setDraft(id, c.prompt);
      else {
        const p: ImportedPrompt = {
          clip: id, scene: v.clip.scene, seconds, shotCount: job?.shots ?? v.clip.shots, refs: c.refs, audio: c.audio, firstFrame: "", shots: [],
          prompt: c.prompt, chars: c.prompt.length, blocks: c.blocks, dialogue: "", startState: "", endState: "", review: "Agent tự viết và tự kiểm",
          warning: c.issues.map((i) => `${i.code} ${i.msg}`).join("; "), risk: "", rule: "",
        };
        setPrompts([p]);
        cs.setDraft(id, null);
      }
      toast(c.state === "pass"
        ? { title: `Agent đã viết prompt ${id}`, desc: `Qua bộ kiểm${c.rounds > 1 ? ` sau ${c.rounds - 1} lần sửa` : ""}. Bạn xem lại rồi gửi hoặc lưu.`, tone: "success" }
        : { title: `Agent đã viết ${id}, còn ${c.issues.length} lỗi`, desc: c.issues.slice(0, 3).map((i) => `${i.code} ${i.msg}`).join(" · "), tone: "warn" });
    } catch (e) {
      toast({ title: "Agent chưa viết được", desc: (e as Error).message, tone: "error" });
    } finally {
      setAiBusy(null);
    }
  };

  const saveVer = () => {
    if (!openView) return;
    const nv = saveVersion(openView.clip.id, openView.blocks, "Cập nhật mô tả shot từ canvas.");
    cs.setDraft(openView.clip.id, null);
    toast({ title: `Đã lưu ${nv.id}`, desc: "Xem trong Phiên bản của clip.", tone: "success" });
  };

  // Nối và gỡ đều sửa mô tả: nối thì thêm @Tên, gỡ thì bỏ @ (giọng thì bỏ hẳn). Tham chiếu luôn khớp với @ trong mô tả.
  const linkTo = (clip: string, name: string) => {
    const v = viewMap.get(clip);
    if (!v || v.refs.includes(name)) return;
    cs.setDraft(clip, `${v.text}${v.text && !/\s$/.test(v.text) ? " " : ""}@${name}`);
  };
  const unlinkFrom = (clip: string, name: string) => {
    const v = viewMap.get(clip);
    if (!v) return;
    const voice = names.get(name)?.kind === "voice";
    cs.setDraft(clip, v.text.replace(new RegExp(`${voice ? "\\s?" : ""}@${name}(?![A-Za-z0-9_])`, "g"), voice ? "" : name));
  };
  const onConnect = (c: Connection) => {
    const name = nameOfSource(c.source ?? "");
    const clip = (c.target ?? "").replace(/^c:/, "");
    if (name && clip) linkTo(clip, name);
  };
  const nameOfSource = (id: string): string | null => {
    const m = /^([av]|x):(.+)$/.exec(id);
    if (!m) return null;
    if (m[1] === "x") { const c = customMap.get(m[2]); return c && (c.kind === "image" || c.kind === "audio") ? c.name : null; }
    return m[2];
  };
  const validate = (c: Connection | Edge) => nameOfSource(c.source ?? "") !== null && (c.target ?? "").startsWith("c:") && c.targetHandle === "in";
  const onNodesDelete = (ns: Node[]) => {
    for (const n of ns) {
      const c = cs.saved.custom.find((x) => customNodeId(x) === n.id);
      if (c) cs.removeCustom(c.id);
    }
  };
  const onEdgesDelete = (es: Edge[]) => {
    for (const e of es) {
      if (e.source.startsWith("c:")) continue;
      const [name, clip] = e.id.slice(2).split(">");
      if (name && clip) unlinkFrom(clip, name);
    }
  };

  // Giữ ctx ổn định để 100 node không bị vẽ lại mỗi khi trang đổi trạng thái (rê chuột, chọn, mở bảng...).
  // Hàm xử lý đi qua ref (luôn gọi bản mới nhất), còn dữ liệu chỉ đổi khi chính nó đổi.
  const fns = {
    openClip, pickImage, approve, send,
    genImage: (n: string) => { const a = names.get(n)?.asset; if (a) void genAsset(a); },
    aiImage: (n: string) => {
      const a = names.get(n)?.asset;
      if (!a || writingImg.has(n) || generating.has(n)) return;
      setWritingImg((s) => new Set(s).add(n));
      void (async () => {
        try {
          const { desc, context } = scriptContextOf(stored?.data, n);
          const p = await writeImagePrompt({ name: n, type: a.type, desc, context, ratio: a.ratio });
          setImagePrompt(n, p);
          setWritingImg((s) => { const x = new Set(s); x.delete(n); return x; });
          await genAsset({ ...a, prompt: p }).catch(() => undefined);
        } catch (e) {
          setWritingImg((s) => { const x = new Set(s); x.delete(n); return x; });
          toast({ title: `Agent chưa viết được prompt ${n}`, desc: (e as Error).message, tone: "error" });
        }
      })();
    },
    pickAudio, rename,
    trimAudio: (n: string) => setTrimA(n),
    setText: (id: string, text: string) => cs.updateCustom(id, { text }),
    removeCustom: (id: string) => { cs.removeCustom(id); runs.clear(id); setOpen((o) => (o === id ? null : o)); },
    variantOf: (n: string) => setVariant(n),
  };
  const fnRef = useRef(fns);
  useEffect(() => { fnRef.current = fns; });
  const stable = useMemo(() => {
    const f = () => fnRef.current;
    return {
      openClip: (id: string) => f().openClip(id),
      pickImage: (n: string) => f().pickImage(n),
      approve: (n: string) => f().approve(n),
      send: (id: string) => f().send(id),
      genImage: (n: string) => f().genImage(n),
      aiImage: (n: string) => f().aiImage(n),
      pickAudio: (n: string) => f().pickAudio(n),
      trimAudio: (n: string) => f().trimAudio(n),
      rename: (n: string, next: string) => f().rename(n, next),
      setText: (id: string, text: string) => f().setText(id, text),
      removeCustom: (id: string) => f().removeCustom(id),
      variantOf: (n: string) => f().variantOf(n),
    };
  }, []);
  // Node đang tạo ảnh: cả ảnh tạo lại từ prompt (hook) lẫn ảnh biến thể
  const allGen = useMemo(() => new Set<string>([...genNames, ...generating, ...writingImg]), [genNames, generating, writingImg]);
  const ctx: CanvasCtxValue = useMemo(
    () => ({ names, views: viewMap, open, related, busy, custom: customMap, dropTarget: dropName, genNames: allGen, ...stable }),
    [names, viewMap, open, related, busy, customMap, dropName, allGen, stable],
  );
  const approved = ep.assets.filter((a) => a.status === "Đã duyệt").length;
  const ready = scriptViews.filter((v) => v.ready).length;
  const doneN = scriptViews.filter((v) => v.clip.run?.videoUrl).length;
  const confirmedN = scriptViews.filter((v) => v.clip.run?.fullConfirmed).length;
  const totalSec = ep.clips.reduce((a, c) => a + c.dur, 0);
  const nextV = ((versions[open ?? ""] ?? []).slice(-1)[0]?.v ?? 0) + 1;

  /** Canvas trống: chưa có kịch bản nhập, chưa có node nào. Vẫn dùng được, ném ảnh vào rồi tạo clip từ ảnh. */
  const blank = ep.clips.length === 0 && ep.assets.length === 0 && ep.voices.length === 0 && cs.saved.custom.length === 0;

  return (
    <div className="relative h-full overflow-hidden">
      {/* Thanh nổi trên cùng: tên canvas + số liệu (trái), chế độ tạo clip + ghép thử + xếp lại (phải) */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-surface/90 px-3.5 py-2 shadow-[0_8px_24px_-14px_rgb(0_0_0/0.6)] backdrop-blur">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accent-ink"><Waypoints size={16} /></span>
          <div className="leading-tight">
            <h1 className="text-[14px] font-semibold">{ep.clips.length === 0 && ep.tap == null ? "Canvas tự do" : `Canvas · Tập ${ep.tap}`}</h1>
            <p className="text-[11.5px] text-muted">{ep.clips.length === 0 ? `${cs.saved.custom.length} node tự thêm` : <><b className="font-semibold text-fg">{approved}</b>/{ep.assets.length} ảnh đã duyệt · <b className="font-semibold text-fg">{ready}</b>/{scriptViews.length} clip sẵn sàng</>}</p>
          </div>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/90 px-2.5 py-2 shadow-[0_8px_24px_-14px_rgb(0_0_0/0.6)] backdrop-blur">
          <button
            onClick={() => setTrialOpen(true)}
            disabled={doneN === 0}
            title={doneN === 0 ? "Chưa clip nào chạy xong để ghép thử" : "Lắp các clip đã chạy xong lại với nhau để xem chỗ nối (không tốn tiền)"}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${doneN >= 2 ? "bg-accent text-accent-ink hover:brightness-110" : "bg-accent/15 text-accent hover:bg-accent/25"}`}
          >
            <Play size={14} fill="currentColor" /> Ghép thử {doneN > 0 ? `${doneN} clip` : ""}
          </button>
          {/* Công tắc chế độ tạo clip: hai lựa chọn rõ ràng, bấm vào lựa chọn kia để chuyển */}
          <div className="flex items-center gap-2">
            <span className="text-[11.5px] text-subtle">Tạo clip bằng</span>
            <div role="group" aria-label="Chế độ tạo clip" className="inline-flex rounded-lg border border-line-strong bg-surface-2 p-0.5 text-[12px] font-medium">
              <button
                onClick={() => arkMode.setReal(false)}
                aria-pressed={!arkMode.real}
                title="Video giả để xem luồng làm việc, không gọi BytePlus, không tốn tiền"
                className={`rounded-md px-3 py-1 transition ${!arkMode.real ? "bg-warn/15 text-warn shadow-sm" : "text-muted hover:text-fg"}`}
              >
                Mô phỏng <span className="font-normal opacity-80">· miễn phí</span>
              </button>
              <button
                disabled={!arkMode.available}
                aria-pressed={arkMode.real}
                onClick={() => {
                  if (arkMode.real) return;
                  void ask({ title: "Bật GỬI THẬT?", desc: "Từ giờ bấm Tạo clip sẽ gọi BytePlus và trừ tiền thật.", tone: "danger", note: "Mỗi lần gửi đều có hộp xác nhận kèm số tiền ước tính. Chuyển lại Mô phỏng bất cứ lúc nào.", confirmLabel: "Bật gửi thật" }).then((ok) => { if (ok) arkMode.setReal(true); });
                }}
                title={arkMode.available ? "Gửi lệnh thật lên BytePlus, tốn tiền thật. Bấm để bật (có hộp xác nhận)." : "Máy chủ chưa có ARK_API_KEY hoặc R2 nên chưa gửi thật được"}
                className={`rounded-md px-3 py-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${arkMode.real ? "bg-err/15 text-err shadow-sm" : "text-muted hover:text-fg"}`}
              >
                Gửi thật BytePlus <span className="font-normal opacity-80">· tốn tiền</span>
              </button>
            </div>
          </div>
          <Btn size="sm" icon={LayoutGrid} onClick={relayout}>Xếp lại</Btn>
        </div>
      </div>

      {/* Thẻ nổi khi đã đủ clip: bước tiếp theo */}
      {scriptViews.length > 0 && confirmedN === scriptViews.length && (
        <div className="absolute bottom-[76px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-ok/30 bg-surface/95 px-4 py-2.5 text-[13px] shadow-[0_12px_30px_-14px_rgb(0_0_0/0.6)] backdrop-blur">
          <Check size={16} className="text-ok" />
          <span><b className="font-semibold">Đủ {scriptViews.length}/{scriptViews.length} clip, khoảng {totalSec} giây.</b> Bước tiếp theo là ghép thành tập.</span>
          <Link href="/assemble"><Btn size="sm" variant="primary" icon={Film}>Ghép và xuất tập</Btn></Link>
        </div>
      )}
      {scriptViews.length > 0 && doneN === scriptViews.length && confirmedN < scriptViews.length && (
        <div className="absolute bottom-[76px] left-1/2 z-30 -translate-x-1/2 rounded-2xl border border-accent/30 bg-surface/95 px-4 py-2 text-[12.5px] text-accent shadow-[0_12px_30px_-14px_rgb(0_0_0/0.6)] backdrop-blur">
          Đã tạo đủ {doneN}/{scriptViews.length} clip, còn {scriptViews.length - confirmedN} chưa xác nhận khung cuối. Mở clip đó rồi bấm “Xác nhận khung cuối”.
        </div>
      )}

      {/* Canvas trống: không cần kịch bản, ném ảnh vào rồi chọn ảnh để tạo clip */}
      {blank && !dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6">
          <div className="max-w-[460px] text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent/15 text-accent"><Images size={26} /></span>
            <h2 className="mt-4 text-[17px] font-semibold">Canvas trống, bắt đầu từ ảnh</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">Kéo cả đống ảnh hoặc audio từ máy thả vào đây (hoặc bấm + rồi chọn &quot;Nhập nhiều ảnh, audio&quot;). Đổi tên từng ảnh bằng bút (ví dụ Lina, Bakery), giữ Shift rồi chọn các ảnh muốn dùng và bấm &quot;Tạo clip từ ảnh đã chọn&quot;: prompt sẽ hiện sẵn với @Tên. Không cần file kịch bản.</p>
            <div className="pointer-events-auto mt-4 flex justify-center gap-2">
              <Btn variant="primary" icon={Images} onClick={() => { const r = wrapRef.current?.getBoundingClientRect(); if (r) pickMany(screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })); }}>Nhập nhiều ảnh, audio…</Btn>
              <Btn icon={Video} onClick={() => addAtCenter("video")}>Tạo clip trống</Btn>
            </div>
          </div>
        </div>
      )}

      {/* Đã chọn ảnh: tạo clip từ chúng */}
      {pickedRefs.length > 0 && (
        <div className="absolute bottom-[76px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-accent/30 bg-surface/95 px-4 py-2.5 text-[13px] shadow-[0_12px_30px_-14px_rgb(0_0_0/0.6)] backdrop-blur">
          <span>Đã chọn <b className="font-semibold">{pickedRefs.map((c) => c.name).join(", ")}</b></span>
          <Btn size="sm" variant="primary" icon={Video} onClick={clipFromPicked}>Tạo clip từ node đã chọn</Btn>
        </div>
      )}

      {/* Thanh công cụ giữa dưới, như Toonflow: thêm node, tìm, trợ giúp */}
      <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2">
        {addOpen && (
          <div role="menu" className="absolute bottom-full left-0 mb-2 w-[190px] rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.6)]">
            <div className="px-2.5 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Thêm node</div>
            {([["text", Type, "Văn bản"], ["image", ImageIcon, "Hình ảnh"], ["video", Video, "Video"], ["audio", Music, "Âm thanh"]] as const).map(([k, Ic, label]) => (
              <button key={k} role="menuitem" onClick={() => { addAtCenter(k); setAddOpen(false); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-surface-3"><Ic size={15} className="text-muted" />{label}</button>
            ))}
            <div className="my-1 border-t border-line" />
            <button role="menuitem" onClick={() => { const r = wrapRef.current?.getBoundingClientRect(); if (r) pickMany(screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })); setAddOpen(false); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-surface-3"><Images size={15} className="text-muted" />Nhập nhiều ảnh, audio…</button>
          </div>
        )}
        <div className="flex items-center gap-1 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-[0_12px_30px_-14px_rgb(0_0_0/0.7)] backdrop-blur">
          <button onClick={() => setAddOpen((o) => !o)} aria-label="Thêm node" aria-expanded={addOpen} title="Thêm node" className={`grid h-9 w-9 place-items-center rounded-xl transition ${addOpen ? "bg-accent text-accent-ink" : "bg-surface-3 text-fg hover:bg-accent hover:text-accent-ink"}`}><Plus size={19} /></button>
          <button onClick={() => window.dispatchEvent(new Event("open-palette"))} aria-label="Tìm" title="Tìm trang, thao tác (Ctrl K)" className="grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:bg-surface-3 hover:text-fg"><Search size={17} /></button>
          <button onClick={() => void ask({ title: "Cách dùng canvas", desc: "Kéo thả để sắp xếp node. Nối tài sản vào clip bằng cách kéo từ chấm bên phải tài sản sang clip, hoặc gõ @Tên trong mô tả clip. Đường nối xanh liền là ảnh đã duyệt, nét đứt là chưa duyệt hoặc chưa có ảnh. Chuột phải vào khoảng trống để thêm node hoặc nhập nhiều ảnh cùng lúc. Kéo ảnh từ máy thả vào canvas để tạo node, thả thẳng lên một tài sản để gán ảnh cho nó; hoặc kéo node ảnh đã có thả lên tài sản (audio thả lên giọng).  chuột phải vào clip đã xong để chụp khung hình. Bấm vào clip để mở bảng soạn prompt và tạo clip. Mỗi video clip có nút tải xuống.", tone: "info", single: true, confirmLabel: "Đã hiểu" })} aria-label="Trợ giúp" title="Cách dùng canvas" className="grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:bg-surface-3 hover:text-fg"><CircleHelp size={17} /></button>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="absolute inset-0"
        onClick={() => { if (menu) setMenu(null); if (addOpen) setAddOpen(false); }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setDragging(true);
          const h = nameAt(e.clientX, e.clientY);
          setDropName((cur) => (cur === (h?.name ?? null) ? cur : h?.name ?? null));
        }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null)) { setDragging(false); setDropName(null); } }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragging(false);
          setDropName(null);
          void importFiles(Array.from(e.dataTransfer.files), screenToFlowPosition({ x: e.clientX, y: e.clientY }), nameAt(e.clientX, e.clientY));
        }}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-3xl border-2 border-dashed border-accent/70 bg-accent/5 backdrop-blur-[1px]">
            <div className="rounded-2xl border border-line-strong bg-surface/95 px-5 py-3 text-center shadow-lg">
              <div className="flex items-center justify-center gap-2 text-[14px] font-semibold"><Images size={17} className="text-accent" /> Thả ảnh hoặc audio vào đây</div>
              <p className="mt-0.5 text-[12px] text-muted">Thả vào khoảng trống để tạo node. Thả lên một tài sản để gán ảnh cho tài sản đó.</p>
            </div>
          </div>
        )}
        <CanvasCtx.Provider value={ctx}>
          <Flow
            key={structure}
            initialNodes={initialNodes}
            edges={edges}
            onOpen={(id) => { setMenu(null); openClip(id); }}
            onClose={() => { setOpen(null); setMenu(null); }}
            onPersist={cs.setPositions}
            onConnect={onConnect}
            onEdgesDelete={onEdgesDelete}
            onNodesDelete={onNodesDelete}
            validate={validate}
            onPaneMenu={(e) => openMenu(e)}
            onNodeMenu={onNodeMenu}
            viewport={vp?.ep === episode ? vp.v : undefined}
            onView={(v) => setVp({ ep: episode, v })}
            onHover={setDropName}
            onDropOn={(id, name) => void dropOn(id, name)}
            onSelect={(ids) => setPicked((cur) => (cur.length === ids.length && cur.every((x, i) => x === ids[i]) ? cur : ids))}
          />
        </CanvasCtx.Provider>
        {menu && (
          <div role="menu" className="absolute z-40 w-[200px] rounded-xl border border-line-strong bg-surface py-1.5 text-[13px] shadow-[0_18px_40px_-18px_rgb(0_0_0/0.5)]" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
            {menu.clip ? (
              <>
                <div className="px-3 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Chụp khung hình · {menu.clip}</div>
                <MenuItem icon={Camera} onClick={() => { const c = menu.clip!; setMenu(null); void shootFrame(c, "first"); }}>Khung đầu</MenuItem>
                <MenuItem icon={Camera} onClick={() => { const c = menu.clip!; setMenu(null); void shootFrame(c, "last"); }}>Khung cuối</MenuItem>
                <MenuItem icon={Scissors} onClick={() => { const c = menu.clip!; setMenu(null); editVideo(c); }}>Cắt đoạn</MenuItem>
                <MenuItem icon={SkipForward} onClick={() => { const c = menu.clip!; setMenu(null); editVideo(c); }}>Từng khung</MenuItem>
                <div className="my-1 border-t border-line" />
                <MenuItem icon={Music} onClick={() => { const c = menu.clip!; setMenu(null); void audioOf(c); }}>Tách audio</MenuItem>
                <MenuItem icon={HistoryIcon} onClick={() => { const c = menu.clip!; setMenu(null); setHist(c); }}>Lịch sử</MenuItem>
                <MenuItem icon={Replace} onClick={() => { const c = menu.clip!; setMenu(null); pickVideo(c); }}>Thay video</MenuItem>
                <MenuItem icon={Download} onClick={() => { const v = viewMap.get(menu.clip!); setMenu(null); if (v?.clip.run?.videoUrl) void downloadUrl(v.clip.run.videoUrl, `${v.clip.id}_V${v.clip.run.version}.mp4`); }}>Tải xuống</MenuItem>
              </>
            ) : (
              <>
                <div className="px-3 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Thêm node</div>
                <MenuItem icon={Type} onClick={() => createNode("text", menu.at)}>Văn bản</MenuItem>
                <MenuItem icon={ImageIcon} onClick={() => createNode("image", menu.at)}>Hình ảnh</MenuItem>
                <MenuItem icon={Video} onClick={() => createNode("video", menu.at)}>Video</MenuItem>
                <MenuItem icon={Music} onClick={() => createNode("audio", menu.at)}>Âm thanh</MenuItem>
                <div className="my-1 border-t border-line" />
                <MenuItem icon={Images} onClick={() => pickMany(menu.at)}>Nhập nhiều ảnh, audio…</MenuItem>
              </>
            )}
          </div>
        )}
        {variant && variantInfo && <VariantDialog key={`va-${variant}`} name={variant} type={variantInfo.asset?.type} desc={variantInfo.asset?.prompt} imageUrl={variantUrl ?? undefined} canRef={!!variantKey} ratio={project.ratio} model={imgModel} onSubmit={(v) => void submitVariant(v)} onClose={() => setVariant(null)} />}
        {shoot && <VideoEditor key={`ve-${shoot.clip}`} clip={shoot.clip} url={shoot.url} trim={trims[shoot.clip]} busy={shooting} onShoot={(t) => void shootFrame(shoot.clip, t)} onTrim={(t) => { setTrim(shoot.clip, t); toast({ title: t ? `Đã cắt ${shoot.clip}: giữ ${t[0].toFixed(1)}s đến ${t[1].toFixed(1)}s` : `Đã bỏ cắt ${shoot.clip}`, desc: t ? "Ghép và xuất sẽ dùng đoạn này. Video gốc vẫn còn, cắt lại bất cứ lúc nào." : undefined, tone: "success" }); }} onClose={() => setShoot(null)} />}
        {hist && <HistoryDialog key={`hi-${hist}`} clip={hist} list={runs.runs[hist] ?? []} now={runs.now} mock={MOCK_VIDEO} onUse={(id) => runs.restore(hist, id)} onClose={() => setHist(null)} />}
        {openView && (
          <ClipPanel
            key={openView.clip.id}
            view={openView}
            sending={busy === openView.clip.id}
            names={names}
            nextV={nextV}
            onClose={() => setOpen(null)}
            onDraft={(t) => cs.setDraft(openView.clip.id, t)}
            onOpts={(o) => cs.setOpts(openView.clip.id, o)}
            onLink={(n) => linkTo(openView.clip.id, n)}
            onUnlink={(n) => unlinkFrom(openView.clip.id, n)}
            onSave={saveVer}
            onAi={() => void aiWrite(openView.clip.id)}
            aiBusy={aiBusy === openView.clip.id}
            onSend={() => send(openView.clip.id)}
            onConfirm={() => confirmLast(openView.clip.id)}
            onFinal={() => finalize(openView.clip.id)}
            finalizing={finalizing === openView.clip.id}
            finalCost={openView.clip.run ? costOf(openView.clip.run.model as ModelId, "1080p", project.ratio, openView.clip.run.dur) : 0}
            onEdit={() => editVideo(openView.clip.id)}
            onAudio={() => void audioOf(openView.clip.id)}
            onHistory={() => setHist(openView.clip.id)}
            onReplace={() => pickVideo(openView.clip.id)}
            prev={(() => {
              const i = allClips.findIndex((c) => c.id === openView.clip.id);
              const p = i > 0 && !allClips[i].free ? viewMap.get(allClips[i - 1].id) : undefined;
              return p ? { id: p.clip.id, ready: !!p.clip.run?.videoUrl, linked: openView.refs.some((n) => names.get(n)?.custom?.from === `${p.clip.id} · cuối`) } : undefined;
            })()}
            scening={shooting}
            onScene={(prevId) => {
              // Đã có ảnh cuối của clip trước trên canvas mà chưa nối: dùng lại, không chụp thêm
              const old = cs.saved.custom.find((c) => c.kind === "image" && c.file && c.from === `${prevId} · cuối`);
              if (old && !openView.refs.includes(old.name)) attachScene(openView.clip.id, old.name, prevId);
              else void shootFrame(prevId, "last", openView.clip.id);
            }}
            trim={trims[openView.clip.id]}
          />
        )}
      </div>
      {trimA && names.get(trimA)?.voice?.file?.key && (
        <AudioTrimDialog name={trimA} fileKey={names.get(trimA)!.voice!.file!.key} onClose={() => setTrimA(null)} onSave={async (f) => { await putVoiceFile(trimA, f); }} />
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
      <input ref={manyRef} type="file" multiple accept="image/png,image/jpeg,image/webp,.mp3,.wav,audio/mpeg,audio/wav" className="hidden" onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; if (fs.length) void importFiles(fs, manyAt.current); }} />
      <input ref={videoRef} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" className="hidden" onChange={onVideoFile} />
      <input ref={audioRef} type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" className="hidden" onChange={onAudio} />
      {trialOpen && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div role="dialog" aria-modal="true" aria-label="Ghép thử" className="flex max-h-[86vh] w-full max-w-[980px] flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_80px_-20px_rgb(20_24_45/0.55)]">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold leading-tight">Ghép thử · Tập {ep.tap}</h2>
                <p className="mt-0.5 text-[12px] leading-snug text-muted">Phát nối các clip đã xong để xem chỗ nối, không tốn tiền. Chỗ nào lệch thì đóng hộp này rồi tạo lại clip đó trên canvas.</p>
              </div>
              <button onClick={() => setTrialOpen(false)} aria-label="Đóng" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-3 hover:text-fg"><X size={17} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4"><TrialView embedded onLeave={() => setTrialOpen(false)} /></div>
          </div>
        </div>
      )}
      <BusyOverlay show={!!busy} title={`Đang gửi ${busy ?? ""} lên BytePlus`} desc="Máy chủ đang ký link ảnh, audio và gửi lệnh, mất vài giây. Đừng bấm lại." />
      <BusyOverlay show={!!finalizing} title={`Đang gửi render bản cuối ${finalizing ?? ""}`} desc="Đang gửi lệnh lên BytePlus, mất vài giây." />
    </div>
  );
}

function MenuItem({ icon: Icon, onClick, children }: { icon: typeof Type; onClick: () => void; children: React.ReactNode }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left transition hover:bg-surface-2">
      <Icon size={15} className="text-muted" />
      {children}
    </button>
  );
}

export default function CanvasPage() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
