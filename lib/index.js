"use strict";

const fs = require("fs")
    , GifReader = require("omggif").GifReader
    ;

// Browsers treat very small delays as 100ms; do the same.
const DEFAULT_DELAY = 100
    , MIN_DELAY = 20
    , ALPHA_THRESHOLD = 128
    , RESET = "\u001b[0m"
    ;

/**
 * decode
 * Decodes a GIF buffer into fully composited RGBA frames (handling
 * transparency and the GIF disposal methods).
 *
 * @name decode
 * @function
 * @param {Buffer} buffer The GIF file contents.
 * @return {Object} An object containing `width`, `height` and `frames`
 * (an array of `{ pixels: Uint8Array, delay: Number }`).
 */
function decode(buffer) {
    const reader = new GifReader(buffer)
        , width = reader.width
        , height = reader.height
        , canvas = new Uint8Array(width * height * 4)
        , frames = []
        ;

    for (let i = 0; i < reader.numFrames(); ++i) {
        const info = reader.frameInfo(i)
            , backup = info.disposal === 3 ? canvas.slice() : null
            ;

        // Only draws the non-transparent pixels of the frame over the canvas
        reader.decodeAndBlitFrameRGBA(i, canvas);

        const delay = info.delay * 10;
        frames.push({
            pixels: canvas.slice()
          , delay: delay < MIN_DELAY ? DEFAULT_DELAY : delay
        });

        if (info.disposal === 2) {
            // Restore to background (transparent) in the frame rectangle
            const x1 = Math.min(info.x + info.width, width)
                , y1 = Math.min(info.y + info.height, height)
                ;
            for (let y = info.y; y < y1; ++y) {
                canvas.fill(0, (y * width + info.x) * 4, (y * width + x1) * 4);
            }
        } else if (backup) {
            canvas.set(backup);
        }
    }

    return { width, height, frames };
}

/**
 * fitSize
 * Computes the output size in pixels. Every terminal cell holds two
 * vertically stacked pixels, so the result keeps the aspect ratio.
 *
 * @name fitSize
 * @function
 * @param {Number} width The image width.
 * @param {Number} height The image height.
 * @param {Object} options The `width` and `height` limits (in terminal cells).
 * @return {Object} The output `width` and `height` in pixels.
 */
function fitSize(width, height, options) {
    const maxWidth = options.width || width
        , maxHeight = (options.height || Infinity) * 2
        , scale = Math.min(maxWidth / width, maxHeight / height)
        ;

    return {
        width: Math.max(1, Math.round(width * scale))
      , height: Math.max(1, Math.round(height * scale))
    };
}

/**
 * ranges
 * Maps each output coordinate to the source interval it covers.
 *
 * @name ranges
 * @function
 * @param {Number} src The source size.
 * @param {Number} dst The destination size.
 * @return {Int32Array} Pairs of `[start, end)` source coordinates.
 */
function ranges(src, dst) {
    const result = new Int32Array(dst * 2);
    for (let i = 0; i < dst; ++i) {
        const start = Math.floor(i * src / dst);
        result[i * 2] = start;
        result[i * 2 + 1] = Math.max(start + 1, Math.floor((i + 1) * src / dst));
    }
    return result;
}

/**
 * resize
 * Resizes an RGBA image using area averaging (alpha weighted) when
 * shrinking and nearest neighbour when enlarging.
 *
 * @name resize
 * @function
 * @param {Uint8Array} pixels The source pixels.
 * @param {Number} width The source width.
 * @param {Object} xs The column ranges (see `ranges`).
 * @param {Object} ys The row ranges (see `ranges`).
 * @return {Uint8Array} The resized pixels.
 */
function resize(pixels, width, xs, ys) {
    const outWidth = xs.length / 2
        , outHeight = ys.length / 2
        , out = new Uint8Array(outWidth * outHeight * 4)
        ;

    let o = 0;
    for (let oy = 0; oy < outHeight; ++oy) {
        const y0 = ys[oy * 2], y1 = ys[oy * 2 + 1];
        for (let ox = 0; ox < outWidth; ++ox, o += 4) {
            const x0 = xs[ox * 2], x1 = xs[ox * 2 + 1];
            let r = 0, g = 0, b = 0, a = 0;
            for (let y = y0; y < y1; ++y) {
                for (let x = x0, p = (y * width + x0) * 4; x < x1; ++x, p += 4) {
                    const alpha = pixels[p + 3];
                    r += pixels[p] * alpha;
                    g += pixels[p + 1] * alpha;
                    b += pixels[p + 2] * alpha;
                    a += alpha;
                }
            }
            if (a) {
                out[o] = Math.round(r / a);
                out[o + 1] = Math.round(g / a);
                out[o + 2] = Math.round(b / a);
                out[o + 3] = Math.round(a / ((y1 - y0) * (x1 - x0)));
            }
        }
    }

    return out;
}

/**
 * colorCode
 * Creates the SGR parameter for a foreground/background color.
 *
 * @name colorCode
 * @function
 * @param {Uint8Array} px The pixel array.
 * @param {Number} i The pixel offset.
 * @param {Boolean} bg Whether this is a background color.
 * @param {Boolean} trueColor Use 24-bit colors (otherwise the 256 color palette).
 * @return {String} The SGR parameter.
 */
function colorCode(px, i, bg, trueColor) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    if (trueColor) {
        return (bg ? "48;2;" : "38;2;") + r + ";" + g + ";" + b;
    }
    const level = v => v < 48 ? 0 : v < 115 ? 1 : Math.floor((v - 35) / 40);
    return (bg ? "48;5;" : "38;5;") + (16 + 36 * level(r) + 6 * level(g) + level(b));
}

/**
 * toText
 * Renders RGBA pixels as colored half-block characters. Each character
 * represents two pixels: the upper one is the foreground of `▀` and the
 * lower one is the background. Escape codes are only emitted when the
 * colors change.
 *
 * @name toText
 * @function
 * @param {Uint8Array} px The pixels.
 * @param {Number} width The image width.
 * @param {Number} height The image height.
 * @param {Boolean} trueColor Use 24-bit colors.
 * @return {String} The rendered frame.
 */
function toText(px, width, height, trueColor) {
    const lines = [];

    for (let y = 0; y < height; y += 2) {
        let line = ""
          , fg = null
          , bg = null
          ;

        for (let x = 0; x < width; ++x) {
            const top = (y * width + x) * 4
                , bottom = top + width * 4
                , hasTop = px[top + 3] >= ALPHA_THRESHOLD
                , hasBottom = y + 1 < height && px[bottom + 3] >= ALPHA_THRESHOLD
                ;

            // `undefined` foreground means "any" (a plain space)
            let char = " "
              , nextFg
              , nextBg = null
              ;

            if (hasTop) {
                char = "▀";
                nextFg = colorCode(px, top, false, trueColor);
                if (hasBottom) { nextBg = colorCode(px, bottom, true, trueColor); }
            } else if (hasBottom) {
                char = "▄";
                nextFg = colorCode(px, bottom, false, trueColor);
            }

            if (bg !== null && nextBg === null) {
                line += RESET;
                fg = bg = null;
            }
            if (nextFg === undefined) { nextFg = fg; }
            const codes = [];
            if (nextFg !== fg) { codes.push(nextFg); }
            if (nextBg !== bg) { codes.push(nextBg); }
            if (codes.length) { line += "\u001b[" + codes.join(";") + "m"; }
            fg = nextFg;
            bg = nextBg;
            line += char;
        }

        lines.push(fg || bg ? line + RESET : line);
    }

    return lines.join("\n");
}

/**
 * render
 * Synchronously converts GIF data into terminal frames.
 *
 * @name render
 * @function
 * @param {Buffer} buffer The GIF file contents.
 * @param {Object} options An optional object containing:
 *
 *  - `width` (Number): The maximum width in terminal columns (default: the image width).
 *  - `height` (Number): The maximum height in terminal rows (default: unlimited).
 *  - `trueColor` (Boolean): Use 24-bit colors (default: `true`). When `false`, the 256 color palette is used.
 *
 * @return {Object} An object containing `frames` (an array of strings) and
 * `delays` (the frame delays in milliseconds).
 */
function render(buffer, options) {
    options = Object(options);
    const gif = decode(buffer)
        , size = fitSize(gif.width, gif.height, options)
        , xs = ranges(gif.width, size.width)
        , ys = ranges(gif.height, size.height)
        , trueColor = options.trueColor !== false
        ;

    return {
        frames: gif.frames.map(frame => toText(
            resize(frame.pixels, gif.width, xs, ys)
          , size.width
          , size.height
          , trueColor
        ))
      , delays: gif.frames.map(frame => frame.delay)
    };
}

/**
 * GifCli
 * Converts the gif file into terminal frames.
 *
 * @name GifCli
 * @function
 * @param {String|Buffer} input The input gif file path or its contents.
 * @param {Object} options Optional rendering options (see `render`).
 * @param {Function} callback The callback function, called with an error,
 * the frames (an array of strings) and their delays (in milliseconds).
 */
function GifCli(input, options, callback) {
    if (typeof options === "function") {
        callback = options;
        options = {};
    }

    const done = (err, buffer) => {
        if (err) { return callback(err); }
        let result;
        try {
            result = render(buffer, options);
        } catch (e) {
            return callback(e);
        }
        callback(null, result.frames, result.delays);
    };

    if (Buffer.isBuffer(input)) {
        return process.nextTick(done, null, input);
    }

    fs.readFile(input, done);
}

GifCli.render = render;
GifCli.decode = decode;

module.exports = GifCli;
