"use client";
import { currentLanguageTag } from "@/features/locale/translate";

import { translateMessage as translate } from "@/features/locale/translate";
import { useTranslation } from "@/features/locale/use-translation";


import { Check, Download, Ellipsis, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useRouter } from "@/shared/lib/team-navigation";
import { App, Button, Dropdown, Input } from "antd";

import { useCanvasStore } from "../stores/use-canvas-store";
import { useCanvasUiStore } from "../stores/use-canvas-ui-store";
import type { CanvasDocument } from "../types";
import { exportCanvasDocuments } from "../utils/canvas-export";
import { CanvasProjectCover } from "./canvas-project-cover";

type CanvasProjectCardProps = {
    document: CanvasDocument;
    selectionMode: boolean;
};

export function CanvasProjectCard({ document, selectionMode }: CanvasProjectCardProps) {
    const translate = useTranslation();
    const { message } = App.useApp();
    const router = useRouter();
    const renameDocument = useCanvasStore((state) => state.renameDocument);
    const renameDraft = useCanvasUiStore((state) => state.renameDraft);
    const documentId = document.identity.id;
    const selected = useCanvasUiStore((state) => state.selectedDocumentIds.includes(documentId));
    const beginRename = useCanvasUiStore((state) => state.beginRename);
    const changeRenameTitle = useCanvasUiStore((state) => state.changeRenameTitle);
    const endRename = useCanvasUiStore((state) => state.endRename);
    const setDocumentSelected = useCanvasUiStore((state) => state.setDocumentSelected);
    const requestDocumentDeletion = useCanvasUiStore((state) => state.requestDocumentDeletion);
    const editing = renameDraft?.documentId === documentId;
    const [isExporting, setIsExporting] = useState(false);
    const openDocument = () => {
        if (selectionMode) setDocumentSelected(documentId, !selected);
        else router.push(`/canvas/${documentId}`);
    };
    const saveRename = () => {
        if (editing) renameDocument(documentId, renameDraft.title);
        endRename();
    };
    const exportDocument = async () => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            await exportCanvasDocuments([document], document.identity.title || translate("canvas.infiniteCanvas"));
        } catch {
            message.error(translate("canvas.exportFailedTryAgainLater"));
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <article className={`min-w-0 overflow-hidden rounded-lg border bg-[var(--studio-panel-solid)] transition-colors ${selectionMode && selected ? "border-[var(--studio-primary)]" : "border-[var(--studio-line)] hover:border-[var(--studio-line-strong)]"}`}>
            <div className="relative border-b border-[var(--studio-line)]">
                <button type="button" className="block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--studio-primary)]" onClick={openDocument}
                    aria-label={translate(selectionMode ? "canvas.select" : "canvas.openCanvas", { value0: document.identity.title })}
                    aria-pressed={selectionMode ? selected : undefined}>
                    <CanvasProjectCover document={document} />
                </button>
                {selectionMode && (
                    <label className="absolute top-2.5 left-2.5 grid size-7 cursor-pointer place-items-center rounded-md border border-[var(--studio-line-strong)] bg-[var(--studio-panel-solid)]">
                        <input type="checkbox" className="size-4 cursor-pointer accent-[var(--studio-primary)]" checked={selected}
                            onChange={(event) => setDocumentSelected(documentId, event.target.checked)} aria-label={translate("canvas.select", { value0: document.identity.title })} />
                    </label>
                )}
            </div>
            <div className="flex min-w-0 items-start justify-between gap-2 px-3 py-3 sm:px-3.5">
                <div className="min-w-0 flex-1">
                    {editing ? (
                        <Input
                            autoFocus
                            value={renameDraft.title}
                            aria-label={translate("canvas.canvasName")}
                            onChange={(event) => changeRenameTitle(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") saveRename();
                                if (event.key === "Escape") endRename();
                            }}
                        />
                    ) : (
                        <h3 className="min-w-0">
                            <button type="button" className="studio-title block w-full text-left text-sm! font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-[var(--studio-primary)]" title={document.identity.title} onClick={openDocument}>
                                <span className="block truncate">{document.identity.title}</span>
                            </button>
                        </h3>
                    )}
                    <p className="studio-caption mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                        <span>{describeCanvasDocument(document)}</span>
                        <time dateTime={document.identity.updatedAt}>{formatCanvasDocumentTime(document.identity.updatedAt)}</time>
                    </p>
                </div>
                <div className="flex shrink-0 items-center">
                    {editing ? (
                        <>
                            <Button type="text" size="small" icon={<Check className="size-4" />} onClick={saveRename}>{translate("canvas.save")}</Button>
                            <Button type="text" size="small" icon={<X className="size-4" />} onClick={endRename}>{translate("canvas.cancel")}</Button>
                        </>
                    ) : !selectionMode && (
                        <Dropdown trigger={["click"]} placement="bottomRight" menu={{
                            items: [
                                { key: "rename", icon: <Pencil className="size-4" />, label: translate("canvas.rename"), onClick: () => beginRename(documentId, document.identity.title) },
                                { key: "export", icon: <Download className="size-4" />, label: translate("canvas.export"), onClick: () => void exportDocument() },
                                { type: "divider" },
                                { key: "delete", icon: <Trash2 className="size-4" />, label: translate("canvas.delete"), danger: true, onClick: () => requestDocumentDeletion([documentId]) },
                            ],
                        }}>
                            <Button type="text" size="small" icon={<Ellipsis className="size-4" />} loading={isExporting} aria-label={translate("canvas.libraryMoreActions", { value0: document.identity.title })} />
                        </Dropdown>
                    )}
                </div>
            </div>
        </article>
    );
}

function describeCanvasDocument(document: CanvasDocument): string {
    if (!document.scene.nodes.length) return translate("canvas.emptyCanvas");
    const nodeText = translate("canvas.nodes_4f04bf", { value0: document.scene.nodes.length });
    const connectionText = translate("canvas.connections", { value0: document.scene.connections.length });
    return `${nodeText} · ${connectionText}`;
}

function formatCanvasDocumentTime(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return translate("canvas.updateTimeUnknown");
    return translate("canvas.updated", { value0: new Intl.DateTimeFormat(currentLanguageTag(), { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(date) });
}
