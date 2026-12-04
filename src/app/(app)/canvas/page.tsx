"use client";

import "@xyflow/react/dist/style.css";
import "@/components/canvas/canvas.css";
import { Background, BackgroundVariant, Controls, MiniMap, Panel, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Connection, type Edge, type Node, type Viewport } from "@xyflow/react";
import { Camera, Check, Scissors, Film, ImageIcon, LayoutGrid, Music, Type, Video, Waypoints } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VideoEditor from "@/components/canvas/VideoEditor";
import { useTrims } from "@/lib/trims";
import ClipPanel from "@/components/canvas/ClipPanel";
import { CanvasCtx, type CanvasCtxValue } from "@/components/canvas/ctx";
import { nodeTypes } from "@/components/canvas/nodes";
import { useToast } from "@/components/Toast";
import { Btn } from "@/components/ui";
import { checkAudio, checkImage, uploadAssetAudio, uploadAssetImage } from "@/lib/assetImages";
import { captureFrame, type FrameAt } from "@/lib/frameCapture";
import { buildEdges, buildNodes, clipNodeId, customNodeId, DIM, indexNames, viewOfClip, type ClipView } from "@/lib/canvasGraph";
import { useCanvasState, type CustomKind, type CustomNode } from "@/lib/canvasState";
import type { Clip } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useImportedScript } from "@/lib/scriptImport";
import { clipRunOf, useRuns } from "@/lib/runs";
import { useArkMode } from "@/lib/arkMode";
import { usd } from "@/lib/ark";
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
};

function Flow({ initialNodes, edges, onOpen, onClose, onPersist, onConnect, onEdgesDelete, onNodesDelete, validate, onPaneMenu, onNodeMenu, viewport, onView }: FlowProps) {
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  // Góc nhìn đầu tiên: khung tài sản và hai clip đầu, đủ lớn để đọc được chữ (nhìn cả tập thì dùng nút "Vừa khung")
  const first = initialNodes.filter((n) => n.id === "f:assets" || n.type === "clip").slice(0, 3).map((n) => ({ id: n.id }));
  return (
    <ReactFlow
      className="rf-theme"
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStop={(_, __, all) => onPersist(Object.fromEntries(all.filter((n) => n.type !== "frame" && n.type !== "lane").map((n) => [n.id, n.position])))}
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
      <Panel position="bottom-center" className="rf-legend">
        <span className="inline-flex items-center gap-1.5"><i className="rf-line rf-line-ok" /> Ảnh đã duyệt</span>
        <span className="inline-flex items-center gap-1.5"><i className="rf-line rf-line-dash" /> Chưa duyệt / chưa có ảnh</span>
      </Panel>
    </ReactFlow>
  );
}

function CanvasInner() {
  const ep = useEpisode();
  const { project, episode } = useWorkspace();
  const { versions, saveVersion } = useProject();
  const { setAssetImage, setAssetStatus } = useImportedScript();
  const cs = useCanvasState();
  const toast = useToast();
  const runs = useRuns();
  const arkMode = useArkMode();
  const { trims, setTrim } = useTrims();
  const { fitView } = useReactFlow();

  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [resetN, setResetN] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const target = useRef("");
  const [menu, setMenu] = useState<{ x: number; y: number; at: { x: number; y: number }; clip?: string } | null>(null);
  const [shoot, setShoot] = useState<{ clip: string; url: string } | null>(null);
  const [shooting, setShooting] = useState(false);
  const [vp, setVp] = useState<{ ep: string; v: Viewport } | null>(null);
  const { screenToFlowPosition, getNode } = useReactFlow();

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
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setMenu(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pickImage = useCallback((name: string) => { target.current = name; fileRef.current?.click(); }, []);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const name = target.current;
    if (!f || !name) return;
    const why = await checkImage(f);
    if (why) { toast({ title: "Ảnh chưa dùng được", desc: why, tone: "error" }); return; }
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
    } catch (err) {
      toast({ title: "Không tải được ảnh", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  const approve = useCallback((name: string) => setAssetStatus([origOf(name)], "Đã duyệt"), [setAssetStatus, origOf]);

  const pickAudio = useCallback((name: string) => { target.current = name; audioRef.current?.click(); }, []);
  const onAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    const name = target.current;
    const mine = names.get(name)?.custom;
    if (!f || !mine) return;
    const why = checkAudio(f);
    if (why) { toast({ title: "Audio chưa dùng được", desc: why, tone: "error" }); return; }
    setBusy(name);
    try {
      const r = await uploadAssetAudio(project.id, name, f);
      cs.updateCustom(mine.id, { file: { key: r.key, fileName: f.name } });
      toast({ title: `Đã tải audio cho ${name}`, desc: "Nối vào clip hoặc gõ @" + name + " trong prompt.", tone: "success" });
    } catch (err) {
      toast({ title: "Không tải được audio", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  /** Đổi tên tham chiếu. Trả về lý do nếu không đổi được. */
  const rename = useCallback((name: string, next: string): string | null => {
    const fail = (desc: string) => { toast({ title: "Chưa đổi được tên", desc, tone: "error" }); return desc; };
    if (!/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(next)) return fail("Tên chỉ gồm chữ và số không dấu, bắt đầu bằng chữ (ví dụ MaraVoice).");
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

  const shootFrame = useCallback(async (clipId: string, at: FrameAt) => {
    const v = viewMap.get(clipId);
    const url = v?.clip.run?.videoUrl;
    if (!url) return;
    setShooting(true);
    try {
      const file = await captureFrame(url, at);
      const why = await checkImage(file);
      if (why) throw new Error(why);
      const tag = at === "first" ? "First" : at === "last" ? "Last" : `At${Math.round(at * 10)}`;
      let name = `${clipId}${tag}`, i = 1;
      while (names.has(name)) name = `${clipId}${tag}${++i}`;
      const r = await uploadAssetImage(project.id, name, file);
      const pos = getNode(clipNodeId(clipId))?.position ?? { x: 0, y: 0 };
      const all = cs.saved.custom;
      const id = `i${all.reduce((m, c) => (c.id.startsWith("i") ? Math.max(m, Number(c.id.slice(1)) || 0) : m), 0) + 1}`;
      const taken = all.filter((c) => c.from?.startsWith(`${clipId} · `)).length;
      const label = at === "first" ? "đầu" : at === "last" ? "cuối" : `${at.toFixed(1)}s`;
      cs.addCustom({ id, kind: "image", name, x: pos.x + DIM.clipW + 70 + (taken % 2) * (DIM.assetW + 24), y: pos.y + 20 + Math.floor(taken / 2) * (DIM.assetH + 24), file: { key: r.key, fileName: file.name }, from: `${clipId} · ${label}` });
      toast({ title: `Đã chụp khung ${label} của ${clipId}`, desc: `Ảnh tên ${name}, tính là tài sản ảnh đã duyệt. Nối vào clip khác hoặc gõ @${name} trong prompt. Bấm bút trên node để đổi tên.`, tone: "success" });
    } catch (err) {
      toast({ title: "Không chụp được khung hình", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setShooting(false);
    }
  }, [viewMap, names, project.id, getNode, cs, toast]);

  const editVideo = useCallback((clipId: string) => {
    const url = viewMap.get(clipId)?.clip.run?.videoUrl;
    if (url) setShoot({ clip: clipId, url });
  }, [viewMap]);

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
    const label = v.opts.draft ? "bản thử 480p" : v.opts.res;
    if (!window.confirm(`GỬI THẬT lên BytePlus?

${id} · Seedance ${model} · ${label} · ${dur} giây · ${images.length} ảnh, ${audios.length} audio
Ước tính khoảng ${usd(v.cost)} (tiền thật, trừ vào tài khoản BytePlus).`)) return;
    setBusy(id);
    toast({ title: `Đang gửi ${id} lên BytePlus…`, desc: "Máy chủ đang ký link ảnh/audio và gửi lệnh, mất vài giây. Đừng bấm lại.", tone: "success" });
    try {
      await runs.startReal(id, o, { project: project.id, episode, clip: id, prompt: v.text, model, res: v.opts.res, draft: v.opts.draft, dur, ratio: project.ratio, images, audios });
      toast({ title: `Đã gửi ${id} lên BytePlus`, desc: "Thường mất vài phút. Có thể mở trang khác, tool vẫn theo dõi.", tone: "success" });
    } catch (err) {
      toast({ title: `Không gửi được ${id}`, desc: (err as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  }, [viewMap, runs, toast, arkMode.real, names, project.id, project.ratio, episode]);
  const confirmLast = useCallback((id: string) => {
    runs.confirm(id);
    toast({ title: `Đã xác nhận khung cuối ${id}`, desc: "Muốn dùng khung cuối làm ảnh tham chiếu cho clip khác thì chuột phải vào clip, chọn Chụp khung hình.", tone: "success" });
  }, [runs, toast]);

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
    cs.setDraft(clip, v.text.replace(new RegExp(`${voice ? "\\s?" : ""}@${name}(?![A-Za-z0-9])`, "g"), voice ? "" : name));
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

  const ctx: CanvasCtxValue = {
    names, views: viewMap, open, related, openClip, pickImage, approve, send, busy,
    custom: customMap, pickAudio, rename,
    setText: (id, text) => cs.updateCustom(id, { text }),
    removeCustom: (id) => { cs.removeCustom(id); runs.clear(id); setOpen((o) => (o === id ? null : o)); },
  };
  const approved = ep.assets.filter((a) => a.status === "Đã duyệt").length;
  const ready = scriptViews.filter((v) => v.ready).length;
  const doneN = scriptViews.filter((v) => v.clip.run?.videoUrl).length;
  const confirmedN = scriptViews.filter((v) => v.clip.run?.fullConfirmed).length;
  const totalSec = ep.clips.reduce((a, c) => a + c.dur, 0);
  const nextV = ((versions[open ?? ""] ?? []).slice(-1)[0]?.v ?? 0) + 1;

  if (ep.clips.length === 0) {
    return <div className="grid h-[calc(100vh-57px)] place-items-center text-sm text-muted">Tập này chưa có clip nào.</div>;
  }

  return (
    <div className="flex h-[calc(100vh-57px)] flex-col">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-surface/70 px-6 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[linear-gradient(135deg,var(--accent-2),var(--accent))] text-accent-ink"><Waypoints size={17} /></span>
          <div>
            <h1 className="text-[15px] font-semibold leading-tight">Canvas · Tập {ep.tap}</h1>
            <p className="text-[11.5px] leading-tight text-muted">Tài sản nối thẳng vào clip, gõ hoặc dán @Tên trong mô tả là tự nối. Chuột phải vào khoảng trống để thêm node.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[12.5px] text-muted">
          <span><b className="font-semibold text-fg">{approved}</b>/{ep.assets.length} ảnh đã duyệt</span>
          <span><b className="font-semibold text-fg">{ready}</b>/{scriptViews.length} clip sẵn sàng tạo</span>
          {arkMode.available ? (
            <button
              onClick={() => { if (arkMode.real) arkMode.setReal(false); else if (window.confirm("Bật GỬI THẬT?" + String.fromCharCode(10, 10) + "Từ giờ bấm Tạo clip sẽ gọi BytePlus và trừ tiền thật. Mỗi lần gửi có hỏi xác nhận kèm số tiền ước tính. Tắt lại bất cứ lúc nào.")) arkMode.setReal(true); }}
              className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium transition ${arkMode.real ? "bg-err/10 text-err hover:bg-err/15" : "bg-warn/10 text-warn hover:bg-warn/15"}`}
              title={arkMode.real ? "Đang gửi thật BytePlus (tốn tiền). Bấm để về chế độ mô phỏng." : "Đang mô phỏng. Bấm để bật gửi thật BytePlus."}
            >
              {arkMode.real ? "Gửi thật BytePlus · tốn tiền" : "Mô phỏng · video giả, không tốn tiền"}
            </button>
          ) : (
            <span className="rounded-full bg-warn/10 px-2.5 py-0.5 text-[11.5px] font-medium text-warn" title="Máy chủ chưa có ARK_API_KEY hoặc R2 nên chưa gửi thật được">Mô phỏng · video giả, không tốn tiền</span>
          )}
        </div>
        <Btn size="sm" icon={LayoutGrid} className="ml-auto" onClick={() => { cs.resetLayout(); setVp(null); setResetN((n) => n + 1); setOpen(null); }}>Xếp lại bố cục</Btn>
      </div>

      {scriptViews.length > 0 && confirmedN === scriptViews.length && (
        <div className="flex flex-wrap items-center gap-3 border-b border-ok/30 bg-ok/10 px-6 py-2.5 text-[13px] text-ok">
          <Check size={16} />
          <span><b className="font-semibold">Đủ {scriptViews.length}/{scriptViews.length} clip, khoảng {totalSec} giây.</b> Bước tiếp theo là ghép thành tập.</span>
          <span className="ml-auto flex items-center gap-2">
            <Link href="/assemble"><Btn size="sm" variant="primary" icon={Film}>Ghép và xuất tập</Btn></Link>
            <Link href="/notes/ledger"><Btn size="sm">Ghi Sổ chuẩn</Btn></Link>
          </span>
        </div>
      )}
      {scriptViews.length > 0 && doneN === scriptViews.length && confirmedN < scriptViews.length && (
        <div className="flex items-center gap-2 border-b border-accent/25 bg-accent/10 px-6 py-2 text-[12.5px] text-accent">
          Đã tạo đủ {doneN}/{scriptViews.length} clip, còn {scriptViews.length - confirmedN} clip chưa xác nhận khung cuối. Mở clip đó rồi bấm “Xác nhận khung cuối”.
        </div>
      )}

      <div ref={wrapRef} className="relative min-h-0 flex-1" onClick={() => menu && setMenu(null)}>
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
          />
        </CanvasCtx.Provider>
        {menu && (
          <div role="menu" className="absolute z-40 w-[200px] rounded-xl border border-line-strong bg-surface py-1.5 text-[13px] shadow-[0_18px_40px_-18px_rgb(0_0_0/0.5)]" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
            {menu.clip ? (
              <>
                <div className="px-3 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Chụp khung hình · {menu.clip}</div>
                <MenuItem icon={Camera} onClick={() => { const c = menu.clip!; setMenu(null); void shootFrame(c, "first"); }}>Khung đầu</MenuItem>
                <MenuItem icon={Camera} onClick={() => { const c = menu.clip!; setMenu(null); void shootFrame(c, "last"); }}>Khung cuối</MenuItem>
                <MenuItem icon={Scissors} onClick={() => { const c = menu.clip!; setMenu(null); editVideo(c); }}>Trình xem: chụp, cắt...</MenuItem>
              </>
            ) : (
              <>
                <div className="px-3 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Thêm node</div>
                <MenuItem icon={Type} onClick={() => createNode("text", menu.at)}>Văn bản</MenuItem>
                <MenuItem icon={ImageIcon} onClick={() => createNode("image", menu.at)}>Hình ảnh</MenuItem>
                <MenuItem icon={Video} onClick={() => createNode("video", menu.at)}>Video</MenuItem>
                <MenuItem icon={Music} onClick={() => createNode("audio", menu.at)}>Âm thanh</MenuItem>
              </>
            )}
          </div>
        )}
        {shoot && <VideoEditor key={`ve-${shoot.clip}`} clip={shoot.clip} url={shoot.url} trim={trims[shoot.clip]} busy={shooting} onShoot={(t) => void shootFrame(shoot.clip, t)} onTrim={(t) => { setTrim(shoot.clip, t); toast({ title: t ? `Đã cắt ${shoot.clip}: giữ ${t[0].toFixed(1)}s đến ${t[1].toFixed(1)}s` : `Đã bỏ cắt ${shoot.clip}`, desc: t ? "Ghép và xuất sẽ dùng đoạn này. Video gốc vẫn còn, cắt lại bất cứ lúc nào." : undefined, tone: "success" }); }} onClose={() => setShoot(null)} />}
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
            onSend={() => send(openView.clip.id)}
            onConfirm={() => confirmLast(openView.clip.id)}
            onEdit={() => editVideo(openView.clip.id)}
            trim={trims[openView.clip.id]}
          />
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
      <input ref={audioRef} type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" className="hidden" onChange={onAudio} />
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
