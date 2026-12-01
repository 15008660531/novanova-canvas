import { nanoid } from "nanoid";

import { translateMessage as translate } from "@/features/locale/translate";

import { createImageNode, createVideoNode } from "../constants";
import type { CanvasConnection, CanvasDocument, CanvasNode, CanvasScene } from "../types";
import { readCanvasNodesBounds } from "./canvas-batch-connection";
import { createCanvasDocument } from "./canvas-document";
import { applyCanvasNodeAttributes, isImageNode, isVideoNode, updateCanvasNodeFrame } from "./canvas-node";
import { createCanvasConnection, findNonOverlappingCanvasNodePosition } from "./canvas-page-node";

const STARTER_IMAGE_PREFIX = "starter-image-";
const STARTER_VIDEO_PREFIX = "starter-video-";

export function canvasStarterExampleNodeId(projectId: string, kind: "image" | "video") {
    return `${projectId}-example-${kind}`;
}

export function createCanvasStarterExamples(projectId: string, y: number) {
    const image = createImageNode({ id: canvasStarterExampleNodeId(projectId, "image"), title: translate("canvas.starterExampleImageTitle"), position: { x: 100, y } });
    const video = createVideoNode({ id: canvasStarterExampleNodeId(projectId, "video"), title: translate("canvas.starterExampleVideoTitle"), position: { x: 550, y } });
    image.content = { source: "/examples/lighthouse/lighthouse.png", mimeType: "image/png" };
    video.content = { source: "/examples/lighthouse/lighthouse.mp4", mimeType: "video/mp4" };
    return {
        nodes: [updateCanvasNodeFrame(image, { width: 340, height: 340, naturalWidth: 2048, naturalHeight: 2048 }), updateCanvasNodeFrame(video, { width: 340, height: 340 })],
        connection: createCanvasConnection(`${projectId}-example-connection`, image.id, video.id, "right", "left"),
    };
}

export function addCanvasStarterExamples(scene: CanvasScene, projectId: string): CanvasScene {
    const imageId = canvasStarterExampleNodeId(projectId, "image");
    const videoId = canvasStarterExampleNodeId(projectId, "video");
    const existing = scene.nodes.find((node) => node.id === imageId || node.id === videoId);
    const top = scene.nodes.reduce((y, node) => Math.min(y, node.frame.position.y), 0);
    const examples = createCanvasStarterExamples(projectId, existing?.frame.position.y ?? top - 430);
    const missing = examples.nodes.filter((node) => !scene.nodes.some((current) => current.id === node.id));
    if (!missing.length) return scene;
    const added = missing.map((node) => {
        if (!existing) return node;
        const direction = node.kind === "image" ? -1 : 1;
        const preferred = { x: existing.frame.position.x + direction * 450, y: existing.frame.position.y };
        const position = findNonOverlappingCanvasNodePosition(scene.nodes, preferred, node.frame.width, node.frame.height);
        return updateCanvasNodeFrame(node, { position });
    });
    return {
        ...scene,
        nodes: [...scene.nodes, ...added],
        connections: scene.connections.some((edge) => edge.source.nodeId === imageId && edge.target.nodeId === videoId)
            ? scene.connections : [...scene.connections, examples.connection],
    };
}

export function initializeCanvasStarterExamples(document: CanvasDocument, size: { width: number; height: number }): CanvasDocument {
    const projectId = document.identity.id;
    if (!projectId.startsWith("starter-canvas-") || document.preferences.starterExamplesInitialized) return document;

    const scene = addCanvasStarterExamples(document.scene, projectId);
    const ids = new Set([canvasStarterExampleNodeId(projectId, "image"), canvasStarterExampleNodeId(projectId, "video")]);
    const bounds = readCanvasNodesBounds(scene.nodes.filter((node) => ids.has(node.id)));
    const top = Math.min(302, size.height / 2);
    const height = Math.max(1, size.height - top - 56);
    const zoom = bounds ? Math.min(0.65, Math.max(1, size.width - 32) / bounds.width, height / bounds.height) : scene.viewport.zoom;
    const viewport = bounds ? {
        offsetX: size.width / 2 - (bounds.left + bounds.width / 2) * zoom,
        offsetY: top + height / 2 - (bounds.top + bounds.height / 2) * zoom,
        zoom,
    } : scene.viewport;
    return {
        ...document,
        scene: { ...scene, viewport },
        preferences: { ...document.preferences, starterExamplesInitialized: true },
    };
}

export function createCanvasStarterProject() {
    const document = createCanvasDocument({
        id: nanoid(),
        title: translate("canvas.starterProjectTitle"),
        now: new Date().toISOString(),
    });
    const image = applyCanvasNodeAttributes(createImageNode({
        id: STARTER_IMAGE_PREFIX + nanoid(),
        title: translate("canvas.starterImageTitle"),
        position: { x: 100, y: 250 },
    }), { prompt: translate("canvas.starterImagePrompt") });
    const video = applyCanvasNodeAttributes(createVideoNode({
        id: STARTER_VIDEO_PREFIX + nanoid(),
        title: translate("canvas.starterVideoTitle"),
        position: { x: 735, y: 250 },
    }), { prompt: translate("canvas.starterVideoPrompt"), videoGenerationMode: "image-to-video" });
    document.scene = {
        nodes: [image, video],
        connections: [createCanvasConnection(nanoid(), image.id, video.id, "right", "left")],
        viewport: { offsetX: 12, offsetY: 30, zoom: 0.65 },
    };
    return document;
}

export function readCanvasStarterNodes(projectId: string, nodes: readonly CanvasNode[], connections: readonly CanvasConnection[]) {
    if (!projectId.startsWith("starter-canvas-")) return null;

    const [guide, legacyImage, legacyVideo] = nodes;
    const image = nodes.find((node) => node.id.startsWith(STARTER_IMAGE_PREFIX)) ?? (guide?.kind === "text" ? legacyImage : undefined);
    const video = nodes.find((node) => node.id.startsWith(STARTER_VIDEO_PREFIX)) ?? (guide?.kind === "text" ? legacyVideo : undefined);
    if (!image || !video || !isImageNode(image) || !isVideoNode(video)) return null;

    const imageResult = image.content.source ? image : nodes.find((node) =>
        isImageNode(node) && Boolean(node.content.source) && image.grouping.childIds.includes(node.id));
    const videoResult = video.content.source ? video : nodes.find((node) =>
        isVideoNode(node) && Boolean(node.content.source) &&
        connections.some((edge) => edge.source.nodeId === video.id && edge.target.nodeId === node.id));
    return { image, video, imageResult, videoResult };
}
