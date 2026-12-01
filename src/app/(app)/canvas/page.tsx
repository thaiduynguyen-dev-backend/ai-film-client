"use client";

import "@xyflow/react/dist/style.css";
import "@/components/canvas/canvas.css";
import { Background, BackgroundVariant, Controls, MiniMap, Panel, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Connection, type Edge, type Node } from "@xyflow/react";
import { Check, Film, LayoutGrid, Waypoints } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ClipPanel from "@/components/canvas/ClipPanel";
import { CanvasCtx, type CanvasCtxValue } from "@/components/canvas/ctx";
import { nodeTypes } from "@/components/canvas/nodes";
import { useToast } from "@/components/Toast";
import { Btn } from "@/components/ui";
import { checkImage, uploadAssetImage } from "@/lib/assetImages";
import { buildEdges, buildNodes, clipNodeId, indexNames, nodeIdOf, viewOfClip, type ClipView } from "@/lib/canvasGraph";
import { useCanvasState } from "@/lib/canvasState";
import { useEpisode } from "@/lib/episode";
import { useImportedScript } from "@/lib/scriptImport";
import { useRuns } from "@/lib/runs";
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
};

function Flow({ initialNodes, edges, onOpen, onClose, onPersist, onConnect, onEdgesDelete }: FlowProps) {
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
      onConnect={onConnect}
      onEdgesDelete={onEdgesDelete}
      isValidConnection={(c) => /^[av]:/.test(c.source ?? "") && (c.target ?? "").startsWith("c:") && c.targetHandle === "in"}
      fitView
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
        <span className="inline-flex items-center gap-1.5"><i className="rf-line rf-line-next" /> Khung cuối nối clip</span>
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
  const { fitView } = useReactFlow();

  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [resetN, setResetN] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef("");

  const names = useMemo(() => indexNames(ep.assets, ep.voices), [ep.assets, ep.voices]);
  const views = useMemo(
    () => ep.clips.map((c) => viewOfClip(c, ep.clips.find((x) => x.id === c.dependsOn), names, cs.saved, versions[c.id], project.ratio)),
    [ep.clips, names, cs.saved, versions, project.ratio],
  );
  const viewMap = useMemo(() => new Map<string, ClipView>(views.map((v) => [v.clip.id, v])), [views]);
  const openView = open ? viewMap.get(open) : undefined;
  const related = useMemo(() => new Set(openView?.refs ?? []), [openView]);
  const edges = useMemo(() => buildEdges(views, names, openView ? openView.clip.id : null), [views, names, openView]);

  // Node chỉ dựng lại khi cấu trúc đổi (thêm bớt clip, tài sản, giọng) hoặc khi xếp lại bố cục
  const structure = `${episode}|${resetN}|${ep.clips.map((c) => c.id).join()}|${ep.assets.map((a) => a.name).join()}|${ep.voices.map((v) => v.name).join()}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialNodes = useMemo(() => buildNodes(ep.clips, ep.assets, ep.voices, cs.saved, `Tập ${ep.tap ?? ""}`.trim()), [structure]);

  const openClip = useCallback((id: string) => {
    setOpen(id);
    const v = viewMap.get(id);
    const ids = [clipNodeId(id), ...(v?.refs ?? []).map((n) => nodeIdOf(names.get(n)?.kind ?? "asset", n))];
    setTimeout(() => fitView({ nodes: ids.map((nid) => ({ id: nid })), padding: FIT_PAD, duration: 450, maxZoom: 0.95 }), 40);
  }, [viewMap, names, fitView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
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
      setAssetImage(name, { key: r.key, fileName: f.name });
      toast({ title: `Đã tải ảnh cho ${name}`, desc: "Ảnh ở trạng thái Chờ duyệt. Bấm Duyệt trên node để dùng cho clip.", tone: "success" });
    } catch (err) {
      toast({ title: "Không tải được ảnh", desc: err instanceof Error ? err.message : "Lỗi không rõ", tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  const approve = useCallback((name: string) => setAssetStatus([name], "Đã duyệt"), [setAssetStatus]);
  // Chưa nối BytePlus: chạy mô phỏng (tiến độ vài giây rồi ra video giả, không tốn tiền)
  const send = useCallback((id: string) => {
    const v = viewMap.get(id);
    if (!v || !v.ready) return;
    runs.start(id, { draft: v.opts.draft, model: v.opts.draft ? "2.5" : v.opts.model, res: v.opts.res, dur: v.opts.dur ?? v.clip.dur, cost: v.cost });
    toast({ title: `Đang tạo ${id} (mô phỏng)`, desc: "Video giả, không gọi BytePlus, không tốn tiền. Khoảng 6 giây.", tone: "success" });
  }, [viewMap, runs, toast]);
  const confirmLast = useCallback((id: string) => {
    runs.confirm(id);
    toast({ title: `Đã xác nhận khung cuối ${id}`, desc: "Clip kế tiếp được mở khóa nếu đủ ảnh đã duyệt và prompt đủ 12 khối.", tone: "success" });
  }, [runs, toast]);

  const saveVer = () => {
    if (!openView) return;
    const nv = saveVersion(openView.clip.id, openView.blocks, "Cập nhật mô tả shot từ canvas.");
    cs.setDraft(openView.clip.id, null);
    toast({ title: `Đã lưu ${nv.id}`, desc: "Xem trong Phiên bản của clip.", tone: "success" });
  };

  const onConnect = (c: Connection) => {
    const m = /^[av]:(.+)$/.exec(c.source ?? "");
    const clip = (c.target ?? "").replace(/^c:/, "");
    if (m && clip) cs.link(clip, m[1]);
  };
  const onEdgesDelete = (es: Edge[]) => {
    for (const e of es) {
      if (e.source.startsWith("c:")) continue;
      const [name, clip] = e.id.slice(2).split(">");
      if (name && clip) cs.unlink(clip, name);
    }
  };

  const ctx: CanvasCtxValue = { names, views: viewMap, open, related, openClip, pickImage, approve, send, busy };
  const approved = ep.assets.filter((a) => a.status === "Đã duyệt").length;
  const ready = views.filter((v) => v.ready).length;
  const doneN = views.filter((v) => v.clip.run?.videoUrl).length;
  const confirmedN = views.filter((v) => v.clip.run?.fullConfirmed).length;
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
            <p className="text-[11.5px] leading-tight text-muted">Tài sản nối thẳng vào clip. Gõ @Tên trong mô tả là tự nối.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[12.5px] text-muted">
          <span><b className="font-semibold text-fg">{approved}</b>/{ep.assets.length} ảnh đã duyệt</span>
          <span><b className="font-semibold text-fg">{ready}</b>/{views.length} clip sẵn sàng tạo</span>
          <span className="rounded-full bg-warn/10 px-2.5 py-0.5 text-[11.5px] font-medium text-warn" title="Chưa nối BytePlus: bấm Tạo clip chỉ chạy thử với video giả">Chế độ mô phỏng · video giả, không tốn tiền</span>
        </div>
        <Btn size="sm" icon={LayoutGrid} className="ml-auto" onClick={() => { cs.resetLayout(); setResetN((n) => n + 1); setOpen(null); }}>Xếp lại bố cục</Btn>
      </div>

      {views.length > 0 && confirmedN === views.length && (
        <div className="flex flex-wrap items-center gap-3 border-b border-ok/30 bg-ok/10 px-6 py-2.5 text-[13px] text-ok">
          <Check size={16} />
          <span><b className="font-semibold">Đủ {views.length}/{views.length} clip, khoảng {totalSec} giây.</b> Bước tiếp theo là ghép thành tập.</span>
          <span className="ml-auto flex items-center gap-2">
            <Link href="/assemble"><Btn size="sm" variant="primary" icon={Film}>Ghép và xuất tập</Btn></Link>
            <Link href="/notes/ledger"><Btn size="sm">Ghi Sổ chuẩn</Btn></Link>
          </span>
        </div>
      )}
      {views.length > 0 && doneN === views.length && confirmedN < views.length && (
        <div className="flex items-center gap-2 border-b border-accent/25 bg-accent/10 px-6 py-2 text-[12.5px] text-accent">
          Đã tạo đủ {doneN}/{views.length} clip, còn {views.length - confirmedN} clip chưa xác nhận khung cuối. Mở clip đó rồi bấm “Xác nhận khung cuối”.
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <CanvasCtx.Provider value={ctx}>
          <Flow key={structure} initialNodes={initialNodes} edges={edges} onOpen={openClip} onClose={() => setOpen(null)} onPersist={cs.setPositions} onConnect={onConnect} onEdgesDelete={onEdgesDelete} />
        </CanvasCtx.Provider>
        {openView && (
          <ClipPanel
            key={openView.clip.id}
            view={openView}
            names={names}
            nextV={nextV}
            onClose={() => setOpen(null)}
            onDraft={(t) => cs.setDraft(openView.clip.id, t)}
            onOpts={(o) => cs.setOpts(openView.clip.id, o)}
            onLink={(n) => cs.link(openView.clip.id, n)}
            onUnlink={(n) => cs.unlink(openView.clip.id, n)}
            onSave={saveVer}
            onSend={() => send(openView.clip.id)}
            onConfirm={() => confirmLast(openView.clip.id)}
          />
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
    </div>
  );
}

export default function CanvasPage() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
