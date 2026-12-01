import type { CanvasNode } from "../types";
import { isImageNode } from "./canvas-node";

export function listCanvasCoverCandidates(nodes: readonly CanvasNode[]) {
    const candidates = nodes.filter(isImageNode).filter(({ content }) =>
        Boolean(content.source || content.storageKey || content.objectStorage?.url)).reverse();
    const completionTime = (node: (typeof candidates)[number]) => Date.parse(node.execution.completedAt ?? "");
    // 老画布和上传图片可能没有完成时间，保留它们在场景中的添加顺序。
    const dated = candidates.filter((node) => Number.isFinite(completionTime(node)))
        .sort((a, b) => completionTime(b) - completionTime(a));
    let nextDated = 0;
    return candidates.map((node) => Number.isFinite(completionTime(node)) ? dated[nextDated++] : node);
}
