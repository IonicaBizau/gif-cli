## Documentation

You can see below the API reference of this module.

### `decode(buffer)` <sup><small><kbd>function</kbd></small></sup>

Decodes a GIF buffer into fully composited RGBA frames (handling transparency and the GIF disposal methods).

#### Params
- **Buffer** `buffer`: The GIF file contents.

#### Return
- **Object** An object containing `width`, `height` and `frames` (an array of `{ pixels: Uint8Array, delay: Number }`).

### `fitSize(width, height, options)` <sup><small><kbd>function</kbd></small></sup>

Computes the output size in pixels. Every terminal cell holds two vertically stacked pixels, so the result keeps the aspect ratio.

#### Params
- **Number** `width`: The image width.
- **Number** `height`: The image height.
- **Object** `options`: The `width` and `height` limits (in terminal cells).

#### Return
- **Object** The output `width` and `height` in pixels.

### `ranges(src, dst)` <sup><small><kbd>function</kbd></small></sup>

Maps each output coordinate to the source interval it covers.

#### Params
- **Number** `src`: The source size.
- **Number** `dst`: The destination size.

#### Return
- **Int32Array** Pairs of `[start, end)` source coordinates.

### `resize(pixels, width, xs, ys)` <sup><small><kbd>function</kbd></small></sup>

Resizes an RGBA image using area averaging (alpha weighted) when shrinking and nearest neighbour when enlarging.

#### Params
- **Uint8Array** `pixels`: The source pixels.
- **Number** `width`: The source width.
- **Object** `xs`: The column ranges (see `ranges`).
- **Object** `ys`: The row ranges (see `ranges`).

#### Return
- **Uint8Array** The resized pixels.

### `colorCode(px, i, bg, trueColor)` <sup><small><kbd>function</kbd></small></sup>

Creates the SGR parameter for a foreground/background color.

#### Params
- **Uint8Array** `px`: The pixel array.
- **Number** `i`: The pixel offset.
- **Boolean** `bg`: Whether this is a background color.
- **Boolean** `trueColor`: Use 24-bit colors (otherwise the 256 color palette).

#### Return
- **String** The SGR parameter.

### `toText(px, width, height, trueColor)` <sup><small><kbd>function</kbd></small></sup>

Renders RGBA pixels as colored half-block characters. Each character represents two pixels: the upper one is the foreground of `▀` and the lower one is the background. Escape codes are only emitted when the colors change.

#### Params
- **Uint8Array** `px`: The pixels.
- **Number** `width`: The image width.
- **Number** `height`: The image height.
- **Boolean** `trueColor`: Use 24-bit colors.

#### Return
- **String** The rendered frame.

### `render(buffer, options)` <sup><small><kbd>function</kbd></small></sup>

Synchronously converts GIF data into terminal frames.

#### Params
- **Buffer** `buffer`: The GIF file contents.
- **Object** `options`: An optional object containing:

 - `width` (Number): The maximum width in terminal columns (default: the image width).
 - `height` (Number): The maximum height in terminal rows (default: unlimited).
 - `trueColor` (Boolean): Use 24-bit colors (default: `true`). When `false`, the 256 color palette is used.

#### Return
- **Object** An object containing `frames` (an array of strings) and `delays` (the frame delays in milliseconds).

### `GifCli(input, options, callback)` <sup><small><kbd>function</kbd></small></sup>

Converts the gif file into terminal frames.

#### Params
- **String|Buffer** `input`: The input gif file path or its contents.
- **Object** `options`: Optional rendering options (see `render`).
- **Function** `callback`: The callback function, called with an error, the frames (an array of strings) and their delays (in milliseconds).

