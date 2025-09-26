class Stitch {
  constructor(x, y, flags, color) {
    this.x = x;
    this.y = y;
    this.flags = flags;
    this.color = color;
  }
}

export class Color {
  constructor(id, r, g, b, description) {
    this.id = id;
    this.r = r;
    this.g = g;
    this.b = b;
    this.description = description;
  }

  rgbString() {
    return `rgb(${this.r},${this.g},${this.b})`;
  }

  hexString() {
    return `#${((1 << 24) + (this.r << 16) + (this.g << 8) + this.b)
      .toString(16)
      .slice(1)
      .toUpperCase()}`;
  }
}

export const stitchTypes = {
  normal: 0,
  jump: 1,
  trim: 2,
  stop: 4,
  end: 8,
};

export class Pattern {
  colors = [];
  stitches = [];
  hoop = {};
  lastX = 0;
  lastY = 0;
  top = 0;
  bottom = 0;
  left = 0;
  right = 0;
  currentColorIndex = 0;

  constructor() {
    this.restore();
  }

  addColorRgb(r, g, b, description) {
    this.colors.push(new Color(null, r, g, b, description));
  }

  addColor(color) {
    this.colors.push(color);
  }

  updateColor(index, color) {
    this.colors[index] = color;
  }

  addStitchAbs(x, y, flags, isAutoColorIndex) {
    if ((flags & stitchTypes.end) === stitchTypes.end) {
      this.calculateBoundingBox();
      this.fixColorCount();
    }
    if (
      (flags & stitchTypes.stop) === stitchTypes.stop &&
      this.stitches.length === 0
    ) {
      return;
    }
    if ((flags & stitchTypes.stop) === stitchTypes.stop && isAutoColorIndex) {
      this.currentColorIndex += 1;
    }
    this.stitches.push(new Stitch(x, y, flags, this.currentColorIndex));
  }

  addStitchRel(dx, dy, flags, isAutoColorIndex) {
    if (this.stitches.length !== 0) {
      const nx = this.lastX + dx;
      const ny = this.lastY + dy;
      this.lastX = nx;
      this.lastY = ny;
      this.addStitchAbs(nx, ny, flags, isAutoColorIndex);
    } else {
      this.addStitchAbs(dx, dy, flags, isAutoColorIndex);
    }
  }

  calculateBoundingBox() {
    const stitchCount = this.stitches.length;
    if (stitchCount === 0) {
      this.bottom = 1;
      this.right = 1;
      return;
    }

    this.left = 99999;
    this.top = 99999;
    this.right = -99999;
    this.bottom = -99999;

    for (const pt of this.stitches) {
      if (!(pt.flags & stitchTypes.trim)) {
        this.left = Math.min(this.left, pt.x);
        this.top = Math.min(this.top, pt.y);
        this.right = Math.max(this.right, pt.x);
        this.bottom = Math.max(this.bottom, pt.y);
      }
    }
  }

  moveToPositive() {
    for (const stitch of this.stitches) {
      stitch.x -= this.left;
      stitch.y -= this.top;
    }
    this.right -= this.left;
    this.left = 0;
    this.bottom -= this.top;
    this.top = 0;
  }

  invertPatternVertical() {
    const temp = -this.top;
    for (const stitch of this.stitches) {
      stitch.y = -stitch.y;
    }
    this.top = -this.bottom;
    this.bottom = temp;
  }

  addColorRandom() {
    this.colors.push(
      new Color(
        null,
        Math.round(Math.random() * 256),
        Math.round(Math.random() * 256),
        Math.round(Math.random() * 256),
        "random"
      )
    );
  }

  fixColorCount() {
    let maxColorIndex = 0;
    for (const stitch of this.stitches) {
      maxColorIndex = Math.max(maxColorIndex, stitch.color);
    }

    while (this.colors.length <= maxColorIndex) {
      this.addColorRandom();
    }

    this.colors.splice(
      maxColorIndex + 1,
      this.colors.length - maxColorIndex - 1
    );
  }

  getColorsWithStitchCount() {
    return this.colors.map((color, colorIndex) => ({
      color: color,
      colorIndex: colorIndex,
      stitches: this.stitches.filter((stitch) => stitch.color === colorIndex)
        .length,
    }));
  }

  getColorIndexStitches() {
    return this.colors.map((color, colorIndex) => ({
      colorIndex: colorIndex,
      stitches: this.stitches.filter((stitch) => stitch.color === colorIndex)
        .length,
    }));
  }

  restore() {
    // this.colors = []
    this.stitches = [];
    this.hoop = {};
    this.lastX = 0;
    this.lastY = 0;
    this.top = 0;
    this.bottom = 0;
    this.left = 0;
    this.right = 0;
    this.currentColorIndex = 0;
  }

  drawShape(canvas) {
    canvas.width = this.right;
    canvas.height = this.bottom;

    const ctx = canvas.getContext("2d");

    if (ctx) {
      ctx.beginPath();
      let color = this.colors[this.stitches[0].color];
      ctx.strokeStyle = `rgb(${color.r},${color.g},${color.b})`;
      for (const currentStitch of this.stitches) {
        if (
          [stitchTypes.jump, stitchTypes.trim, stitchTypes.stop].includes(
            currentStitch.flags
          )
        ) {
          ctx.stroke();
          color = this.colors[currentStitch.color];

          ctx.beginPath();
          ctx.strokeStyle = `rgb(${color.r},${color.g},${color.b})`;
          ctx.moveTo(currentStitch.x, currentStitch.y);
        }
        ctx.lineTo(currentStitch.x, currentStitch.y);
      }
      ctx.stroke();
    }
  }

  drawSVG(container) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");

    svg.setAttribute("width", this.right.toString());
    svg.setAttribute("height", this.bottom.toString());
    svg.setAttribute("viewBox", `0 0 ${this.right} ${this.bottom}`);

    let points = [];
    let color = this.colors[this.stitches[0].color];

    for (const currentStitch of this.stitches) {
      if (
        [stitchTypes.jump, stitchTypes.trim, stitchTypes.stop].includes(
          currentStitch.flags
        )
      ) {
        // Create previous polyline and reset
        if (points.length > 0) {
          const polyline = document.createElementNS(svgNS, "polyline");
          polyline.setAttribute("points", points.join(" "));
          polyline.setAttribute(
            "stroke",
            `rgb(${color.r},${color.g},${color.b})`
          );
          polyline.setAttribute("fill", "none");
          polyline.setAttribute("stroke-width", "1");

          svg.appendChild(polyline);
          points = [];
        }
        // Change color
        color = this.colors[currentStitch.color];
      }
      points.push(`${currentStitch.x},${currentStitch.y}`);
    }

    // Add last segment
    if (points.length > 0) {
      const polyline = document.createElementNS(svgNS, "polyline");
      polyline.setAttribute("points", points.join(" "));
      polyline.setAttribute("stroke", `rgb(${color.r},${color.g},${color.b})`);
      polyline.setAttribute("fill", "none");
      polyline.setAttribute("stroke-width", "1");

      svg.appendChild(polyline);
    }

    // Append SVG to the container in the browser
    container.innerHTML = "";
    container.appendChild(svg);
  }
}
