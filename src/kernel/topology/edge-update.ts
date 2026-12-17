/**
 * kernel/topology/edge-update —— 运行期开/改边的唯一完整归约。
 *
 * 独立于 edges.ts：本模块需要 Edge schema（zod）做默认值/合法性校验；
 * client 只复用 edges.ts 的纯几何函数，不能因 zod 进入浏览器产物。
 * service.link 与 persistence.replay 共用本模块，避免两份 Edge 字段清单。
 */
import { Edge } from './schema.js';
import { findEdge, openEdge } from './edges.js';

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

/** 完整 Edge 字段清单（除 from/to）的唯一来源。 */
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
