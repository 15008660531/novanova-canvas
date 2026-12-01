import assert from "node:assert/strict";
import test from "node:test";

import { createTextNode } from "../constants";
import { applyCanvasNodeAttributes } from "./canvas-node";
import { createCanvasConnection } from "./canvas-page-node";
import { createCanvasStarterExamples, createCanvasStarterProject, initializeCanvasStarterExamples, readCanvasStarterNodes } from "./canvas-starter-project";

test("starter example links the original bundled files without replacing generation nodes", () => {
    const example = createCanvasStarterExamples("starter-canvas-1", 700);
    const [image, video] = example.nodes;
    assert.equal(image.kind === "image" && image.content.source, "/examples/lighthouse/lighthouse.png");
    assert.equal(video.kind === "video" && video.content.source, "/examples/lighthouse/lighthouse.mp4");
    assert.equal(image.frame.position.y, 700);
    assert.equal(example.connection.source.nodeId, image.id);
    assert.equal(example.connection.target.nodeId, video.id);
    assert.equal(readCanvasStarterNodes("starter-canvas-1", example.nodes, [example.connection]), null);
});

test("starter guide finds its working nodes after they are reordered or renamed", () => {
    const { scene } = createCanvasStarterProject();
    const [image, video] = scene.nodes;
    const nodes = [video, { ...image, title: "My lighthouse" }];

    assert.equal(scene.nodes.length, 2);
    assert.equal(readCanvasStarterNodes("normal-canvas", nodes, scene.connections), null);

    const starter = readCanvasStarterNodes("starter-canvas-1", nodes, scene.connections);
    assert.equal(starter?.image.title, "My lighthouse");
    assert.equal(starter?.video.generation.videoGenerationMode, "image-to-video");
    assert.equal(starter?.imageResult, undefined);
    assert.equal(starter?.videoResult, undefined);
    assert.equal(scene.connections[0].source.nodeId, image.id);
    assert.equal(scene.connections[0].target.nodeId, video.id);
});

test("starter opens with both samples in the viewport before an action is clicked", () => {
    const document = createCanvasStarterProject();
    const size = { width: 390, height: 740 };
    assert.equal(initializeCanvasStarterExamples(document, size), document);
    document.identity.id = "starter-canvas-1";

    const opened = initializeCanvasStarterExamples(document, size);
    assert.equal(opened.scene.nodes.length, 4);
    assert.deepEqual(opened.scene.nodes.slice(0, 2), document.scene.nodes);
    for (const node of opened.scene.nodes.slice(2)) {
        const { x, y } = node.frame.position;
        const { zoom, offsetX, offsetY } = opened.scene.viewport;
        assert.ok(x * zoom + offsetX >= 0 && (x + node.frame.width) * zoom + offsetX <= size.width);
        assert.ok(y * zoom + offsetY >= 0 && (y + node.frame.height) * zoom + offsetY <= size.height);
    }
    assert.equal(initializeCanvasStarterExamples(opened, size), opened);
});

test("older starter projects keep samples already added through the guide", () => {
    const document = createCanvasStarterProject();
    const id = "starter-canvas-1";
    document.identity.id = id;
    const example = createCanvasStarterExamples(id, 700);
    document.scene.nodes.push(...example.nodes);
    document.scene.connections.push(example.connection);

    const opened = initializeCanvasStarterExamples(document, { width: 1200, height: 800 });
    assert.equal(opened.scene.nodes, document.scene.nodes);
    assert.equal(opened.scene.connections, document.scene.connections);
});

test("starter guide advances when a second batch item succeeds", () => {
    const { scene } = createCanvasStarterProject();
    const [image, video] = scene.nodes;
    const imageBatch = applyCanvasNodeAttributes(image, { isBatchRoot: true, batchChildIds: ["failed-image", "ready-image"] });
    const imageResult = applyCanvasNodeAttributes({ ...image, id: "ready-image" }, { content: "https://example.com/image.png" });
    const videoResult = applyCanvasNodeAttributes({ ...video, id: "ready-video" }, { content: "https://example.com/video.mp4" });
    const connections = [...scene.connections, createCanvasConnection("extra", video.id, videoResult.id, "right", "left")];

    const starter = readCanvasStarterNodes("starter-canvas-1", [imageBatch, video, imageResult, videoResult], connections);
    assert.equal(starter?.imageResult?.id, imageResult.id);
    assert.equal(starter?.videoResult?.id, videoResult.id);
});

test("starter guide recognizes the original text, image and video template", () => {
    const [image, video] = createCanvasStarterProject().scene.nodes;
    const note = createTextNode({ id: "guide", position: { x: 0, y: 0 }, title: "Guide", text: "Instructions" });
    const nodes = [note, { ...image, id: "legacy-image" }, { ...video, id: "legacy-video" }];
    const connections = [createCanvasConnection("link", "legacy-image", "legacy-video", "right", "left")];

    assert.equal(readCanvasStarterNodes("starter-canvas-1", nodes, connections)?.image.id, "legacy-image");
    assert.equal(readCanvasStarterNodes("starter-canvas-1", nodes.slice(0, 2), []), null);
});
