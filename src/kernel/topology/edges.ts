/**
 * kernel/topology/edges — 开放边集的纯函数操作（报告 §7.2.1）。
 *
 * 底座物理上是完全图，这里只操作「开放边集」；未声明即关闭
 * （deny-by-default）。所有更新函数不可变：返回新数组，不改入参。
 */
import { Edge, type Vertex } from './schema.js';

/** 有向完全图的边容量 n(n-1)；UI 与工具的“开放边 x/y”统一使用本口径。 */
export function directedEdgeCapacity(vertexCount: number): number {
  return Math.max(0, vertexCount) * Math.max(0, vertexCount - 1);
}

/** n(n-1) 个有序对，按输入顺序稳定枚举（先行后列）。 */
export function completeGraphPairs(ids: string[]): Array<{ from: string; to: string }> {
  const pairs: Array<{ from: string; to: string }> = [];
  for (const from of ids) {
    for (const to of ids) {
      if (from !== to) pairs.push({ from, to });
    }
  }
  return pairs;
}

/** 精确匹配有向边；A→B 不蕴含 B→A（A2 半双工）。 */
export function findEdge(edges: Edge[], from: string, to: string): Edge | undefined {
  return edges.find((e) => e.from === from && e.to === to);
}

/** deny-by-default：只在开放边集中显式声明的边才开放。 */
export function isOpen(edges: Edge[], from: string, to: string): boolean {
  return findEdge(edges, from, to) !== undefined;
}

/** 不可变开边：同 (from,to) 已存在则替换，否则追加。 */
export function openEdge(edges: Edge[], edge: Edge): Edge[] {
  const idx = edges.findIndex((e) => e.from === edge.from && e.to === edge.to);
  if (idx === -1) return [...edges, edge];
  return edges.map((e, i) => (i === idx ? edge : e));
}

/** 不可变闭边：删除同 (from,to) 的边（不存在则返回内容相同的新数组）。 */
export function closeEdge(edges: Edge[], from: string, to: string): Edge[] {
  return edges.filter((e) => !(e.from === from && e.to === to));
}

/** 运行期开边补丁：只有提供的字段覆盖已有边；缺省字段保留（新边由 Edge schema 填默认值）。 */
export interface EdgePatch {
  readonly from: string;
  readonly to: string;
  readonly mode?: Edge['mode'];
  readonly wake?: Edge['wake'];
  readonly hopTTL?: number;
  readonly rate?: Edge['rate'];
  readonly budget?: Edge['budget'];
}

/** 完整 Edge 字段清单（除 from/to）的唯一来源；避免 service 与 persistence 各自维护。 */
const EDGE_PATCH_KEYS = ['mode', 'wake', 'hopTTL', 'rate', 'budget'] as const;

/**
 * 把补丁归约成完整 Edge：已有边未提供的字段保留；不存在时按新边默认值填充。
 * 返回值经 Edge schema 校验（非法 hopTTL 等在写台账前 fail-loud）。
 */
export function resolveEdge(existing: Edge | undefined, patch: EdgePatch): Edge {
  const candidate: Record<string, unknown> = { from: patch.from, to: patch.to };
  for (const key of EDGE_PATCH_KEYS) {
    const value = patch[key] ?? existing?.[key];
    if (value !== undefined) candidate[key] = value;
  }
  return Edge.parse(candidate);
}

/** 从台账 detail 提取开边补丁；缺少 from/to 的历史/非法事件返回 undefined。 */
export function edgePatchFromDetail(
  detail: Readonly<Record<string, unknown>>,
): EdgePatch | undefined {
  const from = String(detail['from'] ?? '');
  const to = String(detail['to'] ?? '');
  if (from.length === 0 || to.length === 0) return undefined;
  const patch: Record<string, unknown> = { from, to };
  for (const key of EDGE_PATCH_KEYS) {
    const value = detail[key];
    if (value !== undefined) patch[key] = value;
  }
  return patch as unknown as EdgePatch;
}

/**
 * 打开/部分更新一条有向边，并同步绑定 request-reply 的反向应答边。
 *  · 已有边按补丁部分更新（rate/budget 等未提供字段保留）；
 *  · request-reply 的自动 ack 是有向边：同步绑定 mode/wake/hopTTL，保留其自身 rate/budget；
 *  · 正向改成 notify/board 时不删除既有反向边（两条有向边互不替代）。
 */
export function openEdgeUpdate(edges: Edge[], patch: EdgePatch): Edge[] {
  const existing = findEdge(edges, patch.from, patch.to);
  const edge = resolveEdge(existing, patch);
  let next = openEdge(edges, edge);
  if (edge.mode === 'request-reply' && edge.from !== edge.to) {
    const ackExisting = findEdge(next, edge.to, edge.from);
    const ack = resolveEdge(ackExisting, {
      from: edge.to,
      to: edge.from,
      mode: 'request-reply',
      wake: 'never',
      hopTTL: edge.hopTTL,
    });
    next = openEdge(next, ack);
  }
  return next;
}

/**
 * request-reply 的反向应答绑定（§7.2.1/A2）：
 * 应答边 wake=never（投递不唤醒，最强防回声手段），hopTTL 与正向相同。
 * 其他模式原样返回。
 */
export function withReverseAck(edge: Edge): Edge[] {
  if (edge.mode !== 'request-reply') return [edge];
  const ack: Edge = {
    from: edge.to,
    to: edge.from,
    mode: 'request-reply',
    wake: 'never',
    hopTTL: edge.hopTTL,
  };
  return [edge, ack];
}

/**
 * 按树形默认开边：每个非根顶点生成 parent→child 请求边
 * （mode=request-reply, wake=on-reply, hopTTL=2）及反向应答边。
 */
export function treeEdges(vertices: Vertex[]): Edge[] {
  const edges: Edge[] = [];
  for (const v of vertices) {
    if (v.parent === null) continue;
    edges.push(
      ...withReverseAck({
        from: v.parent,
        to: v.id,
        mode: 'request-reply',
        wake: 'on-reply',
        hopTTL: 2,
      }),
    );
  }
  return edges;
}
