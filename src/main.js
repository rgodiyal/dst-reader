'use strict';

import jDataView from "./jdataview";
import { Color, Pattern } from "./pattern";

export const stitchTypes = {
  normal: 0,
  jump: 1,
  trim: 2,
  stop: 4,
  end: 8
};

export function decodeExp(b2) {
  let returnCode = 0;
  if (b2 === 0xF3) {
    return stitchTypes.end;
  }
  if ((b2 & 0xC3) === 0xC3) {
    return stitchTypes.trim | stitchTypes.stop;
  }
  if (b2 & 0x80) {
    returnCode |= stitchTypes.trim;
  }
  if (b2 & 0x40) {
    returnCode |= stitchTypes.stop;
  }
  return returnCode;
}

export function dstRead(file, pattern) {
  let flags,
    x,
    y,
    prevJump = false,
    thisJump = false,
    b = [],
    byteCount = file.byteLength

  file.seek(512)
  while (file.tell() < byteCount - 3) {
    b[0] = file.getUint8()
    b[1] = file.getUint8()
    b[2] = file.getUint8()

    x = 0
    y = 0

    // Decoding x and y coordinates
    if (b[0] & 0x01) x += 1
    if (b[0] & 0x02) x -= 1
    if (b[0] & 0x04) x += 9
    if (b[0] & 0x08) x -= 9
    if (b[0] & 0x80) y += 1
    if (b[0] & 0x40) y -= 1
    if (b[0] & 0x20) y += 9
    if (b[0] & 0x10) y -= 9

    if (b[1] & 0x01) x += 3
    if (b[1] & 0x02) x -= 3
    if (b[1] & 0x04) x += 27
    if (b[1] & 0x08) x -= 27
    if (b[1] & 0x80) y += 3
    if (b[1] & 0x40) y -= 3
    if (b[1] & 0x20) y += 27
    if (b[1] & 0x10) y -= 27

    if (b[2] & 0x04) x += 81
    if (b[2] & 0x08) x -= 81
    if (b[2] & 0x20) y += 81
    if (b[2] & 0x10) y -= 81

    // Decoding flags
    flags = decodeExp(b[2])
    thisJump = !!(flags & stitchTypes.jump)

    if (prevJump) {
      flags |= stitchTypes.jump
    }

    pattern.addStitchRel(x, y, flags, true)
    prevJump = thisJump
  }

  pattern.addStitchRel(0, 0, stitchTypes.end, true)
  pattern.invertPatternVertical()
}

async function getFileAsBlob(url) {
  const result = await fetch(url);
  return await result.blob();
}

(function () {
  const pattern = new Pattern();
  const preview = document.querySelector('#dst-preview');

  async function loadDst(blob) {
    pattern.restore();
    dstRead(new jDataView(await blob.arrayBuffer(), 0), pattern);
    pattern.moveToPositive();
    pattern.drawSVG(preview);

    preview.dispatchEvent(
      new CustomEvent('dst-loaded', {
        detail: pattern.getColorsWithStitchCount()
      })
    );
  }

  preview.addEventListener('dst-added', async function (e) {
    loadDst(await getFileAsBlob(e.detail));
  });

  preview.addEventListener('dst-uploaded', async function (e) {
    await loadDst(new Blob([e.detail]));
  });

  preview.addEventListener('color-loaded', function (e) {
    (e.detail ?? []).forEach(({ id, r, g, b, description }) => {
      pattern.addColor(new Color(id, r, g, b, description))
    });
  });

  preview.addEventListener('color-changed', function (e) {
    const { colorIndex, id, r, g, b, description } = e.detail;
    pattern.updateColor(colorIndex, new Color(id, r, g, b, description));
  });

  preview.addEventListener('draw-pattern', function (e) {
    pattern.drawSVG(preview);
  });
})();