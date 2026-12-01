"use client";
import { translateMessage as translate } from "@/features/locale/translate";
import { useTranslation } from "@/features/locale/use-translation";


import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "@/shared/lib/team-navigation";
import { App, Button } from "antd";
import { Download, FileUp, Plus, Square, SquareCheck, Trash2 } from "lucide-react";

import { AppHeaderActions } from "@/features/app-shell/components/app-header-actions";
import { CanvasDeleteProjectsDialog } from "@/features/canvas/components/canvas-delete-projects-dialog";
import { CanvasProjectCard } from "@/features/canvas/components/canvas-project-card";
import { createCanvasStarterProject } from "@/features/canvas/domain/canvas-starter-project";
import { CANVAS_EXPORT_APP_ID, CANVAS_EXPORT_MANIFEST_NAME, CANVAS_EXPORT_VERSION, type CanvasExportFile } from "@/features/canvas/export-types";
import { useCanvasStore } from "@/features/canvas/stores/use-canvas-store";
import { useCanvasUiStore } from "@/features/canvas/stores/use-canvas-ui-store";
import { exportCanvasDocuments } from "@/features/canvas/utils/canvas-export";
import { setMediaBlob } from "@/features/storage/services/file-storage";
import { setImageBlob } from "@/features/storage/services/image-storage";
import { readZip } from "@/shared/lib/zip";
import { getCanvasNodeTemplate } from "@/features/canvas/constants";
import { createCanvasNode } from "@/features/canvas/pages/canvas-client-page-helpers";
import { readHomepageCanvasStarter } from "@/features/homepage/lib/homepage-navigation";
import { readInitialPromptFromLocation, storeInitialPromptForNavigation } from "@/shared/lib/initial-prompt";
import { useUserStore } from "@/features/auth/stores/use-user-store";
import { useTeamStore } from "@/features/team/stores/use-team-store";
import { initializeCanvasStarterProject } from "@/services/api/server";

export default function CanvasPage() {
    const translate = useTranslation();
    const { message } = App.useApp();
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const hydrated = useCanvasStore((state) => state.hydrated);
    const documents = useCanvasStore((state) => state.documents);
    const createDocument = useCanvasStore((state) => state.createDocument);
    const replaceScene = useCanvasStore((state) => state.replaceScene);
    const importDocument = useCanvasStore((state) => state.importDocument);
    const selection = useCanvasUiStore((state) => state.selectedDocumentIds);
    const clearDocumentSelection = useCanvasUiStore((state) => state.clearDocumentSelection);
    const requestDocumentDeletion = useCanvasUiStore((state) => state.requestDocumentDeletion);
    const initialPromptHandledRef = useRef(false);
    const starterAttemptedFor = useRef<string | null>(null);
    const userId = useUserStore((state) => state.user?.id);
    const [isImporting, setIsImporting] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);
    const sortedDocuments = useMemo(() => [...documents].sort((a, b) =>
        (Date.parse(b.identity.updatedAt) || 0) - (Date.parse(a.identity.updatedAt) || 0)), [documents]);
    const selectedDocuments = documents.filter(({ identity }) => selection.includes(identity.id));

    useEffect(() => clearDocumentSelection, [clearDocumentSelection]);

    useEffect(() => {
        if (!hydrated || initialPromptHandledRef.current) return;
        const starter = readHomepageCanvasStarter(window.location.search);
        const initialPrompt = readInitialPromptFromLocation();
        if (!starter && !initialPrompt) return;
        initialPromptHandledRef.current = true;
        const documentId = createDocument(`${translate("canvas.infiniteCanvas")} ${documents.length + 1}`);
        if (starter === "image" || starter === "video") {
            const template = getCanvasNodeTemplate(starter);
            // 节点坐标是中心点。左侧导航宽 280，顶栏高 56，起点放在它们右边，打开后就能看到。
            const node = createCanvasNode(starter, { x: 312 + template.width / 2, y: 96 + template.height / 2 });
            replaceScene(documentId, { nodes: [node], connections: [], viewport: { offsetX: 0, offsetY: 0, zoom: 1 } }, { immediate: true });
        }
        if (initialPrompt) storeInitialPromptForNavigation(initialPrompt);
        router.replace(`/canvas/${documentId}`);
    }, [createDocument, documents.length, hydrated, replaceScene, router, translate]);

    useEffect(() => {
        const canvas = useCanvasStore.getState();
        if (!canvas.hydrated || canvas.documents.length || !userId || starterAttemptedFor.current === userId) return;
        starterAttemptedFor.current = userId;
        const teamId = useTeamStore.getState().team?.id;
        void initializeCanvasStarterProject(createCanvasStarterProject()).then((projects) => {
            if (useUserStore.getState().user?.id !== userId || useTeamStore.getState().team?.id !== teamId) return;
            useCanvasStore.setState((state) => ({
                documents: [...state.documents, ...projects.filter((project) => !state.documents.some((item) => item.identity.id === project.identity.id))],
            }));
        }).catch(() => {
            message.error(translate("canvas.starterProjectLoadFailed"));
        });
    }, [hydrated, userId, message, translate]);

    const createAndOpenProject = () => {
        const documentId = createDocument(`${translate("canvas.infiniteCanvas")} ${documents.length + 1}`);
        const initialPrompt = readInitialPromptFromLocation();
        if (initialPrompt) storeInitialPromptForNavigation(initialPrompt);
        router.push(`/canvas/${documentId}`);
    };

    const importCanvasArchive = async (file?: File) => {
        if (!file || isImporting) return;
        setIsImporting(true);
        try {
            const archive = await readZip(file);
            const exportFile = await readArchiveExportFile(archive);
            await restoreArchiveFiles(archive, exportFile);
            exportFile.documents.forEach((item) => importDocument(item.document));
            message.success(translate("canvas.importedCanvases", { value0: exportFile.documents.length }));
        } catch {
            message.error(translate("canvas.invalidCanvasArchiveChooseAnotherFile"));
        } finally {
            setIsImporting(false);
            resetFileInput(fileInputRef.current);
        }
    };

    const exportSelectedCanvasArchives = async () => {
        if (isExporting || !selectedDocuments.length) return;
        setIsExporting(true);
        try {
            await exportCanvasDocuments(
                selectedDocuments,
                translate("canvas.infiniteCanvasProjects", { value0: selectedDocuments.length }),
            );
        } catch {
            message.error(translate("canvas.exportFailedTryAgainLater"));
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <main className="studio-page h-full overflow-auto">
            <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 md:px-8 md:py-7">
                <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-[var(--studio-line)] pb-4 md:pb-5">
                    <h1 className="studio-title mr-auto pl-11 text-2xl font-semibold tracking-tight md:pl-0 md:text-[28px]">{translate("canvas.infiniteCanvas")}</h1>
                    <div className="order-2 ml-auto flex w-full flex-wrap items-center justify-end gap-2 sm:order-1 sm:w-auto">
                        <Button disabled={!hydrated || isImporting || isExporting} icon={<FileUp className="size-4" />} loading={isImporting} onClick={() => fileInputRef.current?.click()}>
                            {translate("canvas.libraryImport")}</Button>
                        <Button disabled={!hydrated} type="primary" icon={<Plus className="size-4" />} onClick={createAndOpenProject}>
                            {translate("canvas.newCanvas")}</Button>
                    </div>
                    <AppHeaderActions className="order-1 ml-auto max-w-full flex-wrap justify-end sm:order-2 sm:ml-0" />
                </header>

                {!hydrated ? (
                    <section className="studio-subtitle py-10 text-sm" role="status">{translate("canvas.loadingCanvas")}</section>
                ) : sortedDocuments.length ? (
                    <section aria-labelledby="recent-canvases">
                        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                            <h2 id="recent-canvases" className="studio-title text-sm font-semibold sm:text-base">{translate("canvas.libraryRecent")}</h2>
                            <div className="flex flex-wrap items-center gap-1">
                                {selectionMode && (
                                    <>
                                        <span className="studio-caption mr-2 text-xs" aria-live="polite">{translate("canvas.librarySelectedCount", { value0: selectedDocuments.length })}</span>
                                        <Button size="small" type="text" icon={<Download className="size-3.5" />} disabled={!selectedDocuments.length || isImporting} loading={isExporting} onClick={() => void exportSelectedCanvasArchives()}>
                                            {translate("canvas.exportSelected")}
                                        </Button>
                                        <Button size="small" type="text" danger icon={<Trash2 className="size-3.5" />} disabled={!selectedDocuments.length || isExporting} onClick={() => requestDocumentDeletion(selectedDocuments.map(({ identity }) => identity.id))}>
                                            {translate("canvas.deleteSelected")}
                                        </Button>
                                    </>
                                )}
                                <Button size="small" type="text" icon={selectionMode ? <SquareCheck className="size-3.5" /> : <Square className="size-3.5" />} aria-pressed={selectionMode} onClick={() => {
                                    if (selectionMode) clearDocumentSelection();
                                    setSelectionMode(!selectionMode);
                                }}>{translate(selectionMode ? "canvas.librarySelectionDone" : "canvas.librarySelect")}</Button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                            {sortedDocuments.map((document) => (
                                <CanvasProjectCard key={document.identity.id} document={document} selectionMode={selectionMode} />
                            ))}
                        </div>
                    </section>
                ) : (
                    <section className="mt-5 flex flex-col items-center rounded-lg border border-dashed border-[var(--studio-line-strong)] bg-[var(--studio-surface-soft)] px-4 py-10 text-center">
                        <h2 className="studio-title text-base font-semibold">{translate("canvas.noCanvasesYet")}</h2>
                        <p className="studio-subtitle mt-2 text-sm">{translate("canvas.createACanvasToSaveItsNodesConnectionsAnd")}</p>
                        <Button type="primary" className="mt-4" icon={<Plus className="size-4" />} onClick={createAndOpenProject}>
                            {translate("canvas.newCanvas")}</Button>
                    </section>
                )}
            </div>

            <input ref={fileInputRef} type="file" accept="application/zip,.zip" className="hidden" onChange={(event) => void importCanvasArchive(event.target.files?.[0])} />
            <CanvasDeleteProjectsDialog />
        </main>
    );
}

async function readArchiveExportFile(archive: Awaited<ReturnType<typeof readZip>>) {
    const manifestFile = archive.get(CANVAS_EXPORT_MANIFEST_NAME);
    if (!manifestFile) {
        throw new Error(translate("canvas.missingProjectManifest"));
    }
    const parsedFile = JSON.parse(await manifestFile.text()) as CanvasExportFile;
    if (parsedFile.app !== CANVAS_EXPORT_APP_ID || parsedFile.version !== CANVAS_EXPORT_VERSION || !Array.isArray(parsedFile.documents)) {
        throw new Error(translate("canvas.invalidCanvasArchive"));
    }
    return parsedFile;
}

async function restoreArchiveFiles(archive: Awaited<ReturnType<typeof readZip>>, exportFile: CanvasExportFile) {
    await Promise.all(
        exportFile.documents.flatMap((documentItem) =>
            documentItem.files.map(async (fileItem) => {
                const fileBlob = archive.get(fileItem.path);
                if (!fileBlob) return;
                const typedBlob = fileBlob.type ? fileBlob : fileBlob.slice(0, fileBlob.size, fileItem.mimeType);
                if (fileItem.storageKey.startsWith("image:")) {
                    await setImageBlob(fileItem.storageKey, typedBlob);
                    return;
                }
                await setMediaBlob(fileItem.storageKey, typedBlob);
            }),
        ),
    );
}

function resetFileInput(input: HTMLInputElement | null) {
    if (input) {
        input.value = "";
    }
}
