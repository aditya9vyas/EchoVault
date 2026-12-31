const canvas = document.querySelector("canvas");
new ResizeObserver(() => {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  for (let j = 0; j < 54; j++) {
    const t = j / 53;
    ctx.beginPath();
    ctx.moveTo(-10, 111 + 60 * t);
    ctx.bezierCurveTo(
      w * 0.23,
      240 - t * 180,
      w * 0.43,
      60 + t * 200,
      w * 0.65,
      138 - t * 35,
    );
    ctx.bezierCurveTo(
      w * 0.82,
      110 - t * 176,
      w * 0.86,
      -45 + t * 235,
      w + 10,
      56 + t * 47,
    );
    ctx.strokeStyle =
      "rgba(" + Math.round(48 + 74 * t) + ",80,251," + (0.36 - t * 0.14) + ")";
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }
}).observe(canvas);
