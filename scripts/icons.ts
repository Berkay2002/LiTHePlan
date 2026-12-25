import { writeFileSync } from "node:fs";
// Comes with Next.js, which uses it for pictures.
import sharp from "sharp";

/** Draws every icon file from app/icon.svg. */
const draw = (size: number) =>
  sharp("app/icon.svg", { density: 1200 })
    .resize(size, size)
    .ensureAlpha()
    .png()
    .toBuffer();

const files = {
  "app/apple-icon.png": 180,
  "public/icons/192.png": 192,
  "public/icons/512.png": 512,
};
for (const [file, size] of Object.entries(files)) {
  writeFileSync(file, await draw(size));
}

// Phones cut this one to a circle, so the mark is smaller and the ground goes on around it.
writeFileSync(
  "public/icons/maskable-512.png",
  await sharp(await draw(384))
    .extend({ background: "#e4e4e2", bottom: 64, left: 64, right: 64, top: 64 })
    .png()
    .toBuffer()
);

/** An .ico is a list of PNG pictures: 6 bytes of heading, 16 bytes about each, then the pictures. */
const SIZES = [16, 32, 48];
const pictures = await Promise.all(SIZES.map(draw));
const heading = Buffer.alloc(6 + 16 * SIZES.length);
heading.writeUInt16LE(1, 2);
heading.writeUInt16LE(SIZES.length, 4);
let start = heading.length;
for (const [index, size] of SIZES.entries()) {
  const at = 6 + 16 * index;
  heading.writeUInt8(size, at);
  heading.writeUInt8(size, at + 1);
  heading.writeUInt16LE(1, at + 4);
  heading.writeUInt16LE(32, at + 6);
  heading.writeUInt32LE(pictures[index].length, at + 8);
  heading.writeUInt32LE(start, at + 12);
  start += pictures[index].length;
}
writeFileSync("app/favicon.ico", Buffer.concat([heading, ...pictures]));
