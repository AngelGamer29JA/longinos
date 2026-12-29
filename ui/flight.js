// The four built-in landscapes share a flock moving through the frame.
function flight(w, h, t, duration, index) {
  const u = Math.min(1, t / duration);
  ctx.save();
  ctx.scale(w / 1280, h / 720);
  ctx.fillStyle = ctx.strokeStyle = "#151628";
  for (let i = 0; i < 13; i++) {
    const offset = i === 0 ? 0 : Math.ceil(i / 2);
    const x =
      180 +
      index * 135 +
      u * 310 -
      offset * 42 +
      18 * Math.sin(i * 17 + 0.45 * t);
    const y =
      142 +
      index * 11 +
      (i % 2 ? 1 : -1) * offset * 12 +
      5 * Math.sin(x / 80) +
      9 * Math.cos(i + t * 0.9);
    const r = 7 + 4 * Math.cos(i * 7) + index * 1.4;
    const wing = Math.sin(t * 5.2 + i * 2.75);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(i * 8 + t) * 0.15 - 0.03);
    ctx.scale(r, r);
    ctx.globalAlpha = 0.74;
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(-0.04, 0);
      ctx.quadraticCurveTo(0.47, -0.4 - wing * 0.29, 1, -0.18 - wing * 0.62);
      ctx.quadraticCurveTo(0.46, -0.22 - wing * 0.27, 0, 0.15);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const shade = ctx.createLinearGradient(0, 235, 0, 680);
  shade.addColorStop(0, "#16132600");
  shade.addColorStop(0.75, "#10101c6e");
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
}
function filmTitle(c, w, h, t) {
  const pos = t / c.Seconds;
  ctx.save();
  ctx.fillStyle = "#fff9ec";
  ctx.textAlign = "center";
  ctx.shadowColor = "#13101b88";
  ctx.shadowBlur = w * 0.009;
  ctx.globalAlpha = Math.min(
    1,
    0.25 + t * 2,
    Math.max(0, (c.Seconds - t) * 2.5),
  );
  ctx.font = "italic " + Math.round(w * 0.077) + "px Georgia,serif";
  const y = h * (0.652 - 0.025 * pos);
  ctx.fillText(c.Title, w / 2, y, w * 0.86);
  ctx.fillStyle = "#fff1d7";
  ctx.fillRect(w * 0.472, y + h * 0.054, w * 0.056, Math.max(1, h * 0.002));
  ctx.restore();
}
