import assert from "node:assert/strict";
import test from "node:test";

import { createImageNode, createVideoNode } from "../constants";
import { listCanvasCoverCandidates } from "./canvas-project-cover";

const position = { x: 0, y: 0 };

test("cover candidates try newer images first, including saved images without a current URL", () => {
    const older = createImageNode({ id: "older", position });
    older.content.source = "/older.png";
    const newest = createImageNode({ id: "newest", position });
    newest.content.storageKey = "image:newest";
    const empty = createImageNode({ id: "empty", position });
    const video = createVideoNode({ id: "video", position });
    video.content.source = "/clip.mp4";

    assert.deepEqual(listCanvasCoverCandidates([older, video, newest, empty]).map(({ id }) => id), ["newest", "older"]);
});

test("completion time orders generated images that have recorded timestamps", () => {
    const generatedFirst = createImageNode({ id: "first", position });
    generatedFirst.content.source = "/first.png";
    generatedFirst.execution.completedAt = "2026-12-01T10:00:00Z";
    const generatedLast = createImageNode({ id: "last", position });
    generatedLast.content.source = "/last.png";
    generatedLast.execution.completedAt = "2026-12-01T11:00:00Z";

    assert.deepEqual(listCanvasCoverCandidates([generatedLast, generatedFirst]).map(({ id }) => id), ["last", "first"]);
});
