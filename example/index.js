"use strict";

const GifCli = require("../lib");

// Convert the gif file into text frames
GifCli(__dirname + "/nyantocat.gif", { width: 60 }, (err, frames, delays) => {
    if (err) { return console.error(err); }

    // Show the animation
    process.stdout.write("\u001b[2J");
    let current = 0;
    const tick = () => {
        process.stdout.write("\u001b[H" + frames[current]);
        setTimeout(tick, delays[current]);
        current = (current + 1) % frames.length;
    };
    tick();
});
