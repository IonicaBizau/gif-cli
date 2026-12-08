## Documentation

You can see below the API reference of this module.

### `GifCli(input, options, callback)`
Converts the gif file into terminal frames.

#### Params

- **String|Buffer** `input`: The input gif file path or its contents.
- **Object** `options`: Optional rendering options (see `render`).
- **Function** `callback`: The callback function, called with an error, the frames (an array of strings) and their delays (in milliseconds).

### `GifCli.render(buffer, options)`
Synchronously converts GIF data into terminal frames.

#### Params

- **Buffer** `buffer`: The GIF file contents.
- **Object** `options`: An optional object containing:
 - `width` (Number): The maximum width in terminal columns (default: the image width).
 - `height` (Number): The maximum height in terminal rows (default: unlimited).
 - `trueColor` (Boolean): Use 24-bit colors (default: `true`). When `false`, the 256 color palette is used.

#### Return
- **Object** An object containing `frames` (an array of strings) and `delays` (the frame delays in milliseconds).

### `GifCli.decode(buffer)`
Decodes a GIF buffer into fully composited RGBA frames (handling transparency and the GIF disposal methods).

#### Params

- **Buffer** `buffer`: The GIF file contents.

#### Return
- **Object** An object containing `width`, `height` and `frames` (an array of `{ pixels: Uint8Array, delay: Number }`).

