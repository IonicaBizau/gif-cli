"use strict";

const assert = require("assert")
    , fs = require("fs")
    , path = require("path")
    , GifCli = require("../lib")
    ;

const gifPath = path.join(__dirname, "../example/nyantocat.gif");

// Decoding: frames are fully composited RGBA images
const gif = GifCli.decode(fs.readFileSync(gifPath));
assert.ok(gif.frames.length > 1, "has multiple frames");
gif.frames.forEach(frame => {
    assert.strictEqual(frame.pixels.length, gif.width * gif.height * 4);
    assert.ok(frame.delay >= 20);
});

// Rendering respects the size limits
const rendered = GifCli.render(fs.readFileSync(gifPath), { width: 40, height: 10 });
assert.strictEqual(rendered.frames.length, gif.frames.length);
assert.strictEqual(rendered.delays.length, gif.frames.length);
const strip = s => s.replace(/\u001b\[[0-9;]*m/g, "");
rendered.frames.forEach(frame => {
    const lines = strip(frame).split("\n");
    assert.ok(lines.length <= 10, "height fits");
    lines.forEach(line => assert.ok(line.length <= 40, "width fits"));
});

// 256 color mode does not emit 24-bit colors
const palette = GifCli.render(fs.readFileSync(gifPath), { width: 20, trueColor: false });
assert.ok(!/38;2;|48;2;/.test(palette.frames.join("")));
assert.ok(/38;5;/.test(palette.frames.join("")));

// Async API with a path, and errors for invalid input
GifCli(gifPath, { width: 30 }, (err, frames, delays) => {
    assert.ifError(err);
    assert.strictEqual(frames.length, gif.frames.length);
    assert.strictEqual(delays.length, gif.frames.length);

    GifCli(Buffer.from("not a gif"), err => {
        assert.ok(err instanceof Error);
        GifCli(path.join(__dirname, "missing.gif"), err => {
            assert.ok(err instanceof Error);
            console.log("All tests passed.");
        });
    });
});
