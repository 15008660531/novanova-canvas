"use client";

import { Frame } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useMediaUrl } from "@/shared/hooks/use-media-url";
import { listCanvasCoverCandidates } from "../domain/canvas-project-cover";
import type { CanvasDocument, CanvasImageContent } from "../types";
import { CanvasProjectPreview } from "./canvas-project-preview";

function CanvasCoverImage({ id, content, onUnavailable }: {
    id: string;
    content: CanvasImageContent;
    onUnavailable: (id: string, content: CanvasImageContent) => void;
}) {
    const { source, storageKey, objectStorage } = content;
    const { url, failed, onError } = useMediaUrl({
        url: source || objectStorage?.url,
        storageKey,
        kind: "image",
    });

    useEffect(() => {
        if (failed) onUnavailable(id, content);
    }, [content, failed, id, onUnavailable]);

    return url ? <img src={url} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" onError={onError} /> : null;
}

export function CanvasProjectCover({ document }: { document: CanvasDocument }) {
    const nodes = document.scene.nodes;
    const candidates = useMemo(() => listCanvasCoverCandidates(nodes), [nodes]);
    const [unavailable, setUnavailable] = useState<Map<string, CanvasImageContent>>(() => new Map());
    const markUnavailable = useCallback((id: string, content: CanvasImageContent) => {
        setUnavailable((current) => current.get(id) === content ? current : new Map(current).set(id, content));
    }, []);
    const cover = candidates.find(({ id, content }) => {
        const rejected = unavailable.get(id);
        return !rejected || rejected.source !== content.source || rejected.storageKey !== content.storageKey
            || rejected.objectStorage?.url !== content.objectStorage?.url;
    });

    return (
        <div className="relative aspect-video w-full overflow-hidden bg-[var(--studio-surface-soft)]">
            {cover ? <CanvasCoverImage key={JSON.stringify([cover.id, cover.content.storageKey, cover.content.source || cover.content.objectStorage?.url])} id={cover.id} content={cover.content} onUnavailable={markUnavailable} />
                : nodes.length ? <div className="pointer-events-none [&>svg]:rounded-none [&>svg]:border-0"><CanvasProjectPreview document={document} /></div>
                : <span aria-hidden="true" className="studio-caption absolute inset-0 grid place-items-center">
                    <Frame className="size-9 opacity-50" strokeWidth={1.25} />
                </span>}
        </div>
    );
}
