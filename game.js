(function () {
  var $ = function (id) { return document.getElementById(id); };
  // Cyber Run: an endless cybersecurity runner
  var cv = $("cr"), g = cv.getContext("2d"), W = 720, H = 240, GY = 190, PX = 80, PW = 28, PH = 34;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
  var SHIELD = 5, JUMP = 800, GRAV = 2600, MAXV = 700;
  var LEVELS = [
    { name: "Rookie", info: "Slow start and wide gaps. A good place to learn the jumps.", v0: 280, acc: 6, gap: [1.35, 0.9], shield: 12 },
    { name: "Analyst", info: "Faster threats and tighter gaps.", v0: 340, acc: 8, gap: [1.2, 0.8], shield: 15 },
    { name: "Hacker", info: "Quick and relentless. Shields are rarer.", v0: 400, acc: 10, gap: [1.05, 0.7], shield: 18 },
    { name: "Elite", info: "Top speed from the start. Good luck.", v0: 460, acc: 12, gap: [0.95, 0.55], shield: 20 }
  ];
  var lv = 0, bests = [0, 0, 0, 0];
  try { var sb = JSON.parse(localStorage.getItem("cyberRunBest")); if (sb && sb.length === 4) { bests = sb.map(function (n) { return +n || 0; }); } } catch (e) {}
  try { var sl = parseInt(localStorage.getItem("cyberRunLevel"), 10); if (sl >= 0 && sl < 4) { lv = sl; } } catch (e) {}
  var p, obs, items, parts, speed, score, shieldT, shieldIn, gapLeft, scroll, clock = 0;
  var running = false, paused = false, over = false, newBest = false, raf = 0, last = 0, inView = true;
  function css(v) { return getComputedStyle(document.body).getPropertyValue(v).trim(); }
  function stats() {
    $("cr-s").textContent = Math.floor(score);
    $("cr-b").textContent = Math.max(bests[lv], Math.floor(score));
    $("cr-l").textContent = LEVELS[lv].name;
    $("cr-sh").textContent = shieldT > 0 ? shieldT.toFixed(1) + "s" : "Off";
  }
  function reset() {
    var L = LEVELS[lv];
    p = { y: GY, vy: 0 }; obs = []; items = []; parts = [];
    speed = L.v0; score = 0; shieldT = 0; scroll = 0; over = false; paused = false; newBest = false;
    gapLeft = 520; shieldIn = L.shield * 0.6;
    stats();
  }
  function makeObs() {
    var r = Math.random();
    if (r < 0.38) { return { t: "virus", w: 32, h: 32 }; }
    if (r < 0.66) { return { t: "wall", w: 24, h: 56 + Math.floor(Math.random() * 14) };}
    if (r < 0.84) { return { t: "bots", w: 72, h: 32 }; }
    return { t: "lock", w: 46, h: 46 };
  }
  function burst(x, y, c) {
    for (var i = 0; i < 12; i++) {
      var a = Math.random() * 6.28, s = 80 + Math.random() * 180;
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.5, c: c });
    }
  }
  function update(dt) {
    var L = LEVELS[lv];
    clock += dt;
    speed = Math.min(MAXV, speed + L.acc * dt);
    scroll += speed * dt;
    score += speed * dt * 0.02;
    p.vy += GRAV * dt; p.y += p.vy * dt;
    if (p.y >= GY) { p.y = GY; p.vy = 0; }
    if (shieldT > 0) { shieldT = Math.max(0, shieldT - dt); }
    gapLeft -= speed * dt; shieldIn -= dt;
    if (gapLeft <= 0) {
      var o = makeObs(); o.x = W + 20; obs.push(o);
      if (shieldIn <= 0 && !items.length && shieldT <= 0) {
        items.push({ x: o.x + o.w / 2, y: GY - 100 });
        shieldIn = L.shield + Math.random() * 6;
      }
      gapLeft = speed * (L.gap[0] + Math.random() * L.gap[1]) + o.w;
    }
    var pr = { x: PX + 4, y: p.y - PH + 3, w: PW - 8, h: PH - 3 };
    for (var i = obs.length - 1; i >= 0; i--) {
      var b = obs[i];
      b.x -= speed * dt;
      if (b.x + b.w < -20) { obs.splice(i, 1); continue; }
      if (pr.x < b.x + b.w - 4 && pr.x + pr.w > b.x + 4 && pr.y + pr.h > GY - b.h + 4) {
        if (shieldT > 0) { burst(b.x + b.w / 2, GY - b.h / 2, "#c9f7bd"); obs.splice(i, 1); score += 10; }
        else { end(); return; }
      }
    }
    for (var j = items.length - 1; j >= 0; j--) {
      var it = items[j];
      it.x -= speed * dt;
      if (it.x < -30) { items.splice(j, 1); continue; }
      var nx = Math.max(pr.x, Math.min(it.x, pr.x + pr.w)), ny = Math.max(pr.y, Math.min(it.y, pr.y + pr.h));
      if ((nx - it.x) * (nx - it.x) + (ny - it.y) * (ny - it.y) < 18 * 18) {
        shieldT = SHIELD; burst(it.x, it.y, "#c9f7bd"); items.splice(j, 1);
      }
    }
    for (var k = parts.length - 1; k >= 0; k--) {
      var q = parts[k];
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; q.life -= dt;
      if (q.life <= 0) { parts.splice(k, 1); }
    }
  }
  function drawVirus(x, y, r, spin) {
    g.save(); g.translate(x, y); g.rotate(spin);
    g.strokeStyle = "#2b7a3f"; g.lineWidth = 3;
    for (var a = 0; a < 8; a++) {
      g.beginPath(); g.moveTo(Math.cos(a * 0.785) * r, Math.sin(a * 0.785) * r);
      g.lineTo(Math.cos(a * 0.785) * (r + 6), Math.sin(a * 0.785) * (r + 6)); g.stroke();
    }
    g.fillStyle = "#58c94a"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.restore();
    g.fillStyle = "#030a05"; g.fillRect(x - 6, y - 4, 4, 5); g.fillRect(x + 2, y - 4, 4, 5);
  }
  function drawWall(o) {
    var x = o.x, y = GY - o.h;
    g.fillStyle = "#e0705c"; g.fillRect(x, y, o.w, o.h);
    g.strokeStyle = "#8a3b2f"; g.lineWidth = 1.5;
    for (var r = 1; r * 12 < o.h; r++) { g.beginPath(); g.moveTo(x, y + r * 12); g.lineTo(x + o.w, y + r * 12); g.stroke(); }
    for (var r2 = 0; r2 * 12 < o.h; r2++) {
      var bx = x + (r2 % 2 ? o.w * 0.3 : o.w * 0.65);
      g.beginPath(); g.moveTo(bx, y + r2 * 12); g.lineTo(bx, Math.min(y + r2 * 12 + 12, GY)); g.stroke();
    }
    g.fillStyle = "#d9b25f";
    for (var f = 0; f < 3; f++) {
      var fx = x + 2 + f * (o.w - 4) / 3, fl = 5 + ((Math.floor(clock * 10) + f) % 3) * 3;
      g.beginPath(); g.moveTo(fx, y); g.lineTo(fx + (o.w - 4) / 6, y - fl); g.lineTo(fx + (o.w - 4) / 3, y); g.fill();
    }
  }
  function drawLock(o) {
    var x = o.x, y = GY - o.h;
    g.fillStyle = "#d9b25f"; g.fillRect(x, y, o.w, o.h);
    g.strokeStyle = "#8c6d2f"; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, o.w - 3, o.h - 3);
    g.strokeStyle = "#2b210c"; g.lineWidth = 4; g.beginPath(); g.arc(x + o.w / 2, y + 18, 8, 3.14, 0); g.stroke();
    g.fillStyle = "#2b210c"; g.fillRect(x + o.w / 2 - 11, y + 18, 22, 16);
  }
  function drawShieldIcon(x, y, s) {
    g.beginPath(); g.moveTo(x, y - 12 * s); g.lineTo(x + 10 * s, y - 8 * s);
    g.quadraticCurveTo(x + 10 * s, y + 6 * s, x, y + 13 * s);
    g.quadraticCurveTo(x - 10 * s, y + 6 * s, x - 10 * s, y - 8 * s); g.closePath();
  }
  function draw() {
    if (!p) { return; }
    var bg = css("--bg2"), line = css("--line"), muted = css("--muted");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = line;
    for (var i = 0; i < 18; i++) {
      var bx = (((i * 97 - scroll * 0.15) % (W + 40)) + (W + 40)) % (W + 40) - 20, by = 20 + (i * 53) % 110;
      g.fillRect(bx, by, 14, 2); g.fillRect(bx + 22, by + 6, 5, 2);
    }
    g.strokeStyle = muted; g.lineWidth = 2; g.beginPath(); g.moveTo(0, GY + 0.5); g.lineTo(W, GY + 0.5); g.stroke();
    g.fillStyle = line;
    for (var k = 0; k < 14; k++) {
      var gx = (((k * 60 - scroll) % (W + 60)) + (W + 60)) % (W + 60);
      g.fillRect(gx, GY + 12 + (k % 3) * 9, 18, 3);
    }
    items.forEach(function (it) {
      var y = it.y + Math.sin(clock * 4) * 3;
      g.fillStyle = "rgba(201,247,189,.18)"; g.beginPath(); g.arc(it.x, y, 20, 0, 7); g.fill();
      drawShieldIcon(it.x, y, 1); g.fillStyle = "#c9f7bd"; g.fill();
    });
    obs.forEach(function (o) {
      var spin = scroll / 40;
      if (o.t === "virus") { drawVirus(o.x + 16, GY - 16, 10, spin); }
      else if (o.t === "bots") { drawVirus(o.x + 16, GY - 16, 10, spin); drawVirus(o.x + 56, GY - 16, 10, -spin); }
      else if (o.t === "wall") { drawWall(o); }
      else { drawLock(o); }
    });
    parts.forEach(function (q) {
      g.globalAlpha = Math.max(0, q.life * 2); g.fillStyle = q.c; g.fillRect(q.x, q.y, 4, 4);
    });
    g.globalAlpha = 1;
    var px = PX, py = p.y - PH, air = p.y < GY, step = Math.floor(scroll / 22) % 2;
    g.fillStyle = "#95a99b";
    if (air) { g.fillRect(px + 3, py + PH - 10, 8, 10); g.fillRect(px + PW - 11, py + PH - 10, 8, 10); }
    else { g.fillRect(px + 3, py + PH - (step ? 10 : 6), 8, step ? 10 : 6); g.fillRect(px + PW - 11, py + PH - (step ? 6 : 10), 8, step ? 6 : 10); }
    g.fillStyle = "#e9f3ea"; g.fillRect(px, py, PW, PH - 8);
    g.fillStyle = "#030a05"; g.fillRect(px + PW - 15, py + 7, 13, 8);
    if (shieldT > 0) {
      var a = shieldT < 1.2 ? (Math.floor(shieldT * 8) % 2 ? 0.25 : 0.8) : 0.8;
      g.fillStyle = "rgba(201,247,189," + (a * 0.18) + ")"; g.strokeStyle = "rgba(201,247,189," + a + ")"; g.lineWidth = 3;
      g.beginPath(); g.arc(px + PW / 2, py + PH / 2, 32, 0, 7); g.fill(); g.stroke();
    }
    if (!running || paused) {
      g.fillStyle = "rgba(3,10,5,.82)"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#e9f3ea"; g.textAlign = "center";
      g.font = "700 30px system-ui,sans-serif";
      g.fillText(over ? "System breached" : (paused ? "Paused" : "Press Play"), W / 2, H / 2 - 6);
      g.font = "500 16px system-ui,sans-serif";
      if (over) { g.fillText("Score " + Math.floor(score) + (newBest ? "  |  New best!" : ""), W / 2, H / 2 + 24); }
      else if (paused) { g.fillText("Press P, Space or tap to continue", W / 2, H / 2 + 24); }
      else { g.fillText("Level: " + LEVELS[lv].name + "  |  Jump with Space, W, Up arrow or a tap", W / 2, H / 2 + 24); }
    }
  }
  function end() {
    running = false; over = true; cancelAnimationFrame(raf);
    var s = Math.floor(score);
    if (s > bests[lv]) {
      newBest = s > 0; bests[lv] = s;
      try { localStorage.setItem("cyberRunBest", JSON.stringify(bests)); } catch (e) {}
    }
    stats(); draw(); $("cr-start").textContent = "Play again";
  }
  function frame(ts) {
    if (!running || paused) { return; }
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    update(dt);
    if (!running) { return; }
    stats(); draw();
    raf = requestAnimationFrame(frame);
  }
  function togglePause() {
    if (!running) { return; }
    if (paused && !inView) { return; }
    paused = !paused;
    if (paused) { cancelAnimationFrame(raf); draw(); }
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function jump() {
    if (!running) { return; }
    if (paused) { togglePause(); return; }
    if (p.y >= GY) { p.vy = -JUMP; }
  }
  function setLevel(i) {
    cancelAnimationFrame(raf); running = false; lv = i;
    document.querySelectorAll("#cr-lv button").forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
    $("cr-info").textContent = LEVELS[i].info;
    $("cr-start").textContent = "Play";
    try { localStorage.setItem("cyberRunLevel", i); } catch (e) {}
    reset(); draw();
  }
  document.querySelectorAll("#cr-lv button").forEach(function (b, j) { b.onclick = function () { setLevel(j); }; });
  $("cr-start").onclick = function () {
    cancelAnimationFrame(raf); reset(); running = true; this.textContent = "Restart"; this.blur();
    last = performance.now(); raf = requestAnimationFrame(frame);
  };
  document.addEventListener("keydown", function (e) {
    if (!running || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { return; }
    var k = e.key.toLowerCase();
    if (k === "p" || k === "escape") { togglePause(); return; }
    if (paused || !inView) { return; }
    if (k === " " || k === "arrowup" || k === "w") { e.preventDefault(); jump(); }
  });
  cv.addEventListener("pointerdown", function (e) { if (running) { e.preventDefault(); jump(); } });
  $("cr-jump").addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && running && !paused) { togglePause(); } });
  new IntersectionObserver(function (en) {
    inView = en[0].isIntersecting;
    if (!inView && running && !paused) { togglePause(); }
  }).observe(cv);
  setLevel(lv);

  window.gameRunning = function () { return running && !paused; };
})();
