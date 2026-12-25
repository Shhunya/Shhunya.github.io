(function () {
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  document.documentElement.classList.add("on");

  /* syntax highlighting for the two scripts */
  function highlight(code) {
    var esc = function (t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); };
    code.innerHTML = code.textContent.split("\n").map(function (l) {
      if (/^\s*#/.test(l)) { return '<span class="l"><span class="c">' + esc(l) + "</span></span>"; }
      return '<span class="l">' + esc(l).replace(/("[^"]*")|\b(from|import|def|for|in|if|return)\b|\b(\d[\d.]*)\b/g, function (m, s, k) {
        return '<span class="' + (s ? "s" : k ? "k" : "n") + '">' + m + "</span>";
      }) + "\n</span>";
    }).join("");
  }
  var sources = { "scan.py": $("src-scan").textContent, "detect_bruteforce.py": $("src-detect").textContent };
  highlight($("src-scan")); highlight($("src-detect"));

  /* detect_bruteforce.py, ported. Sample log uses documentation-only IP ranges. */
  var THRESHOLD = 10, sample = [], two = function (n) { return (n < 10 ? "0" : "") + n; };
  for (var i = 0; i < 14; i++) {
    sample.push("Jan 01 03:12:" + two(i * 4) + " lab sshd[812]: Failed password for root from 203.0.113.7 port " + (40122 + i * 6) + " ssh2");
    if (i === 4 || i === 9) { sample.push("Jan 01 03:12:" + two(i * 4 + 2) + " lab sshd[815]: Failed password for guest from 198.51.100.23 port " + (51310 + i) + " ssh2"); }
  }
  sample.push("Jan 01 03:13:08 lab sshd[815]: Accepted password for guest from 198.51.100.23 port 51327 ssh2");
  $("log").value = sample.join("\n");
  function detect() {
    var fails = new Map();
    $("log").value.split("\n").forEach(function (line) {
      if (line.indexOf("Failed password") === -1) { return; }
      var ip = line.trim().split(/\s+/).slice(-4)[0];
      fails.set(ip, (fails.get(ip) || 0) + 1);
    });
    var rows = Array.from(fails).map(function (f) { return f[0] + "  " + f[1] + " failed" + (f[1] >= THRESHOLD ? "  <- flagged" : ""); });
    var hits = Array.from(fails).filter(function (f) { return f[1] >= THRESHOLD; }).map(function (f) { return "'" + f[0] + "'"; });
    return (rows.length ? rows.join("\n") + "\n" : "") + "[" + hits.join(", ") + "]";
  }
  function drawHits() {
    var ul = $("detect-out"), rows = detect().split("\n").slice(0, -1).map(function (r) { return r.split(/\s+/); });
    var max = Math.max.apply(null, rows.map(function (r) { return +r[1]; }).concat(THRESHOLD));
    ul.textContent = "";
    if (!rows.length) { ul.innerHTML = "<li>No failed logins in this log.</li>"; }
    rows.sort(function (a, b) { return b[1] - a[1]; }).forEach(function (r) {
      var li = document.createElement("li"), ip = document.createElement("span"), n = document.createElement("span"), bar = document.createElement("i");
      ip.textContent = r[0]; n.textContent = r[1] + (+r[1] >= THRESHOLD ? " flagged" : " ok");
      bar.style.width = (r[1] / max * 100) + "%";
      if (+r[1] >= THRESHOLD) { li.className = "bad"; }
      li.appendChild(ip); li.appendChild(n); li.appendChild(bar); ul.appendChild(li);
    });
  }
  $("log").oninput = drawHits; drawHits();

  /* caesar */
  var mode = 1;
  function caesar(s, k) {
    k = ((k % 26) + 26) % 26;
    return s.replace(/[a-z]/gi, function (c) { var b = c <= "Z" ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + k) % 26 + b); });
  }
  function runCaesar() {
    var k = parseInt($("csh").value, 10) || 0, text = $("cin").value, res = caesar(text, mode * k), ct = mode === 1 ? res : text;
    $("cout").textContent = res;
    $("brute").textContent = "";
    for (var n = 1; n < 26; n++) {
      var li = document.createElement("li");
      li.textContent = (n < 10 ? " " : "") + n + "  " + caesar(ct, -n).replace(/\s+/g, " ");
      if (n === ((k % 26) + 26) % 26) { li.className = "hit"; }
      $("brute").appendChild(li);
    }
  }
  $("cin").oninput = $("csh").oninput = runCaesar;
  var modes = all("[data-m]");
  modes.forEach(function (b) {
    b.onclick = function () { mode = +b.dataset.m; modes.forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); runCaesar(); };
  });
  runCaesar();

  /* shell */
  var tout = $("tout"), shi = $("shi"), hist = [], hi = 0, keysOn = true;
  try { keysOn = localStorage.getItem("keys") !== "off"; } catch (e) {}
  var sections = all("main > section"), names = sections.map(function (s) { return s.id; });
  function print(t, cls) {
    var d = document.createElement("div");
    d.textContent = t; if (cls) { d.className = cls; }
    tout.appendChild(d); tout.scrollTop = tout.scrollHeight;
    return d;
  }
  function close() { tout.textContent = ""; }
  function go(id) { shi.blur(); $(id).scrollIntoView(); history.replaceState(null, "", "#" + id); }
  function pageText(id) {
    return all("h1,h3,p,li,dt,dd", $(id)).filter(function (el) { return !el.closest("form,.game,#brute,#detect,.term") && !(el.tagName === "LI" && el.querySelector("h3")); })
      .map(function (el) { return el.textContent.replace(/\s+/g, " ").trim(); }).filter(Boolean).join("\n");
  }

  var cmds = {
    help: function () {
      print("ls  list sections and files\ncd <section>  jump to a section\ncat <name>  print a section or script\ncaesar <shift> <text>  encrypt\ncrack <text>  try all 25 shifts\ndetect  run the brute-force detector\nkeys on|off  shortcuts: 0-5, /, ?\nclear  clear this window");
    },
    ls: function () { print(names.slice(1).map(function (n) { return n + "/"; }).concat(Object.keys(sources)).join("  ")); },
    cd: function (a) {
      var n = (a || "top").replace(/\/$/, "");
      if (n === "~" || n === "..") { n = "top"; }
      if (names.indexOf(n) > -1) { go(n); } else { print("cd: " + a + ": No such file or directory", "err"); }
    },
    cat: function (a) {
      var n = a.replace(/\/$/, "");
      if (!a) { print("usage: cat <name>"); }
      else if (Object.prototype.hasOwnProperty.call(sources, n)) { print(sources[n]); }
      else if (/^(projects\/)?next-project$/.test(n)) { print("cat: " + a + ": Permission denied", "err"); }
      else if (names.indexOf(n) > -1) { print(pageText(n) || "See the page: cd " + n); }
      else { print("cat: " + a + ": No such file or directory", "err"); }
    },
    man: function (a) { if (!a || a === "dipak") { go("top"); } else { print("No manual entry for " + a, "err"); } },
    whoami: function () { print("guest"); },
    caesar: function (a) {
      var m = a.match(/^(-?\d+)\s+([\s\S]+)$/);
      print(m ? caesar(m[2], +m[1]) : "usage: caesar <shift> <text>");
    },
    crack: function (a) {
      if (!a) { print("usage: crack <text>"); return; }
      var o = []; for (var n = 1; n < 26; n++) { o.push((n < 10 ? " " : "") + n + "  " + caesar(a, -n)); } print(o.join("\n"));
    },
    detect: function () { print(detect()); },
    keys: function (a) {
      if (a === "on" || a === "off") { keysOn = a === "on"; try { localStorage.setItem("keys", a); } catch (e) {} }
      print("single-key shortcuts: " + (keysOn ? "on" : "off"));
    },
    sudo: function () { print("guest is not in the sudoers file. This incident will be reported.", "err"); },
    clear: close, exit: close
  };
  function exec(line) {
    line = line.trim(); if (!line) { return; }
    hist.push(line); hi = hist.length;
    print("$ " + line, "in");
    var sp = line.search(/\s/), c = sp < 0 ? line : line.slice(0, sp), a = sp < 0 ? "" : line.slice(sp).trim();
    if (Object.prototype.hasOwnProperty.call(cmds, c)) { cmds[c](a); }
    else { print(c + ": command not found. Type help.", "err"); }
  }
  $("sh").onsubmit = function (e) { e.preventDefault(); var v = shi.value; shi.value = ""; exec(v); };
  shi.onkeydown = function (e) {
    if (e.key === "ArrowUp" && hi > 0) { e.preventDefault(); shi.value = hist[--hi]; }
    else if (e.key === "ArrowDown" && hi < hist.length) { e.preventDefault(); shi.value = hist[++hi] || ""; }
    else if (e.key === "Tab" && !e.shiftKey && shi.value.trim()) {
      var p = shi.value.split(" "), last = p[p.length - 1];
      var pool = p.length === 1 ? Object.keys(cmds) : names.concat(Object.keys(sources));
      var m = last ? pool.filter(function (x) { return x.indexOf(last) === 0 && x !== last; }) : [];
      if (m.length === 1) { e.preventDefault(); p[p.length - 1] = m[0]; shi.value = p.join(" ") + (p.length === 1 ? " " : ""); }
      else if (m.length > 1) { e.preventDefault(); print(m.join("  ")); }
    }
  };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && e.target === shi) { shi.blur(); return; }
    if (!keysOn || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || window.gameRunning()) { return; }
    if (e.key === "/") { e.preventDefault(); shi.focus(); }
    else if (e.key === "?") { shi.focus(); e.preventDefault(); exec("help"); }
    else if (/^[0-5]$/.test(e.key)) { go(names[+e.key]); }
  });

  /* mark the current section in the nav */
  var links = all(".top nav a");
  function spy() {
    var cur = "", y = window.innerHeight * 0.35;
    sections.forEach(function (x) { if (x.getBoundingClientRect().top < y) { cur = x.id; } });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) { cur = "contact"; }
    links.forEach(function (a) { if (a.hash === "#" + cur) { a.setAttribute("aria-current", "true"); } else { a.removeAttribute("aria-current"); } });
  }
  window.addEventListener("scroll", spy, { passive: true });
  spy();
  print("$ whoami", "in"); print("guest");
  print("$ ls", "in"); cmds.ls();
})();
