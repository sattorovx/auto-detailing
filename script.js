/* Сайт «Гараж»: сцена с лампами, экран-инструмент, «до и после».
   Машина — снимки из photos (photos.js), а пока их нет, рисунок (car.js).
   Цены и суммы считает Site, настройки вида отдаёт Look. */
(function () {
  "use strict";

  var settings = window.SETTINGS;
  var Site = window.Site;
  var Look = window.Look;
  var Photos = window.Photos;
  var texts = settings.texts;
  var messages = settings.messages;
  var $ = function (selector) { return document.querySelector(selector); };
  var DIRTY = "base glass haze scratches dirt dust grime";
  var CLEAN = "base interior glass gloss";

  function add(parent, tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return parent.appendChild(el);
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  // Доля пути от a до b с мягкими краями
  function ease(value, a, b) {
    var t = clamp((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function isSmall() { return window.innerWidth < 900; }
  function findService(id) { return settings.services.find(function (item) { return item.id === id; }); }

  // ── Фото или рисунок ────────────────────────────────────

  /* Каждый из трёх экранов показывает свою пару снимков. box получает класс has-photo;
     show кладёт картинки в кадр, place ставит кадр на место. Нет файлов — draw рисует машину. */
  function photoScreen(options) {
    var box = options.box;
    var turn = 0;
    var shown = "";
    var screen = { pair: null, update: update };

    function finish(pair) {
      screen.pair = pair;
      box.classList.remove("is-waiting");
      box.classList.toggle("has-photo", Boolean(pair));
      if (!pair) {
        shown = "";
        options.draw();
      }
      options.place();
    }
    function update() {
      var wanted = Look.get("photos") ? Look.get(options.key) : "";
      var mine = ++turn;
      if (!wanted) return finish(null);
      var pair = Photos.pair(wanted);
      box.style.setProperty("--shot-edge", (options.load && pair.video || pair).edge);
      box.style.setProperty("--shot-light", pair.light);
      if (wanted === shown) return;
      (options.load || Photos.loadPair)(wanted, isSmall()).then(function (files) {
        if (mine !== turn) return;
        if (files) {
          options.show(files);
          shown = wanted;
        }
        finish(files ? Photos.pair(wanted) : null);
        if (files && !files.wall) whenLoaded(function () { if (mine === turn) sharpen(options.images(), files); });
      });
    }
    return screen;
  }
  function photo(parent, className, url) {
    var image = add(parent, "img", className);
    image.alt = "";
    image.draggable = false;
    image.src = url;
    return image;
  }
  function whenLoaded(run) {
    if (document.readyState === "complete") run();
    else window.addEventListener("load", function () { setTimeout(run, 50); }, { once: true });
  }
  // Телефон начинает с версии 960, а если экран чётче, следом получает большую
  function sharpen(images, files) {
    images.forEach(function (image) {
      var name = image.src.includes("-clean") ? "-clean" : "-dirty";
      var need = image.offsetWidth * Math.min(2, window.devicePixelRatio || 1);
      if (!image.src.includes("-960.") || need < 1250) return;
      Photos.find(files.id + name).then(function (url) { if (url && image.isConnected) image.src = url; });
    });
  }

  // Какую часть ширины снимка занимает машина
  function carShare(pair) { return pair.car ? (pair.car[1] - pair.car[0]) / 100 : 0.83; }

  // ── Hero ────────────────────────────────────────────────

  var GROUND = 640;
  var LAMPS = 5;

  var stage = $(".stage");
  var world = $(".hero .world");
  var copy = $(".hero__copy");
  // reel — id пары с роликом, если в кадре она; video — сам ролик уже на экране; shown — прогресс, кадр которого виден
  var view = { progress: 0, reel: "", video: false, shown: null };

  var hero = $(".hero");
  var heroCar = $(".hero .car");
  var frame = $(".shot__frame");
  var heroMedia = $(".shot__frame .shot__media");
  var heroPair = $(".shot__pair");
  var lamps = [];
  for (var i = 0; i < LAMPS; i++) {
    var lamp = add($(".lamps"), "div", "lamp");
    lamp.style.left = (-60 + i * 344) / 16 + "%";
    add(lamp, "i", "lamp__cone");
    add(add(lamp, "i", "lamp__tube"), "i", "lamp__on");
    lamps.push(lamp);
  }

  // Спокойная версия: кадр разделён светом, слева «До», справа «После»
  var split = document.createElement("div");
  split.className = "split";
  split.setAttribute("aria-hidden", "true");
  stage.insertBefore(split, $(".hero__copy"));
  add(split, "span", "split__label split__label--before", texts.before);
  add(split, "span", "split__label split__label--after", texts.after);

  var CAR_RIGHT = 0.97; // где на компьютере кончается машина: доля ширины экрана, слева от неё текст

  var titleBox = $(".hero__text");
  var titleLines = titleBox.querySelectorAll(".hero__line");
  var heroPlace = $(".hero__place");

  // Подгоняем каждую строку отдельно, чтобы соседняя не меняла размер.
  function fitTitle() {
    var style = titleBox.style;
    titleLines.forEach(function (line) { line.style.fontSize = ""; });
    style.setProperty("--fit-p", 1);
    var width = stage.clientWidth;
    var edge = parseFloat(getComputedStyle(copy).paddingLeft) || 16;
    var room = Math.max(1, width - edge * 2);
    var sizes = Array.from(titleLines, function (line) {
      return parseFloat(getComputedStyle(line).fontSize) * Math.min(1, room / (line.getBoundingClientRect().width + 0.5));
    });
    var fitPlace = Math.min(1, room / (heroPlace.getBoundingClientRect().width + 0.5));
    titleLines.forEach(function (line, index) { line.style.fontSize = sizes[index] + "px"; });
    style.setProperty("--fit-p", fitPlace);
  }
  // Шрифт заголовка приходит позже страницы: ширина строк меняется, подгонка считается заново
  if (document.fonts) {
    document.fonts.ready.then(function () { measure(); });
    document.fonts.addEventListener("loadingdone", function () { measure(); });
  }

  // Размеры сцены. На компьютере машина справа от текста, на телефоне — между текстом и кнопками
  function measure() {
    fitTitle();
    var phone = isSmall();
    view.still = Site.reducedMotion();
    var size = Look.get("heroSize") / 100;
    var width = stage.clientWidth;
    var height = stage.clientHeight;
    view.phone = phone;
    view.width = width;
    view.box = { width: width, height: height };
    view.top = phone ? copy.offsetTop + titleBox.offsetTop + titleBox.offsetHeight + 8 : $(".bar").offsetHeight;
    view.bottom = phone ? copy.offsetTop + $(".hero__side").offsetTop - 8 : height;
    view.shiftX = Look.get("heroX") / 100 * width;
    view.shiftY = Look.get("heroY") / 100 * window.innerHeight;

    // Рисунок
    var zone = view.bottom - view.top;
    view.ground = phone ? view.bottom - 24 : height * 0.8;
    view.far = (phone ? Math.min(width / 1450, (zone - 24) / 700) : Math.min(width * 0.6 / 1400, (view.ground - view.top) / 654)) * size;
    // На телефоне камера стоит близко и ведёт вдоль машины, в конце отъезжает
    view.near = phone ? Math.max(view.far, Math.min((zone - 32) / 670, width / 640) * size) : view.far;
    world.style.width = 1600 * view.near + "px";

    // Кадр снимка или ролика
    view.pair = Photos.pair(view.reel || Look.get("heroPhoto"));
    view.car = (view.reel ? view.pair.video : view.pair).car;
    var share = view.car ? (view.car[1] - view.car[0]) / 100 : 0.83;
    if (view.reel) {
      // Ролик закрывает экран по ширине и стоит неподвижно: размер машины в нём не меняется
      var compact = phone && width > height && height <= 560;
      var available = compact ? Math.min(width * 0.96 / share, Math.max(240, zone * 4)) : width * 0.96 / share;
      view.frameFar = view.frameNear = (phone ? available : Math.max(width, Math.min(height * 16 / 9, width * 1.1))) * size;
      // Целые пиксели: браузер не размывает кадр дробным сдвигом
      view.frameFar = view.frameNear = Math.ceil(view.frameNear / 16) * 16;
    } else {
      view.frameFar = (phone ? width * 0.96 / share : Math.min(width * 0.6 / share, zone * 0.98 * 16 / 9)) * size;
      view.frameNear = phone ? Math.max(view.frameFar, Math.min(width / 0.38, zone / 0.62 * 16 / 9) * size) : view.frameFar;
      // Крупный план не отъезжает: целой машины на нём нет
      if (phone && !view.car) view.frameFar = view.frameNear;
      // Спокойной версии некуда отъезжать: кадр сразу стоит целиком
      if (view.still) view.frameNear = view.frameFar;
    }
    frame.style.width = view.frameNear + "px";
    frame.classList.toggle("is-reel", Boolean(view.reel));
    view.reelPlaced = false;
    render(view.progress);
  }

  function usesFrame() { return hero.classList.contains("has-photo"); }

  // Граница «до | после» проходит посередине машины: в процентах кадра или рисунка
  function seam() {
    if (!usesFrame()) return 50;
    return view.car ? (view.car[0] + view.car[1]) / 2 : 50;
  }

  // Ломаная по точкам [x, y]; back — наоборот, от y к x. За краями держится крайнее значение
  function along(points, value, back) {
    var from = back ? 1 : 0;
    var i = 1;
    while (i < points.length - 1 && value > points[i][from]) i++;
    var a = points[i - 1];
    var b = points[i];
    return a[1 - from] + (b[1 - from] - a[1 - from]) * clamp((value - a[from]) / (b[from] - a[from]), 0, 1);
  }

  /* Где линия очистки (проценты кадра) при каждом прогрессе. В ролике она почти всю
     прокрутку идёт по самой машине: до неё и после неё смотреть не на что. */
  var PHOTO_PATH = [[0.05, -10], [0.92, 110]];
  var REEL_PATH = [[0, -12], [0.1, 15], [0.84, 84], [0.95, 110]];
  /* На телефоне без разгона и паузы: первое движение пальца сразу ставит воду к бамперу,
     за последними каплями машина становится чёткой, и страница едет дальше. */
  var REEL_PATH_PHONE = [[0, -12], [0.03, 17], [0.87, 81], [0.98, 88], [1, 110]];
  function reelPath() { return view.phone ? REEL_PATH_PHONE : REEL_PATH; }

  /* Линия в самом ролике движется неравномерно, поэтому её место задаёт прокрутка,
     а из video.line находится момент, когда линия в кадре стоит там же. */
  function filmTime(points, p) {
    return along(points, along(reelPath(), p), true);
  }

  function render(p) {
    view.progress = p;
    if (Site.reducedMotion() !== view.still) return measure();
    var wipe = renderWipe();
    if (usesFrame()) {
      // У ролика меняется только время, геометрию пересчитывает measure().
      if (!view.reel || view.still || !view.reelPlaced) renderFrame(p, wipe);
      view.reelPlaced = Boolean(view.reel);
    }
    else renderDrawing(p, wipe);
  }

  /* Линия и процент. С роликом процент идёт за кадром, который уже на экране, а не за прокруткой.
     Линию на снимках под роликом не двигаем: их не видно. */
  function renderWipe() {
    var p = view.video && view.shown !== null ? view.shown : view.progress;
    var wipe = view.still ? seam() : along(view.reel ? reelPath() : PHOTO_PATH, p);
    var ready = view.still ? 100 : view.reel ? (wipe - view.car[0]) / (view.car[1] - view.car[0]) * 100 : (wipe + 10) / 1.2;
    var text = Math.round(clamp(ready, 0, 100)) + "%";
    if (text !== view.ready) {
      $(".ready__value").textContent = view.ready = text;
      // Пока машина грязная, счётчик подсказывает, что её отмывает прокрутка
      $(".ready").classList.toggle("is-start", text === "0%");
    }
    if (!view.video) heroMedia.style.setProperty("--wipe", wipe + "%");
    else {
      // Последние капли ушли с машины (линия ≈ 81% кадра): чёткий кадр проявляется и к концу ролика стоит целиком
      heroMedia.style.setProperty("--sharp-o", clamp((wipe - 81) / 6, 0, 1));
    }
    return wipe;
  }

  function renderFrame(p, wipe) {
    var at = view.reel ? placeReel() : placePhoto(p);
    at.left += view.shiftX;
    at.top += view.shiftY;
    var move = "translate3d(" + at.left + "px," + at.top + "px,0) scale(" + at.width / view.frameNear + ")";
    if (move !== frame.style.transform) frame.style.transform = move;
    if (!view.reel) Photos.fade(frame, at, view.box);
    // Ролик не достаёт до низа экрана: пол уходит в цвет сцены
    else frame.classList.toggle("has-floor", view.phone || at.top + at.height < view.box.height);
    placeSplit(at.left + at.width * wipe / 100);
  }

  function placeReel() {
    var width = view.frameNear;
    var height = width * 9 / 16;
    var car = view.car;
    return {
      width: width, height: height,
      left: Math.round(view.phone ? view.width / 2 - width * (car[0] + car[1]) / 200 : view.width * (view.width < 1100 ? 1 : CAR_RIGHT) - width * car[1] / 100),
      // Машина занимает в кадре от 33 до 71 % высоты
      top: Math.round(view.phone ? (view.top + view.bottom) / 2 - height * 0.52 : Math.min(0, view.box.height * 0.56 - height * 0.52)),
    };
  }

  function placePhoto(p) {
    var focus = view.pair.focus[view.phone ? "phone" : "desktop"];
    var y = (view.top + view.bottom) / 2;
    if (!view.phone) {
      var right = view.car ? view.car[1] : 100;
      return Photos.place(view.frameNear, [right, focus[1]], view.width * (view.car ? CAR_RIGHT : 1), y, view.box);
    }
    var back = ease(p, 0.84, 1);
    var width = view.frameNear + (view.frameFar - view.frameNear) * back;
    // Камера ведёт вдоль машины вслед за светом, к концу встаёт на focus
    var reach = Math.max(0, 42 - view.width / view.frameNear * 50);
    var pan = focus[0] + (ease(p, 0.12, 0.82) * 2 - 1) * reach;
    return Photos.place(width, [pan + (focus[0] - pan) * back, focus[1]], view.width / 2, y, view.box);
  }

  function renderDrawing(p, wipe) {
    // Камера
    var back = ease(p, 0.84, 1);
    var scale = view.near + (view.far - view.near) * back;
    var centered = view.phone ? (view.width - 1608 * scale) / 2 : view.width * CAR_RIGHT - 1502 * scale;
    var left = centered;
    var ground = view.ground;
    if (view.phone) {
      var first = view.width * 0.03 - 104 * view.near;
      var last = view.width * 0.97 - 1502 * view.near;
      // Отъехав, машина встаёт посередине между шапкой и заголовком
      ground -= Math.max(0, (view.ground - view.top - 700 * view.far) / 2 - 24) * back;
      left = (first + (last - first) * ease(p, 0.12, 0.82)) * (1 - back) + centered * back;
    }
    left += view.shiftX;
    ground += view.shiftY;
    world.style.transform = "translate3d(" + left + "px," + (ground - GROUND * scale) + "px,0) scale(" + scale / view.near + ")";

    // Лампы зажигаются по одной, их полоса проходит по кузову
    stage.style.setProperty("--ground", ground + "px");
    var lit = 0;
    lamps.forEach(function (el, index) {
      // В спокойной версии горят лампы над «После»
      var on = view.still ? ease((84 + index * 344) / 16, wipe - 8, wipe + 8) : ease(wipe, index * 20 - 8, index * 20 + 6);
      el.querySelector(".lamp__on").style.opacity = on;
      el.querySelector(".lamp__cone").style.opacity = on / 2;
      lit += on / LAMPS;
    });
    $(".room__light").style.opacity = lit;
    $(".mirror").style.opacity = 0.1 + 0.16 * lit;
    paintWipe(wipe);

    placeSplit(left + 1600 * scale * wipe / 100);
  }

  /* Мойка: слева от света чистая машина, справа грязная, между ними полоса лампы.
     В спокойной версии наоборот: слева «до», справа «после». wipe — место света в процентах ширины рисунка. */
  var film = null;
  function paintWipe(wipe) {
    var key = wipe + (view.still ? "still" : "");
    if (!film || film.key === key) return;
    film.key = key;
    var width = film.canvas.width;
    var height = film.canvas.height;
    var context = film.canvas.getContext("2d");
    var brush = film.brush.getContext("2d");
    // Кладёт картинку через мягкую маску: points — [место в процентах, непрозрачность]
    function lay(image, points) {
      var from = width * points[0][0] / 100;
      var length = width * (points[points.length - 1][0] - points[0][0]) / 100;
      var mask = brush.createLinearGradient(from, 0, from + length, 0);
      points.forEach(function (point) { mask.addColorStop(clamp((width * point[0] / 100 - from) / length, 0, 1), "rgba(0,0,0," + point[1] + ")"); });
      brush.globalCompositeOperation = "copy";
      brush.drawImage(image, 0, 0);
      brush.globalCompositeOperation = "destination-in";
      brush.fillStyle = mask;
      brush.fillRect(0, 0, width, height);
      context.drawImage(film.brush, 0, 0);
    }
    context.clearRect(0, 0, width, height);
    if (view.still) {
      context.drawImage(film.dirty, 0, 0);
      lay(film.clean, [[wipe - 0.4, 0], [wipe + 0.4, 1]]);
      lay(film.sheen, [[wipe - 4, 0], [wipe - 0.5, 1], [wipe + 0.5, 1], [wipe + 4, 0]]);
      return;
    }
    if (wipe <= -10) {
      context.drawImage(film.dirty, 0, 0);
      return;
    }
    context.drawImage(film.clean, 0, 0);
    if (wipe >= 110) return;
    lay(film.dirty, [[wipe - 4, 0], [wipe + 3, 1]]);
    lay(film.sheen, [[wipe - 9, 0], [wipe - 1, 1], [wipe + 1, 1], [wipe + 5, 0]]);
  }
  function loadFilm() {
    var width = window.GarageCar.pixels(heroCar);
    return Promise.all([DIRTY, CLEAN, "sheen"].map(function (layer) { return window.GarageCar.bitmap(layer, width); })).then(function (images) {
      film = { dirty: images[0], clean: images[1], sheen: images[2], canvas: document.createElement("canvas"), brush: document.createElement("canvas") };
      [film.canvas, film.brush].forEach(function (canvas) {
        canvas.width = images[0].width;
        canvas.height = images[0].height;
      });
      film.canvas.className = "layer";
      render(view.progress);
      heroCar.replaceChildren(film.canvas);
    });
  }

  // Граница и подписи «До» и «После» спокойной версии
  function placeSplit(x) {
    if (!view.still) return;
    var top = view.top + 8;
    split.style.left = x + "px";
    split.style.top = top + "px";
    split.style.height = view.bottom - (view.phone ? 4 : 32) - top + "px";
  }

  // Рисунок первого экрана готовится, только когда он нужен
  var drawn = { hero: false, tool: false, compare: false };
  function drawHero() {
    if (!drawn.hero) {
      drawn.hero = true;
      // Сразу виден рисунок первого кадра, следом его сменяет холст, на котором идёт мойка
      window.GarageCar.mount(heroCar, [DIRTY, CLEAN]);
      window.GarageCar.mount($(".mirror"), ["base glass"]);
      whenLoaded(function () {
        bakeLater(loadFilm);
        bakeLater(function () { return window.GarageCar.bake($(".mirror")); });
      });
    }
  }

  // Рисунки становятся картинками под размер экрана по одному, чтобы страница не замирала
  var baking = Promise.resolve();
  function bakeLater(run) { baking = baking.then(run); }

  var heroShot = photoScreen({
    box: hero,
    key: "heroPhoto",
    load: Photos.loadHero,
    images: function () { return Array.from(heroPair.querySelectorAll("img")); },
    show: function (files) {
      heroPair.replaceChildren();
      photo(heroPair, "shot__dirty", files.dirty);
      photo(heroPair, "shot__clean", files.clean);
      add(heroPair, "i", "shot__beam");
      heroMedia.querySelectorAll(".shot__wall, .shot__sharp").forEach(function (el) { el.remove(); });
      view.reel = files.wall ? files.id : "";
      if (view.reel) photo(heroMedia, "shot__wall", files.wall);
      // Поверх ролика за полосой воды проявляется чёткий последний кадр: машина в нём стоит так же
      if (view.reel) {
        var sharp = photo(heroMedia, "shot__sharp", "media/" + files.id + "-sharp" + (isSmall() ? "-960" : "") + ".webp");
        sharp.onerror = function () { sharp.remove(); };
      }
    },
    draw: function () {
      view.reel = "";
      drawHero();
    },
    place: function () {
      measure();
      if (reelAllowed) syncVideo();
      else allowReel();
    },
  });

  // Ролик заменяет собой первый и последний кадр: они из него же, поэтому подмены не видно
  var reelAllowed = false;
  function syncVideo() {
    var pair = heroShot.pair;
    var fits = reelAllowed && pair && view.reel === pair.id && Look.get("photos") && Look.get("heroPhoto") === pair.id;
    var points = fits && pair.video.line.map(function (x, i, line) { return [i / (line.length - 1), x]; });
    scene.setVideo(fits ? {
      // Телефону хватает кадра 960: файл легче вдвое
      src: "media/" + pair.id + (isSmall() ? "-960" : "") + ".mp4",
      holder: heroMedia,
      at: function (p) { return filmTime(points, p); },
      early: true,
      // Мойка ещё не началась или первый экран уже пролистан: замены не видно
      canSwap: function (p) { return p <= 0.01 || hero.getBoundingClientRect().bottom <= 0; },
      onShow: function (p) {
        view.shown = p;
        if (view.video) renderWipe();
      },
    } : null);
  }

  /* Ролик загружается сразу за снимками первого экрана, чтобы успеть до начала прокрутки.
     При экономии трафика и медленной сети не загружается совсем: прокрутка
     открывает последний кадр поверх первого. */
  function allowReel() {
    var network = navigator.connection || {};
    if (network.saveData || /2g|3g/.test(network.effectiveType || "")) return;
    reelAllowed = true;
    syncVideo();
  }

  function switchFilm(on) {
    view.video = on;
    if (!on) view.shown = null;
    measure();
  }

  if (Look.get("photos")) hero.classList.add("is-waiting");
  function sceneLength() { return Look.get(isSmall() ? "scrollLengthPhone" : "scrollLength"); }
  measure();
  var scene = Site.heroScene({
    section: hero,
    stage: stage,
    length: sceneLength(),
    onProgress: function (p) {
      if (hero.classList.contains("has-video") !== view.video) switchFilm(!view.video);
      render(p);
    },
  });
  measure();
  heroShot.update();

  // В режиме уменьшения движения запуск анимаций остаётся выбором посетителя.
  var motionButton = add($(".hero__side"), "button", "motion-enable", "Включить анимации");
  motionButton.type = "button";
  var mobileScreen = matchMedia("(max-width: 899px)");
  function updateMotionControl() {
    motionButton.hidden = !Site.reducedMotion() || !Look.get("motion");
  }
  motionButton.addEventListener("click", function () {
    motionButton.hidden = true;
    Site.previewMotion(true);
    measure();
    syncVideo();
  });
  mobileScreen.addEventListener("change", function () { scene.setLength(sceneLength()); });
  Site.onMotion(updateMotionControl);
  updateMotionControl();
  var sceneSize = new ResizeObserver(measure);
  [stage, copy, titleBox, $(".hero__side")].forEach(function (el) { sceneSize.observe(el); });

  // ── Шапка закреплена: её высота — в --bar-h, после начала прокрутки у неё тёмный фон ──
  var bar = $(".bar");
  function barHeight() { document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px"); }
  new ResizeObserver(barHeight).observe(bar);
  barHeight();
  // Над первым экраном шапка прозрачная, как была; когда он уходит, у неё появляется фон
  var heroSection = $(".hero");
  function barState() { bar.classList.toggle("is-scrolled", heroSection.getBoundingClientRect().bottom < window.innerHeight * 0.5); }
  window.addEventListener("scroll", barState, { passive: true });
  barState();

  // ── Кнопка мессенджера: каждые 7 секунд на 2 секунды иконка Telegram меняется на MAX ──
  var messengerButton = $(".messenger-button");
  if (messengerButton) {
    // На телефоне у первого экрана есть своя кнопка «Написать»: круглая появляется, когда он ушёл (mobile.css)
    new IntersectionObserver(function (entries) {
      messengerButton.classList.toggle("is-early", entries[entries.length - 1].isIntersecting);
    }, { rootMargin: "-50% 0px 0px" }).observe(heroSection);
    setInterval(function () {
      if (Site.reducedMotion() || document.hidden) return;
      messengerButton.classList.add("is-max");
      setTimeout(function () { messengerButton.classList.remove("is-max"); }, 2000);
    }, 7000);
  }

  // ── Меню в шапке на телефоне ────────────────────────────

  var toggle = $(".bar__toggle");
  var panel = $(".bar__panel");
  function setMenu(open) {
    panel.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open);
  }
  toggle.addEventListener("click", function () { setMenu(!panel.classList.contains("is-open")); });
  document.addEventListener("click", function (event) {
    // Окно, открытое из меню, вернёт фокус на свою кнопку: меню под ним не закрываем
    if (toggle.contains(event.target) || event.target.closest("dialog")) return;
    if (!panel.contains(event.target) || event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !panel.classList.contains("is-open") || $("dialog[open]")) return;
    setMenu(false);
    toggle.focus();
  });

  // ── Экран-инструмент ────────────────────────────────────

  var chosen = new Set();
  var rows = {};
  var cards = {};

  settings.classes.forEach(function (item) {
    var label = add($(".classes"), "label");
    var input = add(label, "input");
    input.type = "radio";
    input.name = "class";
    input.value = item.id;
    input.checked = item.id === Site.getClass();
    var face = add(label, "span");
    // Снимок класса, тот же, что в расчёте: грузится после первого экрана, нет файла — остаётся одно название
    var pic = add(face, "img", "classes__pic");
    pic.alt = "";
    pic.width = 480;
    pic.height = 320;
    pic.addEventListener("error", function () { pic.remove(); });
    whenLoaded(function () { pic.src = "photos/quiz-" + item.id + ".webp"; });
    face.append(item.label);
    input.addEventListener("change", function () { Site.setClass(item.id); });
  });

  // Телефон: на экране один список — услуги или готовые сборки. Прячет второй mobile.css
  var tool = $(".tool");
  var tabs = Array.from(document.querySelectorAll(".tool__tabs button"));
  $(".tool__tabs").setAttribute("aria-label", messages.tabsLabel);
  function showTab(name) {
    tool.dataset.tab = name;
    tabs.forEach(function (tab) { tab.setAttribute("aria-pressed", String(tab.dataset.tab === name)); });
  }
  tabs.forEach(function (tab) { tab.addEventListener("click", function () { showTab(tab.dataset.tab); }); });
  showTab("services");

  function appendSaving(parent, percent) {
    var parts = texts.saving.split("{percent}%");
    parent.append(parts[0]);
    add(parent, "strong", "package__percent", percent + "%");
    parent.append(parts[1] || "");
  }

  settings.packages.forEach(function (item) {
    var card = add($(".packages"), "button", "package");
    card.type = "button";
    card.dataset.package = item.id;
    add(card, "span", "package__name", item.name + " ");
    cards[item.id] = { el: card, price: add(card, "b", "package__price") };
    add(card, "span", "package__contents", " " + item.contents + " ");
    appendSaving(add(card, "span", "package__saving"), item.saving);
    card.addEventListener("click", function () {
      // Нажатие на активную сборку снимает её, добавки остаются
      if (card.getAttribute("aria-pressed") === "true") item.includes.forEach(function (id) { chosen.delete(id); });
      else chosen = new Set(item.includes);
      refresh();
    });
  });

  settings.services.forEach(function (item) {
    var row = add($(".services"), "li", "service");
    row.dataset.id = item.id;
    var label = add(row, "label");
    var input = add(label, "input");
    input.type = "checkbox";
    input.value = item.id;
    add(label, "i", "service__mark").innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg>';
    add(label, "span", "service__name", item.name + " ");
    rows[item.id] = { el: row, input: input, price: add(label, "span", "service__price") };
    add(label, "span", "service__terms", " " + item.duration + (item.warranty ? ", гарантия " + item.warranty : ""));
    input.addEventListener("change", function () {
      if (input.checked) chosen.add(item.id);
      else chosen.delete(item.id);
      refresh();
    });
  });

  function absorbedText() { return chosen.has("ceramic") ? texts.absorbedCeramic : texts.absorbedRestore; }

  // Что видно на машине при таком наборе услуг: непрозрачность слоёв
  var car = $(".tool .car");
  function paintCar() {
    var has = function (id) { return chosen.has(id); };
    var worked = has("polish") || has("restore") || has("ceramic");
    paintPhoto(has, worked);
    if (!drawn.tool) return;
    var look = {
      interior: has("interior"),
      tint: has("tint"),
      gloss: has("restore") || has("ceramic") ? 1 : has("polish") ? 0.78 : has("wash") ? 0.2 : 0,
      ceramic: has("ceramic"),
      film: has("film"),
      haze: worked ? 0 : 1,
      scratches: has("restore") ? 0 : has("ceramic") ? 0.25 : has("polish") ? 0.45 : 1,
      dirt: has("wash") || worked ? 0 : 1,
      dust: has("wash") || has("interior") || has("tint") ? 0 : worked ? 0.4 : 1,
      // Перед работой с лаком кузов моют, но диски и арки до блеска доводит только мойка
      grime: has("wash") ? 0 : worked ? 0.42 : 1,
    };
    Object.keys(look).forEach(function (name) {
      car.querySelector(".layer--" + name).style.opacity = Number(look[name]);
    });
    car.classList.toggle("has-film", has("film"));
  }

  /* На снимке: --level — общая чистота, капот, салон и стёкла открываются отдельно.
     Точки — в parts пары; не видно детали — прибавляем общей чистоты. */
  var toolBox = $(".tool__car");
  var toolFrame = $(".tool__frame");
  var toolMedia = $(".tool__frame .shot__media");
  function paintPhoto(has, worked) {
    var clean = toolMedia.querySelector(".tool__clean");
    if (!toolShot.pair || !clean) return;
    var level = has("restore") || has("ceramic") ? 1 : has("polish") ? 0.82 : has("wash") ? 0.6 : 0;
    ["film", "interior", "tint"].forEach(function (id) {
      var point = toolShot.pair.parts[id];
      if (point) clean.style.setProperty("--" + id + "-at", point[0] + "% " + point[1] + "%");
      else if (has(id)) level = Math.max(level, 0.35);
      clean.style.setProperty("--" + id, point && has(id) ? 1 : 0);
    });
    clean.style.setProperty("--level", level);
    showWork();
  }

  // Снимок работы: последняя отмеченная услуга, у которой есть файл
  var work = $(".work");
  var workShown = "";
  function showWork() {
    var wanted = Look.get("workPhotos") && toolShot.pair ? Array.from(chosen).reverse() : [];
    Promise.all(wanted.map(function (id) { return Photos.find("service-" + id, true); })).then(function (urls) {
      var now = Array.from(chosen).reverse();
      if (wanted.length && wanted.join() !== now.join()) return; // выбор уже другой
      var index = urls.findIndex(Boolean);
      var id = index < 0 || !Look.get("workPhotos") ? "" : wanted[index];
      work.classList.toggle("is-shown", Boolean(id));
      if (id !== workShown) {
        workShown = id;
        if (id) {
          var box = $(".work__photo");
          while (box.childElementCount > 1) box.firstElementChild.remove();
          photo(box, "", urls[index]);
          $(".work__name").textContent = findService(id).name;
        }
      }
      placeTool();
    });
  }

  // Машина видна целиком; со снимком работы она поднимается, на телефоне сдвигается влево
  function placeTool() {
    if (!toolShot.pair) return;
    var box = { width: toolBox.clientWidth, height: toolBox.clientHeight };
    var shown = work.classList.contains("is-shown");
    var free = box.width * (shown && isSmall() ? 0.68 : 1);
    var width = Math.min(free * (isSmall() ? 0.98 : 0.96) / carShare(toolShot.pair), isSmall() ? box.height * 2.6 : Infinity) * Look.get("servicesSize") / 100;
    var focus = toolShot.pair.focus[isSmall() ? "phone" : "desktop"];
    var middle = box.height * (shown && !isSmall() ? 0.34 : 0.5);
    var at = Photos.place(width, focus, free / 2, middle, box);
    toolFrame.style.transform = "translate(" + at.left + "px," + at.top + "px) scale(" + width / box.width + ")";
    Photos.fade(toolFrame, at, { width: free, height: box.height });
  }

  var toolShot = photoScreen({
    box: toolBox,
    key: "servicesPhoto",
    images: function () { return Array.from(toolMedia.querySelectorAll("img")); },
    show: function (files) {
      toolMedia.replaceChildren();
      photo(toolMedia, "tool__dirty", files.dirty);
      photo(toolMedia, "tool__clean", files.clean);
      add(toolMedia, "i", "shot__beam").style.opacity = 0;
    },
    draw: function () {
      if (!drawn.tool) {
        drawn.tool = true;
        window.GarageCar.mount(car, ["base", "interior", "tint", "glass", "gloss", "ceramic", "film", "haze", "scratches", "dirt", "dust", "grime", "sheen"]);
        whenLoaded(function () { bakeLater(function () { return window.GarageCar.bake(car); }); });
      }
    },
    place: function () {
      // Новый снимок сразу стоит на месте, плавно он двигается только при выборе услуг
      toolFrame.style.transition = "none";
      paintCar();
      placeTool();
      toolFrame.getBoundingClientRect();
      toolFrame.style.transition = "";
    },
  });
  new ResizeObserver(placeTool).observe(toolBox);

  // Свет пробегает по кузову, когда машина меняется
  function sweep() {
    if (Site.reducedMotion()) return;
    var timing = { duration: 900, easing: "cubic-bezier(0.3, 0, 0.2, 1)" };
    if (toolShot.pair) {
      toolMedia.querySelector(".shot__beam").animate([{ left: "-10%", opacity: toolShot.pair.light }, { left: "110%", opacity: toolShot.pair.light }], timing);
      return;
    }
    if (!drawn.tool) return;
    car.querySelector(".layer--sheen").animate(
      [{ "--sweep": "-20%", opacity: 1 }, { "--sweep": "120%", opacity: 1 }],
      timing
    );
  }

  /* Цифры суммы перелистываются. Считаем места справа: единицы остаются единицами. */
  var value = $(".total__value");
  var lastLength = 0;
  function showSum(text) {
    if (text.length !== lastLength) {
      value.replaceChildren();
      text.split("").forEach(function (symbol) {
        var digit = /\d/.test(symbol);
        var cell = add(value, "span", digit ? "digit" : "", digit ? "" : symbol);
        if (digit) add(cell, "i", "", "0\n1\n2\n3\n4\n5\n6\n7\n8\n9");
      });
      lastLength = text.length;
      value.getBoundingClientRect();
    }
    text.split("").forEach(function (symbol, index) {
      if (/\d/.test(symbol)) value.children[index].firstChild.style.transform = "translateY(" + -symbol * 10 + "%)";
    });
  }

  function classLabel() {
    return settings.classes.find(function (item) { return item.id === Site.getClass(); }).label;
  }

  // Строки заявки: [название, значение, класс]
  function requestLines(set) {
    var classId = Site.getClass();
    var lines = [];
    if (set.packageId) {
      var item = settings.packages.find(function (entry) { return entry.id === set.packageId; });
      lines.push(["Пакет «" + item.name + "»", Site.formatPrice(item.prices[classId])]);
    }
    (set.packageId ? set.extras : set.counted).forEach(function (id) {
      lines.push([findService(id).name, Site.formatPrice(Site.price("service", id, classId))]);
    });
    set.absorbed.forEach(function (id) { lines.push([findService(id).name, absorbedText()]); });
    lines.push([texts.requestTotal, Site.fromPrice(set.total), "message__total"]);
    lines.push([texts.requestPhone, texts.requestPhoneValue, "message__phone"]);
    return lines;
  }

  var knownLines = [];
  function writeRequest(set) {
    var box = $(".message");
    if (!box) return; // пример заявки убран со страницы
    box.replaceChildren();
    if (!chosen.size) {
      knownLines = [];
      add(box, "p", "message__empty", texts.requestEmpty);
      return;
    }
    add(box, "p", "message__head", texts.requestHead + " ");
    add(box, "p", "message__class", classLabel() + " ");
    var list = add(box, "dl");
    var keys = [];
    requestLines(set).forEach(function (line) {
      var row = add(list, "div", line[2]);
      add(row, "dt", "", line[0] + " ");
      add(row, "dd", "", line[1] + " ");
      var key = line[0] + line[1];
      keys.push(key);
      if (!knownLines.includes(key)) row.classList.add("is-new");
    });
    knownLines = keys;
    add(box, "p", "message__time", texts.requestTime);
  }

  function refresh() {
    var classId = Site.getClass();
    var ids = Array.from(chosen);
    var set = Site.quote(ids, classId);

    // Класс могли сменить в расчёте: переключатель здесь показывает тот же
    document.querySelectorAll(".classes input").forEach(function (input) { input.checked = input.value === classId; });
    settings.packages.forEach(function (item) {
      cards[item.id].price.textContent = Site.fromPrice(item.prices[classId]);
      cards[item.id].el.setAttribute("aria-pressed", String(set.packageId === item.id));
    });
    settings.services.forEach(function (item) {
      var absorbed = set.absorbed.includes(item.id);
      rows[item.id].input.checked = chosen.has(item.id);
      rows[item.id].el.classList.toggle("is-absorbed", absorbed);
      rows[item.id].price.textContent = absorbed ? absorbedText() : Site.fromPrice(Site.price("service", item.id, classId));
    });

    var note = $(".total__note");
    if (set.packageId) {
      var pack = settings.packages.find(function (item) { return item.id === set.packageId; });
      note.textContent = "Пакет «" + pack.name + "»";
      if (set.extras.length) {
        note.append(" и " + set.extras.map(function (id) { return findService(id).short; }).join(", "));
      } else {
        note.append(", ");
        appendSaving(note, pack.saving);
      }
    } else note.textContent = ids.length ? texts.totalServices : texts.totalEmptyText;
    $(".total").classList.toggle("is-empty", !ids.length);
    $("[data-total]").textContent = ids.length ? Site.fromPrice(set.total) : texts.totalEmpty;
    if (ids.length) showSum(Site.fromPrice(set.total));
    else {
      value.textContent = texts.totalEmpty;
      lastLength = 0;
    }

    writeRequest(set);
    paintCar();
  }

  $(".services").addEventListener("change", sweep);
  $(".packages").addEventListener("click", sweep);
  $(".total .origin-button").addEventListener("click", function () {
    Site.openQuote(chosen.size ? { serviceIds: Array.from(chosen), startAt: "contact" } : undefined);
  });

  // ── До и после ──────────────────────────────────────────

  Site.compare({ root: $(".compare__scene"), value: 50 });

  var compareBox = $(".compare");
  var compareScene = $(".compare__scene");
  var compareFrames = Array.from(document.querySelectorAll(".compare__frame"));

  function placeCompare() {
    if (!compareShot.pair) return;
    var box = { width: compareScene.clientWidth, height: compareScene.clientHeight };
    var width = Math.max(box.width, box.height * 16 / 9) * Look.get("compareSize") / 100;
    var focus = compareShot.pair.focus[isSmall() ? "phone" : "desktop"];
    var at = Photos.place(width, focus, box.width / 2, box.height / 2, box, true);
    at.left += Look.get("compareX") / 100 * box.width;
    at.top += Look.get("compareY") / 100 * box.height;
    compareFrames.forEach(function (el) {
      el.style.width = width + "px";
      el.style.transform = "translate(" + at.left + "px," + at.top + "px)";
      Photos.fade(el, at, box);
    });
  }

  var compareShot = photoScreen({
    box: compareBox,
    key: "comparePhoto",
    images: function () { return Array.from(compareBox.querySelectorAll("img")); },
    show: function (files) {
      [files.dirty, files.clean].forEach(function (url, index) {
        var media = compareFrames[index].firstElementChild;
        media.replaceChildren();
        photo(media, "", url);
      });
    },
    draw: function () {
      if (drawn.compare) return;
      drawn.compare = true;
      [["#car-before", DIRTY], ["#car-after", CLEAN]].forEach(function (side) {
        window.GarageCar.mount($(side[0]), [side[1]]);
        whenLoaded(function () { bakeLater(function () { return window.GarageCar.bake($(side[0])); }); });
      });
    },
    place: placeCompare,
  });
  new ResizeObserver(placeCompare).observe(compareScene);

  refresh();
  Site.onClass(refresh);

  // Снимки нижних экранов не отнимают сеть у первого
  if (Look.get("photos")) [toolBox, compareBox].forEach(function (box) { box.classList.add("is-waiting"); });
  function updateLower() {
    toolShot.update();
    compareShot.update();
  }
  if (Look.get("photos")) whenLoaded(updateLower);
  else updateLower();

  Look.onChange(function () {
    scene.setLength(sceneLength());
    syncVideo();
    measure();
    [heroShot, toolShot, compareShot].forEach(function (shot) { shot.update(); });
    placeTool();
    placeCompare();
    showWork();
  });

  // Окно сильно выросло — рисунки готовим заново
  var bakedWidth = window.innerWidth;
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (window.innerWidth <= bakedWidth * 1.1) return;
      bakedWidth = window.innerWidth;
      if (drawn.hero) bakeLater(loadFilm);
      if (drawn.tool) bakeLater(function () { return window.GarageCar.bake(car); });
      if (drawn.compare) ["#car-before", "#car-after"].forEach(function (id) { bakeLater(function () { return window.GarageCar.bake($(id)); }); });
    }, 400);
  });
})();
