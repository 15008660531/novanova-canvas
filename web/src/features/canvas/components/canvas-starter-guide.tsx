"use client";

import { Button, Tour, type TourProps } from "antd";
import { ArrowRight, Check, ChevronDown, ChevronUp, CircleHelp, Download, ImageIcon, Play, ScanLine, Type, Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useTranslation } from "@/features/locale/use-translation";
import type { CanvasPreferences } from "../types";
import { useCanvasTheme } from "./canvas-theme-provider";

type StarterTourRecord = NonNullable<CanvasPreferences["starterTour"]>;

const STARTER_TOUR = {
    version: 1,
    autoStart: true,
    settingsTarget: "[data-canvas-prompt-panel]",
    actionPlacement: "bottom",
    settingsPlacement: "top",
    steps: [
        { id: "create", target: '[data-canvas-starter-step="create"]', action: "canvas.starterCreateNodeAction", title: "canvas.starterCreateNodeTitle", intro: "canvas.starterCreateNodeIntro", inSettings: null, icon: Type },
        { id: "image", target: '[data-canvas-starter-step="image"]', action: "canvas.starterOpenImage", title: "canvas.starterTourImageTitle", intro: "canvas.starterTourImageIntro", inSettings: "canvas.starterTourImageSettings", icon: ImageIcon },
        { id: "video", target: '[data-canvas-starter-step="video"]', action: "canvas.starterOpenVideo", title: "canvas.starterTourVideoTitle", intro: "canvas.starterTourVideoIntro", inSettings: "canvas.starterTourVideoSettings", icon: Video },
        { id: "play", target: '[data-canvas-starter-step="play"]', action: "canvas.starterPlayVideo", title: "canvas.starterTourPlayTitle", intro: "canvas.starterTourPlayIntro", inSettings: null, icon: Play },
        { id: "exampleImage", target: '[data-canvas-starter-step="exampleImage"]', action: "canvas.starterExampleImageAction", title: "canvas.starterExampleImageTitle", intro: "canvas.starterExampleImageIntro", inSettings: "canvas.starterExampleImageTools", icon: Download },
        { id: "exampleVideo", target: '[data-canvas-starter-step="exampleVideo"]', action: "canvas.starterExampleVideoAction", title: "canvas.starterExampleVideoTitle", intro: "canvas.starterExampleVideoIntro", inSettings: "canvas.starterExampleVideoTools", icon: ScanLine },
    ],
} as const;

const SCROLL_TO_TARGET = { block: "nearest", inline: "nearest" } as const;

interface CanvasStarterGuideProps {
    savedTour?: StarterTourRecord;
    createdTextNodeId: string | null;
    activeSettings: "image" | "video" | null;
    imageReady: boolean;
    videoReady: boolean;
    exampleImageActive: boolean;
    exampleVideoTarget: string | null;
    onOpenExample: (kind: "image" | "video") => void;
    onEndTour: (record: StarterTourRecord) => void;
    onOpenImage: () => void;
    onOpenVideo: () => void;
    onPlayVideo: () => void;
}

export function CanvasStarterGuide({
    savedTour, createdTextNodeId, activeSettings, imageReady, videoReady, exampleImageActive, exampleVideoTarget, onOpenExample, onEndTour, onOpenImage, onOpenVideo, onPlayVideo,
}: CanvasStarterGuideProps) {
    const translate = useTranslation();
    const theme = useCanvasTheme();
    const [expanded, setExpanded] = useState(true);
    const [tourOpen, setTourOpen] = useState<boolean | null>(null);
    const [current, setCurrent] = useState(0);
    const [creationBaseline, setCreationBaseline] = useState(createdTextNodeId);
    const guideRef = useRef<HTMLElement>(null);
    const previousResults = useRef({ imageReady, videoReady });
    const open = tourOpen ?? (STARTER_TOUR.autoStart && (savedTour?.version ?? 0) < STARTER_TOUR.version);
    const showActions = open || expanded;
    const activeStep = videoReady ? "play" : imageReady ? "video" : "image";
    const currentStep = STARTER_TOUR.steps[current].id;
    const createdDuringTour = createdTextNodeId && createdTextNodeId !== creationBaseline ? createdTextNodeId : null;
    const stepActions = {
        create: { enabled: true, done: Boolean(createdDuringTour), run: restartTour },
        image: { enabled: true, done: imageReady, run: onOpenImage },
        video: { enabled: imageReady, done: videoReady, run: onOpenVideo },
        play: { enabled: videoReady, done: false, run: onPlayVideo },
        exampleImage: { enabled: true, done: false, run: () => onOpenExample("image") },
        exampleVideo: { enabled: true, done: false, run: () => onOpenExample("video") },
    };

    useEffect(() => {
        const previous = previousResults.current;
        previousResults.current = { imageReady, videoReady };
        if (!open) return;
        const arrived = (currentStep === "image" && !previous.imageReady && imageReady)
            || (currentStep === "video" && !previous.videoReady && videoReady);
        if (arrived && current + 1 < STARTER_TOUR.steps.length) setCurrent(current + 1);
    }, [current, currentStep, imageReady, open, videoReady]);

    const endTour = (outcome: StarterTourRecord["outcome"]) => {
        setTourOpen(false);
        if (savedTour?.version === STARTER_TOUR.version && savedTour.outcome === "completed") return;
        onEndTour({ version: STARTER_TOUR.version, outcome });
    };
    function restartTour() {
        setExpanded(true);
        setCurrent(0);
        setCreationBaseline(createdTextNodeId);
        setTourOpen(true);
    }
    const tourSteps: TourProps["steps"] = STARTER_TOUR.steps.map((step) => {
        const toolTarget = step.id === "create" ? '[data-canvas-toolbar-action="text"]'
            : activeSettings === step.id ? STARTER_TOUR.settingsTarget
            : step.id === "exampleImage" && exampleImageActive ? "[data-canvas-node-toolbar]"
            : step.id === "exampleVideo" ? exampleVideoTarget : null;
        return {
            title: translate(step.title),
            description: translate(step.id === "create" && createdDuringTour ? "canvas.starterCreateNodeReady" : toolTarget && step.inSettings ? step.inSettings : step.intro),
            target: () => {
                const createdNode = step.id === "create" && createdDuringTour
                    ? document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(createdDuringTour)}"]`) : null;
                return (createdNode ?? (toolTarget ? document.querySelector<HTMLElement>(toolTarget) : null)
                    ?? guideRef.current?.querySelector<HTMLElement>(step.target))!;
            },
            placement: toolTarget ? STARTER_TOUR.settingsPlacement : STARTER_TOUR.actionPlacement,
            style: { width: "min(350px, calc(100vw - 24px))" },
        };
    });

    return (
        <aside
            data-canvas-starter-guide
            ref={guideRef}
            aria-label={translate("canvas.starterGuideTitle")}
            className="absolute top-16 right-3 z-[125] w-72 max-w-[calc(100%-1.5rem)] rounded-xl border p-3"
            style={{ background: theme.node.panel, borderColor: theme.node.stroke, color: theme.node.text }}
        >
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 py-1 text-left text-sm font-semibold"
                    aria-expanded={showActions}
                    onClick={() => setExpanded(!expanded)}
                >
                    {translate("canvas.starterGuideTitle")}
                    {showActions ? <ChevronUp className="size-4 shrink-0" /> : <ChevronDown className="size-4 shrink-0" />}
                </button>
                <Button
                    type="text"
                    size="small"
                    aria-label={translate("canvas.starterTourReplay")}
                    title={translate("canvas.starterTourReplay")}
                    icon={<CircleHelp className="size-4" />}
                    onClick={restartTour}
                />
            </div>
            {showActions && (
                <ol className="mt-2 grid gap-1.5">
                    {STARTER_TOUR.steps.map(({ id, action, icon: Icon }, index) => {
                        const state = stepActions[id];
                        return (
                            <li key={id} data-canvas-starter-step={id}>
                                <Button
                                    type={id === (open ? currentStep : activeStep) ? "primary" : "text"}
                                    disabled={!state.enabled}
                                    aria-current={id === (open ? currentStep : activeStep) ? "step" : undefined}
                                    className="w-full !justify-start"
                                    icon={state.done ? <Check className="size-4" /> : <Icon className="size-4" />}
                                    onClick={() => {
                                        if (!open && (id === "exampleImage" || id === "exampleVideo")) {
                                            setCurrent(index);
                                            setTourOpen(true);
                                        }
                                        state.run();
                                    }}
                                >
                                    {index + 1}. {translate(action)}
                                    {id === (open ? currentStep : activeStep) && <ArrowRight className="ml-auto size-3.5" />}
                                </Button>
                            </li>
                        );
                    })}
                </ol>
            )}
            <Tour
                open={open}
                current={current}
                steps={tourSteps}
                onChange={setCurrent}
                onClose={() => endTour("dismissed")}
                arrow={{ pointAtCenter: true }}
                mask={{ color: "rgba(0, 0, 0, 0.58)" }}
                gap={{ offset: 4, radius: 8 }}
                zIndex={980}
                scrollIntoViewOptions={SCROLL_TO_TARGET}
                styles={{
                    footer: { flexWrap: "wrap", rowGap: 8 },
                    actions: { flexWrap: "wrap" },
                }}
                indicatorsRender={(index, total) => (
                    <span aria-live="polite">{translate("canvas.starterTourProgress", { value0: index + 1, value1: total })}</span>
                )}
                actionsRender={(_, { current: index, total }) => (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Button size="small" type="text" onClick={() => endTour("skipped")}>{translate("canvas.starterTourSkip")}</Button>
                        {index > 0 && <Button size="small" onClick={() => setCurrent(index - 1)}>{translate("canvas.starterTourPrevious")}</Button>}
                        <Button size="small" type="primary" onClick={() => index + 1 === total ? endTour("completed") : setCurrent(index + 1)}>
                            {translate(index + 1 === total ? "canvas.starterTourFinish" : "canvas.starterTourNext")}
                        </Button>
                    </div>
                )}
            />
        </aside>
    );
}
