(function () {
  var IMAGE_W = 3828, IMAGE_H = 5373;
  var image = document.querySelector(".artwork img");
  var canvas = document.querySelector("canvas");
  var ctx = canvas.getContext("2d");
  var status = document.getElementById("status");
  var cfg = { x: .373, y: .098, w: .373, h: .132, interval: 2200, fontSize: 22, swirl: .7, color: "#18343b" };
  var entries = [], running = false, startedAt = 0, lastFrame = 0, raf = 0;
  // Give each sentence a slower journey into the dome, then let it sit long
  // enough to read before the group begins moving together.
  var entrySpan = 2800, holdDuration = 2200, collectiveDuration = 20000, positions = [];

  function resize() {
    var rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr * rect.width / IMAGE_W, 0, 0, dpr * rect.height / IMAGE_H, 0, 0);
    makePositions();
    draw(performance.now());
  }
  function makePositions() {
    var i, t, angle;
    positions.length = 0;
    for (i = 0; i < 6; i++) {
      t = i / 5;
      angle = Math.PI + t * Math.PI;
      positions.push({
        x: (cfg.x + cfg.w / 2 + Math.cos(angle) * cfg.w * .49) * IMAGE_W,
        y: (cfg.y + cfg.h * .87 + Math.sin(angle) * cfg.h * .82) * IMAGE_H
      });
    }
  }
  function domePath() {
    var x = cfg.x * IMAGE_W, y = cfg.y * IMAGE_H, w = cfg.w * IMAGE_W, h = cfg.h * IMAGE_H;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.bezierCurveTo(x + w * .015, y + h * .40, x + w * .22, y, x + w * .50, y);
    ctx.bezierCurveTo(x + w * .78, y, x + w * .985, y + h * .40, x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  }
  function wrap(text, maxWidth) {
    var words = text.split(/\s+/), lines = [], line = "", i, next;
    for (i = 0; i < words.length; i++) {
      next = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  function getPoint(i, time, collectiveProgress) {
    var entry = entries[i], col = i % 3, row = Math.floor(i / 3);
    var innerW = cfg.w * IMAGE_W * .78, innerH = cfg.h * IMAGE_H * .55;
    var baseX = cfg.x * IMAGE_W + cfg.w * IMAGE_W * .11 + (col + .5) * innerW / 3;
    var baseY = cfg.y * IMAGE_H + cfg.h * IMAGE_H * .28 + (row + .5) * innerH / 5;
    var theta = time * .00012 * cfg.swirl + i * .72;
    var amp = collectiveProgress * Math.min(innerW * .055, 25);
    var slot = positions[entry.slot];
    return {
      x: baseX + Math.cos(theta) * amp + (slot.x - baseX) * (1 - collectiveProgress) * .15,
      y: baseY + Math.sin(theta * .83) * amp * .58 + (slot.y - baseY) * (1 - collectiveProgress) * .12
    };
  }
  function draw(now) {
    var scale, lastArrival, elapsed, collective, i, entry, t, p, alpha, actualSize;
    var maxWidth, nameLines, sentenceLines, lineH, totalH, enterX, enterY, x, y, startY, n;
    ctx.clearRect(0, 0, IMAGE_W, IMAGE_H);
    scale = IMAGE_W / canvas.getBoundingClientRect().width;
    ctx.save();
    domePath();
    ctx.clip();
    lastArrival = (researchSentences.length - 1) * cfg.interval + entrySpan + holdDuration;
    elapsed = running ? now - startedAt : lastFrame;
    collective = Math.max(0, Math.min(1, (elapsed - lastArrival) / 2800));
    for (i = 0; i < entries.length; i++) {
      entry = entries[i];
      t = Math.max(0, Math.min(1, (elapsed - entry.at) / entrySpan));
      if (t <= 0) continue;
      p = getPoint(i, elapsed, collective);
      alpha = Math.min(1, t * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cfg.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      actualSize = cfg.fontSize * scale;
      ctx.font = "600 " + actualSize + "px Arial, sans-serif";
      maxWidth = cfg.w * IMAGE_W * .88;
      nameLines = wrap(entry.item.name, maxWidth);
      ctx.font = (actualSize * .78) + "px Georgia, serif";
      sentenceLines = wrap(entry.item.sentence, maxWidth);
      lineH = actualSize * .9;
      totalH = (nameLines.length + sentenceLines.length) * lineH + 3 * scale;
      enterX = positions[entry.slot].x;
      enterY = positions[entry.slot].y;
      // Smooth the entry and keep each sentence at its settled dome position
      // throughout the reading pause. The collective phase starts afterward.
      t = t * t * (3 - 2 * t);
      x = enterX + (p.x - enterX) * t;
      y = enterY + (p.y - enterY) * t;
      startY = y - totalH / 2;
      ctx.font = "600 " + actualSize + "px Arial, sans-serif";
      for (n = 0; n < nameLines.length; n++) ctx.fillText(nameLines[n], x, startY + (n + .5) * lineH);
      ctx.font = (actualSize * .78) + "px Georgia, serif";
      for (n = 0; n < sentenceLines.length; n++) ctx.fillText(sentenceLines[n], x, startY + (nameLines.length + n + .5) * lineH + 3 * scale);
      ctx.restore();
    }
    ctx.restore();
    if (running) {
      lastFrame = elapsed;
      if (elapsed >= lastArrival + collectiveDuration) {
        running = false;
        status.textContent = "Complete - 20 second collective swirl";
      } else {
        status.textContent = elapsed < lastArrival ? "Perspectives entering" : "Collective movement";
        raf = requestAnimationFrame(draw);
      }
    }
  }
  function restart(autoPlay) {
    var i;
    if (autoPlay === undefined) autoPlay = true;
    cancelAnimationFrame(raf);
    entries = [];
    lastFrame = 0;
    startedAt = performance.now();
    for (i = 0; i < researchSentences.length; i++) {
      entries.push({ item: researchSentences[i], at: i * cfg.interval, slot: i % 6 });
    }
    running = autoPlay;
    status.textContent = autoPlay ? "Perspectives entering" : "Ready";
    draw(startedAt);
  }
  document.getElementById("play").onclick = function () {
    if (!entries.length) return restart(true);
    if (!running) {
      startedAt = performance.now() - lastFrame;
      running = true;
      raf = requestAnimationFrame(draw);
    }
  };
  document.getElementById("pause").onclick = function () {
    if (running) {
      running = false;
      cancelAnimationFrame(raf);
      status.textContent = "Paused";
      draw(performance.now());
    }
  };
  document.getElementById("restart").onclick = function () { restart(true); };
  function bind(id, key, output, formatter, factor) {
    if (factor === undefined) factor = 1;
    document.getElementById(id).addEventListener("input", function (e) {
      cfg[key] = Number(e.target.value) * factor;
      if (output) document.getElementById(output).textContent = formatter(e.target.value);
      makePositions();
      draw(performance.now());
    });
  }
  bind("interval", "interval", "intervalValue", function (v) { return Number(v).toFixed(1) + " s"; }, 1000);
  bind("size", "fontSize", "sizeValue", function (v) { return v + " px"; });
  bind("swirl", "swirl", "swirlValue", function (v) { return Number(v).toFixed(2); });
  document.getElementById("color").addEventListener("input", function (e) {
    cfg.color = e.target.value;
    draw(performance.now());
  });
  var geoInputs = document.querySelectorAll("[data-geo]"), i;
  for (i = 0; i < geoInputs.length; i++) {
    geoInputs[i].addEventListener("input", function (e) {
      cfg[e.target.dataset.geo] = Number(e.target.value) / 100;
      makePositions();
      draw(performance.now());
    });
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize);
  if (image.complete) resize();
  else image.addEventListener("load", resize);
  restart(false);
}());
