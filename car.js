/* Машина, нарисованная кодом. GarageCar.mount(element) складывает машину из прозрачных слоёв
   одного размера: основа, салон, тонировка, стёкла, блеск, керамика, плёнка, износ, грязь.
   Слоями управляет CSS: у каждого свой класс layer--имя и своя непрозрачность. */
(function () {
  "use strict";

  var VIEW = "0 0 1600 760";
  var WHEELS = [344, 1188];
  var WHEEL_Y = 518;

  // ── Контуры ─────────────────────────────────────────────
  var NOSE = "C 126 570 113 556 111 532 C 106 494 105 452 109 412 C 111 390 115 372 129 357";
  var HOOD = "C 144 343 172 334 202 328 C 292 310 402 295 512 284";
  var SCREEN = "C 566 241 640 187 728 158";
  var ROOF = "C 800 137 900 130 990 131 C 1130 133 1290 147 1406 173 C 1422 177 1430 183 1426 192";
  var TAIL = "C 1440 224 1451 258 1459 291 C 1475 298 1486 307 1489 322 C 1494 350 1492 384 1489 414 C 1499 428 1503 446 1502 470 C 1501 508 1498 536 1485 556 C 1479 566 1468 570 1454 570";
  var BODY = "M 150 572 " + NOSE + " " + HOOD + " " + SCREEN + " " + ROOF + " " + TAIL +
    " L 1311 570 A 134 134 0 1 0 1065 570 L 467 570 A 134 134 0 1 0 221 570 Z";
  var GLASS = "M 590 286 C 642 242 698 202 758 179 C 816 160 900 153 990 154 C 1110 156 1238 170 1330 196 " +
    "C 1362 206 1373 219 1362 235 C 1351 251 1332 259 1306 261 C 1060 272 800 282 590 286 Z";
  var SHOULDER = "M 262 350 C 430 336 640 332 860 332 C 1010 332 1080 314 1190 312 C 1290 310 1390 314 1454 320";
  // Отражение ряда ламп в дверях: повторяет изгиб плеча
  var LAMPROW = "M 466 366 C 600 363 730 362 860 362 C 1010 362 1080 344 1190 342 C 1240 341 1290 341 1336 342";
  var LAMP = "M 120 370 C 138 357 186 350 270 343 C 260 360 228 377 178 384 C 148 388 118 386 120 370 Z";
  var HOODCUT = "M 270 343 C 366 320 456 304 556 291";
  var FILM_EDGE = "M 448 291 C 434 298 424 306 420 315 C 366 324 318 334 272 344 C 262 368 246 388 238 412";
  var FILM = "M 150 572 " + NOSE + " C 144 343 172 334 202 328 C 280 312 366 300 448 291 C 434 298 424 306 420 315 " +
    "C 366 324 318 334 272 344 C 262 368 246 388 238 412 C 222 440 206 480 206 518 C 206 538 212 556 221 570 Z";

  function random(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function n(value) { return Math.round(value * 10) / 10; }
  function stops(list) {
    return list.map(function (s) {
      return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] === undefined ? "" : ' stop-opacity="' + s[2] + '"') + "/>";
    }).join("");
  }
  // Градиенты в координатах рисунка
  function linear(id, x1, y1, x2, y2, list) {
    return '<linearGradient id="g-' + id + '" gradientUnits="userSpaceOnUse" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + stops(list) + "</linearGradient>";
  }
  function radial(id, cx, cy, r, list) {
    return '<radialGradient id="g-' + id + '" gradientUnits="userSpaceOnUse" cx="' + cx + '" cy="' + cy + '" r="' + r + '">' + stops(list) + "</radialGradient>";
  }
  function clip(id, d) { return '<clipPath id="g-' + id + '"><path clip-rule="evenodd" d="' + d + '"/></clipPath>'; }
  function blur(size) {
    return '<filter id="g-b' + size + '" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="' + size + '"/></filter>';
  }
  // Шум превращает ровную заливку в пятна с рваными краями
  function noise(id, frequency, octaves, matrix) {
    return '<filter id="g-' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + frequency + '" numOctaves="' + octaves + '" seed="7"/>' +
      '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ' + matrix + '" result="spots"/><feComposite in="SourceGraphic" in2="spots" operator="in"/></filter>';
  }
  function path(d, attributes) { return '<path d="' + d + '" ' + (attributes || "") + "/>"; }
  function line(d, color, width, attributes) {
    var cap = /stroke-linecap/.test(attributes) ? "" : 'stroke-linecap="round" ';
    return path(d, 'fill="none" stroke="' + color + '" stroke-width="' + width + '" ' + cap + (attributes || ""));
  }
  function clipped(id, content) { return '<g clip-path="url(#g-' + id + ')">' + content + "</g>"; }

  // ── Общие определения: одни на страницу ─────────────────
  function defs() {
    return "<defs>" +
      clip("body", BODY) + clip("paint", BODY + " " + GLASS) + clip("glass", GLASS) + clip("lamp", LAMP) +
      blur(2) + blur(5) + blur(10) + blur(20) +
      noise("patch", ".011 .021", 4, "2.6 1.4 0 0 -1.35") +
      noise("clod", ".03 .05", 3, "4.2 0 0 0 -2.5") +
      linear("paint", 0, 280, 0, 572, [
        [0, "#616d78"], [0.1, "#5d6974"], [0.16, "#4b5660"], [0.2, "#2c333a"], [0.36, "#1c2227"],
        [0.56, "#1f252b"], [0.72, "#303942"], [0.86, "#3e4a54"], [0.95, "#2a3138"], [1, "#191e22"]]) +
      linear("roof", 0, 130, 0, 300, [[0, "#7d8a96"], [0.12, "#46515b"], [0.35, "#2b333a"], [0.7, "#46515b"], [0.94, "#616d78"], [1, "#616d78"]]) +
      linear("hood", 120, 0, 530, 0, [[0, "#39434c"], [0.25, "#73808b"], [0.6, "#8d9aa6"], [1, "#4d5964"]]) +
      linear("hoodside", 0, 300, 0, 352, [[0, "#39444e"], [1, "#56626d"]]) +
      linear("noseturn", 104, 0, 230, 0, [[0, "#0d1013", 0.8], [0.25, "#0d1013", 0.35], [1, "#0d1013", 0]]) +
      linear("tailturn", 1380, 0, 1503, 0, [[0, "#0d1013", 0], [0.7, "#0d1013", 0.5], [1, "#0d1013", 0.85]]) +
      linear("shoulder", 256, 0, 1460, 0, [
        [0, "#fff", 0], [0.08, "#eaf1f7", 0.75], [0.3, "#eaf1f7", 0.35], [0.5, "#eaf1f7", 0.6], [0.78, "#fff", 0.95], [1, "#eaf1f7", 0.1]]) +
      linear("rim", 500, 0, 1430, 0, [[0, "#fff", 0.15], [0.25, "#f4f8fb", 0.9], [0.6, "#f4f8fb", 0.95], [1, "#f4f8fb", 0.25]]) +
      linear("floorglow", 480, 0, 1080, 0, [[0, "#aab7c2", 0], [0.25, "#aab7c2", 0.5], [0.75, "#aab7c2", 0.4], [1, "#aab7c2", 0]]) +
      linear("doorlamp", 0, 344, 0, 396, [[0, "#fff", 0.95], [0.5, "#e9f1f7", 0.5], [1, "#dbe6ee", 0]]) +
      linear("cabin", 0, 154, 0, 290, [[0, "#0c0f12"], [0.5, "#1b2126"], [1, "#0d1013"]]) +
      linear("cabinlit", 0, 154, 0, 290, [[0, "#f4ead9"], [0.3, "#c9b596"], [1, "#6a5b48"]]) +
      linear("seat", 0, -30, 0, 90, [[0, "#f3e6d0"], [0.5, "#cbb38f"], [1, "#8a7457"]]) +
      linear("tint", 0, 154, 0, 284, [[0, "#0b0e11", 0.9], [1, "#05070a", 0.97]]) +
      linear("glare", 640, 150, 760, 290, [[0, "#dfe9f1", 0.5], [0.45, "#b9c7d3", 0.16], [1, "#b9c7d3", 0]]) +
      linear("lampglass", 130, 350, 260, 390, [[0, "#4b565f"], [0.5, "#161b1f"], [1, "#2d353c"]]) +
      linear("tail", 1360, 0, 1490, 0, [[0, "#5d0d10"], [0.5, "#c3262a"], [1, "#7c1216"]]) +
      linear("trim", 590, 0, 1366, 0, [[0, "#6f7b86"], [0.3, "#e6edf2"], [0.6, "#93a0ab"], [0.85, "#f1f5f8"], [1, "#6f7b86"]]) +
      linear("film", 120, 280, 330, 560, [[0, "#e8f3fb", 0.5], [0.35, "#bfe0f5", 0.14], [0.6, "#d8eefb", 0.24], [1, "#bfe0f5", 0.08]]) +
      linear("haze", 0, 130, 0, 572, [[0, "#a3adb5", 0.44], [0.4, "#7d878f", 0.42], [1, "#6b757d", 0.36]]) +
      linear("mud", 0, 290, 0, 572, [[0, "#a1947a", 0.1], [0.3, "#998b70", 0.34], [0.62, "#8d7d60", 0.82], [1, "#75674c", 0.98]]) +
      linear("sheen", 0, 130, 0, 572, [[0, "#fff", 0.9], [0.45, "#fff", 0.5], [1, "#fff", 0.1]]) +
      linear("salt", 0, 130, 0, 420, [[0, "#c3bba8", 0.34], [0.5, "#a89f8c", 0.24], [1, "#9a8f79", 0.1]]) +
      radial("wheelmud", WHEELS[0], WHEEL_Y, 122, [[0, "#857961", 0.62], [0.6, "#7c7059", 0.72], [0.78, "#857961", 0.85], [0.82, "#6f634d", 0.72], [1, "#857961", 0.92]]) +
      '<radialGradient id="g-bead" cx=".5" cy=".72" r=".7">' +
        stops([[0, "#fff", 0.75], [0.45, "#cfdde8", 0.28], [0.8, "#0a0d10", 0.55], [1, "#0a0d10", 0.2]]) + "</radialGradient>" +
      radial("tyre", WHEELS[0], WHEEL_Y, 122, [[0.76, "#0a0c0e"], [0.79, "#1c2125"], [0.9, "#15191c"], [0.96, "#23292e"], [1, "#0b0d0f"]]) +
      linear("lip", 262, 426, 422, 616, [[0, "#f1f5f8"], [0.3, "#8996a1"], [0.55, "#3a434b"], [0.8, "#6f7c87"], [1, "#b9c5cf"]]) +
      radial("disc", WHEELS[0], WHEEL_Y, 66, [[0.35, "#2c3339"], [0.4, "#7f8b95"], [0.7, "#a9b5be"], [0.95, "#68747e"], [1, "#2b3238"]]) +
      radial("barrel", WHEELS[0], WHEEL_Y, 96, [[0.5, "#07090b"], [0.85, "#12161a"], [1, "#272e34"]]) +
      "</defs>";
  }

  // ── Колесо: свет падает сверху, яркость спицы зависит от её угла ──
  function shade(light) {
    var dark = [22, 27, 32], bright = [214, 224, 232];
    light = Math.max(0, Math.min(1, light));
    return "rgb(" + dark.map(function (c, i) { return Math.round(c + (bright[i] - c) * light); }).join(",") + ")";
  }
  function circle(r, attributes) { return '<circle cx="' + WHEELS[0] + '" cy="' + WHEEL_Y + '" r="' + r + '" ' + attributes + "/>"; }
  function wheel() {
    function at(r, degrees) {
      var a = degrees * Math.PI / 180;
      return n(WHEELS[0] + Math.cos(a) * r) + " " + n(WHEEL_Y + Math.sin(a) * r);
    }
    var out = circle(122, 'fill="url(#g-tyre)"') +
      line("M " + at(115, 205) + " A 115 115 0 0 1 " + at(115, 325), "#8f9ca7", 2, 'opacity=".4"') +
      circle(96, 'fill="url(#g-barrel)"') + circle(64, 'fill="url(#g-disc)"');
    for (var h = 0; h < 30; h++) {
      var hole = at(h % 2 ? 46 : 55, h * 12).split(" ");
      out += '<circle cx="' + hole[0] + '" cy="' + hole[1] + '" r="2" fill="#1b2025"/>';
    }
    // Суппорт — единственная краска на машине
    out += path("M " + at(78, -38) + " A 78 78 0 0 1 " + at(78, 34) + " L " + at(46, 28) + " A 46 46 0 0 0 " + at(46, -32) + " Z", 'fill="#d9a91c"');
    out += path("M " + at(78, -38) + " A 78 78 0 0 1 " + at(78, -10) + " L " + at(67, -10) + " A 67 67 0 0 0 " + at(67, -36) + " Z", 'fill="#f7d565"');
    for (var i = 0; i < 5; i++) {
      [-11, 11].forEach(function (shift) {
        var a = -90 + i * 72 + shift;
        var up = -Math.sin(a * Math.PI / 180);
        var side = Math.cos(a * Math.PI / 180) < 0 ? -1 : 1;
        var lean = shift < 0 ? 1.6 : -1.6;
        // Тень спицы, тёмная грань, светлая грань
        out += path("M " + at(16, a - 26) + " L " + at(95, a - 5.5 + lean) + " L " + at(95, a + 6.5 + lean) + " L " + at(16, a + 26) + " Z", 'fill="#080a0c" opacity=".7" transform="translate(3 5)"');
        out += path("M " + at(16, a - 26) + " L " + at(95, a - 5 + lean) + " L " + at(95, a + 5 + lean) + " L " + at(16, a + 26) + " Z", 'fill="' + shade(0.2 + 0.16 * up) + '"');
        out += path("M " + at(18, a) + " L " + at(94, a + lean - 4.4 * side) + " L " + at(94, a + lean - 0.6 * side) + " Z", 'fill="' + shade(0.62 + 0.36 * up) + '"');
      });
    }
    return out + circle(94, 'fill="none" stroke="url(#g-lip)" stroke-width="4.5"') +
      circle(89.5, 'fill="none" stroke="#07090b" stroke-width="2" opacity=".6"') +
      circle(17, 'fill="#1a1f24" stroke="#8f9ca7" stroke-width="1.5"') + circle(10, 'fill="#343d45"');
  }
  function atWheels(content) {
    return WHEELS.map(function (x) { return '<g transform="translate(' + (x - WHEELS[0]) + ' 0)">' + content + "</g>"; }).join("");
  }

  // ── Салон: тёмный и чистый освещённый ───────────────────
  function seat(x, y, scale, fill, seam) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + scale + ')">' +
      path("M -20 0 C -23 -17 -17 -29 2 -30 C 19 -30 24 -18 22 -2 C 21 8 -17 10 -20 0 Z", 'fill="' + fill + '"') +
      path("M -26 110 C -30 70 -28 36 -18 18 C -10 6 14 5 24 14 C 38 32 44 72 48 110 Z", 'fill="' + fill + '"') +
      (seam ? line("M -14 108 C -18 72 -16 44 -8 24", seam, 2) + line("M 26 108 C 22 76 18 46 12 22", seam, 2) +
        line("M -14 -8 C -2 -4 10 -4 17 -8", seam, 1.5) : "") + "</g>";
  }
  function cabin(lit) {
    var fill = lit ? "url(#g-seat)" : "#0a0d0f";
    var seam = lit ? "#7d6747" : "";
    return clipped("glass", path(GLASS, 'fill="url(#g-cabin' + (lit ? "lit" : "") + ')"') +
      // Окна дальнего борта
      path("M 690 260 C 726 230 762 206 800 192 L 856 184 L 852 262 Z M 888 182 C 960 176 1040 178 1110 187 L 1102 256 L 888 261 Z M 1140 191 C 1200 199 1260 209 1304 222 L 1266 248 L 1132 254 Z",
        'fill="' + (lit ? "#8b97a1" : "#3a444d") + '" opacity=".5"') +
      (lit ? path("M 700 199 C 860 162 1080 158 1320 204", 'fill="none" stroke="#fff8ea" stroke-width="8" opacity=".95"') : "") +
      path("M 590 288 C 622 266 660 258 712 262 L 724 290 Z", 'fill="' + (lit ? "#3b342b" : "#0a0d0f") + '"') +
      '<ellipse cx="724" cy="256" rx="8" ry="30" transform="rotate(24 724 256)" fill="none" stroke="' + (lit ? "#2a251f" : "#07090b") + '" stroke-width="6"/>' +
      seat(830, 210, 0.95, fill, seam) + seat(1126, 208, 0.9, fill, seam));
  }

  function handles() {
    return [[768, 354], [1040, 346]].map(function (p) {
      return '<rect x="' + p[0] + '" y="' + p[1] + '" width="78" height="13" rx="6.5" fill="#0c0f12"/>' +
        '<rect x="' + (p[0] + 1) + '" y="' + (p[1] - 2) + '" width="76" height="10" rx="5" fill="#4b5661"/>' +
        '<rect x="' + (p[0] + 5) + '" y="' + (p[1] - 1) + '" width="68" height="2.5" rx="1.2" fill="#dfe7ee"/>';
    }).join("");
  }

  // ── Основа: кузов и колёса ──────────────────────────────
  function base() {
    var paint = '<rect x="90" y="120" width="1430" height="460" fill="url(#g-paint)"/>' +
      // Крыша, стойки и пятая дверь
      path("M 500 300 L 512 284 " + SCREEN + " " + ROOF + " C 1440 224 1451 258 1459 291 L 1462 300 L 1300 284 Z", 'fill="url(#g-roof)"') +
      path("M 1410 176 L 1430 180 L 1464 292 L 1450 286 C 1440 246 1428 208 1410 176 Z", 'fill="#0c1013" opacity=".9"') +
      // Лобовое стекло сбоку: тёмная полоса перед стойкой
      path("M 512 284 " + SCREEN + " C 676 184 612 232 556 286 Z", 'fill="#0c1013"') +
      // Капот: плоскость к лампам и боковина крыла
      path("M 129 357 " + HOOD + " L 570 290 C 450 304 366 320 270 343 C 210 350 150 358 120 372 Z", 'fill="url(#g-hood)"') +
      path("M 270 343 C 366 320 456 304 580 289 C 562 306 554 320 550 334 C 460 335 360 342 262 352 Z", 'fill="url(#g-hoodside)"') +
      // Подоконная линия
      path("M 560 290 C 800 284 1060 275 1330 262 L 1459 291 L 1462 318 C 1320 306 1210 306 1120 316 C 1010 330 900 332 560 334 Z", 'fill="#5f6b76" opacity=".5" filter="url(#g-b5)"') +
      // Борт: светлое отражение пола и подрез над порогом
      path("M 470 508 C 560 474 700 462 860 456 C 960 452 1030 436 1076 416 L 1076 580 L 470 580 Z", 'fill="#4b5762" opacity=".5" filter="url(#g-b10)"') +
      path("M 478 536 C 640 494 860 490 1062 458 L 1060 580 L 478 580 Z", 'fill="#101417" opacity=".5" filter="url(#g-b5)"') +
      line("M 500 518 C 660 482 880 476 1056 440", "url(#g-floorglow)", 5, 'filter="url(#g-b2)"') +
      line("M 500 519 C 660 483 880 477 1056 441", "url(#g-floorglow)", 1.5);
    WHEELS.forEach(function (x) {
      paint += line("M " + (x - 154) + " 516 A 154 154 0 0 1 " + (x + 154) + " 516", "#94a2ae", 20, 'opacity=".34" filter="url(#g-b10)"');
    });
    paint += line(SHOULDER, "#0e1215", 16, 'opacity=".55" transform="translate(0 13)" filter="url(#g-b5)"') +
      line(SHOULDER, "url(#g-shoulder)", 7, 'opacity=".55" filter="url(#g-b2)"') + line(SHOULDER, "url(#g-shoulder)", 2.5) +
      // Торцы уходят от света
      '<rect x="100" y="344" width="140" height="240" fill="url(#g-noseturn)"/>' +
      '<rect x="1370" y="150" width="140" height="430" fill="url(#g-tailturn)"/>' +
      line("M 116 400 C 112 450 113 500 118 534", "#8b98a3", 3, 'opacity=".5" filter="url(#g-b2)"') +
      // Защита порогов и арок из тёмного пластика
      path("M 460 536 C 700 530 900 530 1080 536 L 1080 580 L 460 580 Z", 'fill="#13171a"') +
      line("M 478 537 C 700 531 900 531 1060 537", "#8b98a3", 1.5, 'opacity=".6"') +
      path("M 500 556 C 700 551 900 551 1036 556 L 1036 561 C 900 557 700 557 500 561 Z", 'fill="#aab6c0" opacity=".75"');
    WHEELS.forEach(function (x) {
      paint += line("M " + (x - 127) + " 580 A 141 141 0 1 1 " + (x + 127) + " 580", "#15191d", 18) +
        line("M " + (x - 148) + " 520 A 150 150 0 0 1 " + (x + 112) + " 418", "#8f9ca7", 1.4, 'opacity=".6"');
    });
    // Низ бамперов, решётка и воздуховод
    paint += path("M 109 528 C 140 540 184 542 214 534 L 224 574 L 150 574 C 126 572 112 556 109 528 Z", 'fill="#13171a"') +
      path("M 120 552 C 146 562 180 563 210 558 L 213 566 C 180 571 148 570 126 561 Z", 'fill="#aab6c0" opacity=".75"') +
      path("M 1306 530 C 1380 528 1450 520 1502 500 C 1500 530 1494 546 1485 556 C 1479 566 1468 570 1454 570 L 1306 574 Z", 'fill="#13171a"') +
      path("M 1330 552 C 1390 551 1440 547 1484 538 L 1480 547 C 1440 556 1390 560 1332 560 Z", 'fill="#aab6c0" opacity=".6"') +
      path("M 100 404 C 118 398 136 398 150 402 C 156 426 152 452 142 468 C 126 470 112 466 100 460 Z", 'fill="#090c0e"') +
      [416, 428, 440, 452].map(function (y) { return line("M 108 " + y + " L 150 " + (y - 2), "#7c8995", 1.6, 'opacity=".7"'); }).join("") +
      path("M 172 446 C 186 440 202 438 214 440 C 206 460 200 482 198 506 C 188 510 178 510 168 506 C 166 486 167 464 172 446 Z", 'fill="#090c0e"') +
      line("M 172 447 C 167 466 166 486 168 505", "#c5d0d9", 2.4, 'opacity=".8"');

    // Зазоры дверей, капота, бамперов: тёмная линия и светлая кромка рядом
    var gaps = ["M 580 290 C 550 322 540 390 546 460 C 548 496 552 518 554 534",
      "M 868 280 C 864 352 862 450 864 532",
      "M 1160 270 C 1166 320 1158 356 1128 384 C 1112 398 1098 408 1086 418",
      HOODCUT,
      "M 1392 342 C 1386 384 1362 416 1320 436",
      "M 250 372 C 240 388 234 400 230 416",
    ].map(function (d) {
      return line(d, "#080a0c", 3) + line(d, "#a9b6c1", 1, 'opacity=".35" transform="translate(2.4 .6)"');
    }).join("");
    // Сначала ниши колёс и днище
    return path("M 206 566 L 206 500 A 138 138 0 0 1 482 500 L 490 566 L 1044 566 L 1050 500 A 138 138 0 0 1 1326 500 L 1326 566 Z", 'fill="#06080a"') +
      cabin(false) + clipped("paint", paint) +
      path("M 1420 500 L 1492 486 L 1491 494 L 1420 508 Z", 'fill="#8d1a1d"') +
      gaps + handles() + atWheels(wheel());
  }

  // ── Над салоном: стойки, рамка окон, зеркало, фары, блик на стекле ──
  function glass() {
    var out = clipped("glass",
      path("M 590 286 C 642 242 698 202 758 179 L 890 162 L 806 284 Z", 'fill="url(#g-glare)"') +
      path("M 940 144 L 1010 144 L 940 284 L 890 284 Z M 1210 144 L 1256 154 L 1200 284 L 1184 284 Z", 'fill="#cfdbe5" opacity=".1"') +
      path("M 860 144 L 886 144 L 888 294 L 854 294 Z M 1164 154 L 1184 154 L 1194 294 L 1168 294 Z", 'fill="#090c0e"') +
      line("M 662 288 L 670 226", "#090c0e", 7) +
      line("M 758 182 C 816 163 900 156 990 157 C 1110 159 1238 173 1330 199", "#e9f1f7", 3, 'opacity=".28"'));
    out += path(GLASS, 'fill="none" stroke="#080a0c" stroke-width="7"') +
      line("M 590 289 C 800 285 1060 275 1306 264 C 1334 262 1354 254 1365 238", "url(#g-trim)", 3) +
      // Рейлинг
      path("M 806 137 C 800 130 812 124 828 123 C 940 112 1160 116 1330 143 C 1344 146 1350 152 1344 158 L 1330 154 C 1160 127 940 123 832 134 Z", 'fill="#0a0d0f"') +
      line("M 826 124.5 C 940 113.5 1160 117.5 1328 144", "#d3dde6", 2, 'opacity=".9"') +
      // Зеркало
      path("M 644 288 L 654 270 L 676 272 L 674 290 Z", 'fill="#0a0d0f"') +
      path("M 604 246 C 612 230 642 224 672 228 C 687 232 691 250 684 266 C 671 277 632 277 611 270 C 602 263 600 255 604 246 Z", 'fill="#252c32"') +
      path("M 606 246 C 615 232 642 226 671 230 C 682 234 685 241 685 249 C 658 242 630 244 606 253 Z", 'fill="#a5b2bd"') +
      line("M 612 264 C 633 271 658 271 680 264", "#0a0d0f", 3) +
      // Фара: стекло, линзы, ходовая полоса
      path(LAMP, 'fill="url(#g-lampglass)" stroke="#080a0c" stroke-width="3"') +
      clipped("lamp", [[146, 374], [172, 371], [197, 367]].map(function (p) {
        return '<rect x="' + (p[0] - 9) + '" y="' + (p[1] - 7) + '" width="19" height="14" rx="3" transform="rotate(-7 ' + p.join(" ") + ')" fill="#0a0d0f" stroke="#7c8995" stroke-width="1.5"/>' +
          '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="#c9d6e0"/><circle cx="' + (p[0] - 1) + '" cy="' + (p[1] - 1.5) + '" r="1.8" fill="#fff"/>';
      }).join("")) +
      line("M 127 367 C 146 357 194 351 258 346", "#f7fbff", 4.5) +
      // Фонарь
      path("M 1358 330 C 1400 323 1450 320 1490 324 C 1493 332 1494 340 1493 349 C 1452 346 1410 346 1374 349 C 1362 345 1358 338 1358 330 Z", 'fill="url(#g-tail)" stroke="#080a0c" stroke-width="2.5"') +
      line("M 1370 335 C 1410 330 1450 328 1488 331", "#ff7a70", 3);
    return out;
  }

  // ── Глубокий блеск: отражения ряда ламп ─────────────────
  function gloss() {
    // Тёмное становится глубже, светлое — резче
    var out = path("M 250 366 C 480 350 900 350 1060 346 C 1200 326 1380 330 1480 342 L 1480 420 C 1300 430 1120 420 1060 428 C 880 450 620 462 480 498 L 240 456 Z", 'fill="#07090b" opacity=".6" filter="url(#g-b10)"') +
      path("M 182 337 C 280 313 396 298 506 287 L 480 296 C 380 306 290 322 210 341 Z", 'fill="#fff" opacity=".95"') +
      line("M 736 160 C 804 141 900 135 990 136 C 1130 138 1286 152 1400 177", "url(#g-rim)", 5) +
      line("M 736 166 C 804 147 900 141 990 142 C 1130 144 1286 158 1400 183", "url(#g-rim)", 10, 'opacity=".5" filter="url(#g-b5)"') +
      line(SHOULDER, "url(#g-shoulder)", 5) + line(SHOULDER, "url(#g-shoulder)", 18, 'opacity=".55" filter="url(#g-b5)"');
    // Ряд ламп вдоль борта
    out += line(LAMPROW, "url(#g-shoulder)", 20, 'stroke-linecap="butt" stroke-dasharray="136 12" opacity=".34" filter="url(#g-b2)"') +
      line(LAMPROW, "url(#g-shoulder)", 4, 'stroke-linecap="butt" stroke-dasharray="136 12" opacity=".8" transform="translate(0 -8)"');
    out += line("M 500 519 C 660 483 880 477 1056 441", "#e8f0f6", 3, 'opacity=".7" filter="url(#g-b2)"') +
      // Крылья и углы
      line("M 250 392 C 296 366 370 360 430 376", "#fff", 7, 'opacity=".75" filter="url(#g-b5)"') +
      line("M 1096 384 C 1134 360 1210 352 1268 372", "#fff", 7, 'opacity=".6" filter="url(#g-b5)"') +
      line("M 1446 372 C 1458 404 1460 450 1452 486", "#dfe8ef", 7, 'opacity=".4" filter="url(#g-b5)"');
    return clipped("paint", out) + handles() +
      clipped("glass", path("M 700 206 C 860 150 1120 150 1340 206 L 1330 214 C 1120 166 870 168 716 212 Z", 'fill="#fff" opacity=".5"'));
  }

  // ── Керамика: вода собирается в капли, блик резче ───────
  function ceramic() {
    var rand = random(41);
    var out = path("M 176 342 C 290 312 410 296 512 286 L 440 300 C 350 312 270 330 200 350 Z", 'fill="#fff"') +
      line("M 470 341 C 640 337 780 337 900 336 C 1010 333 1090 319 1190 317 C 1290 315 1380 318 1440 323", "#fff", 4, 'opacity=".95"') +
      line(LAMPROW, "#a9d4ee", 30, 'opacity=".34" filter="url(#g-b5)"');
    for (var i = 0; i < 430; i++) {
      var x = 140 + rand() * 1330;
      var y = 290 + Math.pow(rand(), 1.15) * 236;
      if (x < 560) y = Math.max(y, 352 - (x - 140) * 0.14);
      var r = 1.8 + Math.pow(rand(), 3) * 6.4;
      out += '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(r) + '" ry="' + n(r * 1.12) + '" fill="url(#g-bead)"/>' +
        '<circle cx="' + n(x - r * 0.3) + '" cy="' + n(y - r * 0.4) + '" r="' + n(Math.max(0.8, r * 0.26)) + '" fill="#fff"/>';
    }
    return clipped("paint", out);
  }

  // ── Плёнка: капот, бампер, фара; кромка видна ───────────
  function film() {
    return clipped("body", path(FILM, 'fill="url(#g-film)"') +
      path("M 190 560 L 108 470 L 108 420 L 236 560 Z M 236 420 L 170 350 L 196 346 L 258 400 Z", 'fill="#fff" opacity=".22"') +
      line(FILM_EDGE, "#07090b", 4, 'opacity=".6" transform="translate(3 2)"') + line(FILM_EDGE, "#fff", 3)) +
      // Отогнутый уголок у лобового стекла
      path("M 448 291 C 434 298 424 306 420 315 C 432 312 452 306 470 296 C 462 291 455 290 448 291 Z", 'fill="#eef6fc" opacity=".95"');
  }

  // Передние стёкла светлее, задние почти глухие
  function tint() {
    return clipped("glass", '<rect x="580" y="140" width="290" height="160" fill="#0b0e11" opacity=".55"/><rect x="870" y="140" width="510" height="160" fill="url(#g-tint)"/>');
  }

  // ── Износ лака: матовая пелена с «паутинкой» и глубокие царапины ──
  function haze() {
    var rand = random(12);
    var out = '<rect x="90" y="120" width="1430" height="460" fill="url(#g-haze)"/>';
    [[330, 330, 90], [640, 400, 130], [830, 360, 110], [980, 420, 120], [1230, 360, 120], [1400, 400, 90], [1000, 145, 120]].forEach(function (c) {
      for (var i = 0; i < 80; i++) {
        var r = 6 + Math.sqrt(rand()) * c[2];
        var a = rand() * 6.28;
        var b = a + 0.12 + rand() * 0.42;
        out += line("M " + n(c[0] + Math.cos(a) * r) + " " + n(c[1] + Math.sin(a) * r * 0.7) + " A " + n(r) + " " + n(r * 0.7) + " 0 0 1 " +
          n(c[0] + Math.cos(b) * r) + " " + n(c[1] + Math.sin(b) * r * 0.7), "#e6edf2", 1, 'opacity="' + n(0.2 + rand() * 0.4) + '"');
      }
    });
    return clipped("paint", out);
  }
  function scratches() {
    var rand = random(5);
    var out = ["M 596 428 C 690 418 770 424 842 408", "M 618 441 C 690 434 740 436 800 428", "M 894 396 C 950 400 1000 388 1044 392", "M 1230 388 C 1290 402 1330 398 1378 410",
      "M 640 468 L 742 456", "M 910 428 C 960 424 990 428 1022 420", "M 300 356 C 330 366 372 366 410 360"].map(function (d, i) {
      return line(d, "#080a0c", 3.5, 'opacity=".6" transform="translate(0 1.8)"') + line(d, "#f2f5f7", i % 2 ? 1.6 : 2.4, 'opacity=".95"');
    }).join("");
    // Сколы на носу и капоте
    for (var i = 0; i < 46; i++) {
      var x = 118 + rand() * 210;
      var y = x < 170 ? 396 + rand() * 120 : 342 - (x - 170) * 0.13 + rand() * 12;
      out += '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(1 + rand() * 2.4) + '" ry="' + n(0.8 + rand() * 1.6) + '" fill="#e3e8ec"/>';
    }
    return clipped("paint", out);
  }

  // ── Грязь ───────────────────────────────────────────────
  // spot возвращает [x, y, радиус] очередной капли
  function specks(rand, count, color, spot) {
    var d = "";
    for (var i = 0; i < count; i++) {
      var p = spot(rand);
      var r = p[2];
      var half = "a" + n(r) + " " + n(r * 0.8) + " 0 1 0 ";
      d += "M" + n(p[0] - r) + " " + n(p[1]) + half + n(r * 2) + " 0" + half + n(-r * 2) + " 0";
    }
    return path(d, 'fill="' + color + '"');
  }
  // На кузове: налёт, шлейф от колёс, потёки, брызги
  function dirt() {
    var rand = random(9);
    var streaks = "";
    for (var i = 0; i < 90; i++) {
      streaks += "M" + n(250 + rand() * 1200) + " " + n(296 + rand() * 120) + "q" + n(rand() * 8 - 4) + " 20 " + n(rand() * 10 - 7) + " " + n(24 + rand() * 90);
    }
    var out = '<rect x="90" y="120" width="1430" height="460" fill="url(#g-salt)"/>' +
      '<rect x="90" y="280" width="1430" height="300" fill="url(#g-mud)" opacity=".72"/>' +
      '<rect x="90" y="280" width="1430" height="300" fill="url(#g-mud)" filter="url(#g-patch)"/>' +
      path("M 470 560 C 480 450 560 400 690 420 C 780 440 800 520 900 580 L 470 580 Z M 1310 560 C 1320 450 1380 390 1500 380 L 1500 580 L 1310 580 Z M 104 420 C 170 410 220 430 230 470 L 206 580 L 104 580 Z",
        'fill="#7a6d55" opacity=".7" filter="url(#g-b20)"') +
      line(streaks, "#b3a68a", 2, 'opacity=".24"') + line(streaks, "#4f4533", 1.2, 'opacity=".3" transform="translate(2 5)"') +
      // Комья и высохшие брызги глины
      '<rect x="90" y="400" width="1430" height="180" fill="#574a34" opacity=".85" filter="url(#g-clod)"/>';
    // Брызги за колёсами и на носу
    [[474, 500, 250, 1], [1316, 500, 170, 1], [224, 500, 110, -1]].forEach(function (c) {
      out += specks(rand, 330, "#5c503b", function (next) {
        var t = Math.pow(next(), 1.7);
        var a = next() * 1.75 - 1.35;
        return [c[0] + c[3] * Math.cos(a) * t * c[2], c[1] + Math.sin(a) * t * 170, 0.8 + Math.pow(next(), 4) * 6 * (1.2 - t)];
      });
    });
    return line("M 826 127 C 940 116 1160 120 1330 148", "#8f8674", 6, 'opacity=".5"') + clipped("paint", out + specks(rand, 520, "#b4a88f", function (next) {
      return [110 + next() * 1390, 572 - Math.pow(next(), 2) * 300, 0.7 + Math.pow(next(), 5) * 4.5];
    }));
  }
  function dust() {
    return clipped("glass", path(GLASS, 'fill="#b3ac9c" opacity=".34"') + path(GLASS, 'fill="#8f8674" opacity=".6" filter="url(#g-patch)"') +
      specks(random(23), 420, "#bdb5a2", function (next) { return [590 + next() * 770, 160 + next() * 125, 0.6 + Math.pow(next(), 6) * 2.6]; }));
  }
  // Колёса, арки и пороги
  function grime() {
    var arch = WHEELS.map(function (x) {
      return line("M " + (x - 124) + " 566 A 134 134 0 1 1 " + (x + 124) + " 566", "#6f634d", 12, 'stroke-linecap="butt" opacity=".55"');
    }).join("");
    return clipped("body", path("M 109 520 L 1502 496 L 1502 580 L 109 580 Z", 'fill="#7a6d55" opacity=".5" filter="url(#g-b10)"')) + arch +
      atWheels(circle(122, 'fill="url(#g-wheelmud)"') + specks(random(29), 190, "#4f4533", function (next) {
        var r = 30 + next() * 88;
        var a = next() * 6.28;
        return [WHEELS[0] + Math.cos(a) * r, WHEEL_Y + Math.sin(a) * r, 0.8 + Math.pow(next(), 4) * 4.5];
      }));
  }

  // Свет лампы, который проходит по кузову: полосу вырезает маска в CSS
  function sheen() { return path(BODY, 'fill="url(#g-sheen)"'); }

  // ── Сборка ──────────────────────────────────────────────
  // Порядок важен: следующий слой лежит поверх предыдущего
  var LAYERS = {
    base: base, interior: function () { return cabin(true); }, tint: tint, glass: glass, gloss: gloss,
    ceramic: ceramic, film: film, haze: haze, scratches: scratches, dirt: dirt, dust: dust, grime: grime, sheen: sheen,
  };
  var markup = {};

  function draw(names) {
    return Object.keys(LAYERS).filter(function (name) { return names.includes(name); }).map(function (name) {
      markup[name] = markup[name] || LAYERS[name]();
      return markup[name];
    }).join("");
  }

  /* Рисует машину в element. Каждая строка layers — отдельный слой: "dirt" или несколько
     рисунков вместе: "base glass". Классы слоя: layer и layer--первое-имя. */
  function mount(element, layers) {
    if (!document.getElementById("garage-defs")) {
      document.body.insertAdjacentHTML("afterbegin",
        '<svg id="garage-defs" width="0" height="0" style="position:absolute" aria-hidden="true">' + defs() + "</svg>");
    }
    element.innerHTML = layers.map(function (layer) {
      var names = layer.split(" ");
      return '<svg class="layer layer--' + names[0] + '" data-layers="' + layer + '" viewBox="' + VIEW + '" aria-hidden="true" focusable="false">' + draw(names) + "</svg>";
    }).join("");
  }

  /* Превращает рисунок в картинку нужной ширины: холст двигается и смешивается плавно,
     а размытия и шум в SVG браузер пересчитывал бы на каждом кадре. */
  function bitmap(layer, width) {
    var height = Math.round(width * 760 / 1600);
    var image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + VIEW +
      '" width="' + width + '" height="' + height + '">' + defs() + draw(layer.split(" ")) + "</svg>");
    return image.decode().then(function () {
      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(image, 0, 0, width, height);
      return canvas;
    });
  }
  function pixels(element) {
    return Math.min(2400, Math.round((element.offsetWidth || window.innerWidth) * Math.min(2, window.devicePixelRatio || 1)));
  }

  /* Заменяет слои машины в element картинками, по одному, чтобы страница не замирала. */
  function bake(element) {
    var width = pixels(element);
    return Array.from(element.querySelectorAll(".layer")).reduce(function (queue, old) {
      return queue.then(function () { return bitmap(old.dataset.layers, width); }).then(function (canvas) {
        canvas.className = old.className.baseVal === undefined ? old.className : old.className.baseVal;
        canvas.dataset.layers = old.dataset.layers;
        canvas.style.opacity = old.style.opacity;
        old.replaceWith(canvas);
      });
    }, Promise.resolve());
  }

  window.GarageCar = { mount: mount, bake: bake, bitmap: bitmap, pixels: pixels };
})();
