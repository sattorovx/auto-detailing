/* Основа сайта: цены и расчёт, сцена hero, ползунок, окна.
   Данные берёт из settings.js. Подключается после settings.js, до script.js. */
(function () {
  "use strict";

  var settings = window.SETTINGS;
  var messages = settings.messages;
  var MOTION = "(prefers-reduced-motion: reduce)";
  // Только для события change: если читать у этого же объекта matches, Edge событие теряет
  var motionQuery = window.matchMedia(MOTION);

  if (!window.Look && settings.tweaks) document.documentElement.style.setProperty("--accent", settings.tweaks.accent);
  document.title = settings.studio.tabTitle || settings.studio.name;

  // ── Цены ────────────────────────────────────────────────

  function formatPrice(number) {
    return String(number).replace(/\B(?=(\d{3})+$)/g, " ") + " ₽";
  }

  function fromPrice(number) {
    return "от " + formatPrice(number);
  }

  function find(kind, id) {
    var item = (kind === "package" ? settings.packages : settings.services)
      .find(function (entry) { return entry.id === id; });
    if (!item) throw new Error("В settings.js нет такой позиции: " + kind + ":" + id);
    return item;
  }

  function price(kind, id, classId) {
    return find(kind, id).prices[classId];
  }

  function sum(serviceIds, classId) {
    return serviceIds.reduce(function (total, id) { return total + price("service", id, classId); }, 0);
  }

  // Полировка входит в керамику, а восстановительная её заменяет.
  // Если в наборе есть целый пакет, он считается по цене пакета, остальное (extras) — по своим
  // ценам. Подходит несколько пакетов — берётся тот, с которым сумма меньше.
  function quote(serviceIds, classId) {
    var chosen = settings.services
      .map(function (service) { return service.id; })
      .filter(function (id) { return serviceIds.includes(id); });
    var polishIncluded = chosen.includes("ceramic") || chosen.includes("restore");
    var absorbed = chosen.filter(function (id) { return id === "polish" && polishIncluded; });
    var counted = chosen.filter(function (id) { return !absorbed.includes(id); });
    var best = { total: sum(counted, classId), counted: counted, absorbed: absorbed, extras: [], packageId: null };

    settings.packages.forEach(function (item) {
      if (!item.includes.every(function (id) { return counted.includes(id); })) return;
      var extras = counted.filter(function (id) { return !item.includes.includes(id); });
      var total = item.prices[classId] + sum(extras, classId);
      if (best.packageId && total >= best.total) return;
      best = { total: total, counted: counted, absorbed: absorbed, extras: extras, packageId: item.id };
    });
    return best;
  }

  // ── Класс машины ────────────────────────────────────────

  var currentClass = settings.carClass;
  var classListeners = new Set();

  function getClass() { return currentClass; }

  function setClass(id) {
    if (!settings.classes.some(function (item) { return item.id === id; })) {
      throw new Error("В settings.js нет такого класса машины: " + id);
    }
    if (id === currentClass) return;
    currentClass = id;
    classListeners.forEach(function (listener) { listener(id); });
  }

  function onClass(listener) {
    classListeners.add(listener);
    return function () { classListeners.delete(listener); };
  }

  // ── Кнопка мессенджера ──────────────────────────────────

  var MESSENGER_GAP = 16;
  var messenger = document.querySelector(".messenger-button");
  // Экраны, где под кнопкой стоят цены и важные кнопки: услуги и расчёт
  var busyScreens = Array.from(document.querySelectorAll("[data-screen=services], [data-screen=quiz]"));

  /* Кнопка не закрывает цены и «Рассчитать»: прячется, пока под ней экран услуг или расчёта
     (полоса 88 px внизу окна). */
  var messengerObserver;
  var messengerMargin;
  function placeMessenger() {
    if (!messenger) return;
    var button = messenger.getBoundingClientRect();
    var margin = (MESSENGER_GAP - button.top) + "px 0px " +
      (button.bottom + MESSENGER_GAP - window.innerHeight) + "px 0px";
    var key = margin + (window.innerWidth < 900 && document.querySelector(".final__actions") ? "mobile" : "");
    if (key === messengerMargin) return;
    messengerMargin = key;
    if (messengerObserver) messengerObserver.disconnect();
    var visible = new Set();
    messengerObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      messenger.classList.toggle("is-hidden", visible.size > 0);
    }, { rootMargin: margin });
    busyScreens.forEach(function (el) { messengerObserver.observe(el); });
    var actions = document.querySelector(".final__actions");
    if (window.innerWidth < 900 && actions) {
      messengerObserver.observe(actions);
      document.querySelectorAll(".studio__head, .masters, .process, .faq__list").forEach(function (el) { messengerObserver.observe(el); });
    }
  }
  window.addEventListener("resize", placeMessenger);
  document.addEventListener("DOMContentLoaded", placeMessenger);
  if (messenger) new ResizeObserver(placeMessenger).observe(messenger);

  /* Движение: null — как решила система; false — спокойная версия (motion: false в tweaks);
     true — с движением, даже если в системе оно отключено (так включает панель настроек) */
  var motionPreview = window.Look && window.Look.get("motion") === false ? false : null;
  var scenes = new Set();
  var motionListeners = new Set(); // кому сообщить, что движение включили или выключили

  function reducedMotion() { return motionPreview === null ? window.matchMedia(MOTION).matches : !motionPreview; }

  function previewMotion(on) {
    motionPreview = on;
    scenes.forEach(function (restart) { restart(); });
    motionChanged();
  }

  // Класс на <html> нужен стилям: настройка системы не знает, что движение включили в панели
  function motionChanged() {
    document.documentElement.classList.toggle("is-still", reducedMotion());
    motionListeners.forEach(function (listener) { listener(); });
  }
  function onMotion(listener) { motionListeners.add(listener); }
  motionQuery.addEventListener("change", motionChanged);
  motionChanged();

  // ── Сцена hero ──────────────────────────────────────────

  /* Файла нет — остаётся то, что было. Когда ролик готов, секция получает класс has-video;
     onChange сообщает, что он готов или пропал.
     source.at(p) — какую долю ролика показать при прогрессе p, по умолчанию сам p;
     source.onShow(p) — кадр для p уже на экране;
     source.canSwap(p) — можно ли сейчас заменить снимки роликом, по умолчанию всегда;
     source.early — загружать ролик сразу, не дожидаясь всей страницы.
     Четыре перемотки подряд дольше SEEK_LIMIT — устройство не тянет ролик: он убирается,
     остаётся то, что под ним. */
  var SEEK_LIMIT = 400;
  var SEEK_STEP = 0.035;

  function scrubVideo(section, holder, source, onChange) {
    var video = document.createElement("video");
    var target = 0;
    var loaded = false;
    var stall = 0;
    var slow = 0;
    var copy = ""; // адрес ролика, прочитанного в память
    var copied = false;
    var gone = false;
    var watcher = null; // сцена ушла с экрана — удобный момент для замены
    video.className = "scene-video";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("aria-hidden", "true");

    function show(p) { if (source.onShow) source.onShow(p); }
    function seek() {
      // Пока идёт перемотка, новая не начинается: последняя позиция догоняется по seeked
      if (!loaded || !video.duration) return;
      // Посреди прокрутки снимки роликом не заменяем: картинка бы прыгнула
      if (source.canSwap && !section.classList.contains("has-video") && !source.canSwap(target)) return;
      // Декодер не успевает — на экране остаётся последний кадр ролика, снимки не возвращаются
      if (video.readyState < 2 || video.seeking) return;
      var time = Math.min((source.at ? source.at(target) : target) * video.duration, video.duration - 0.04);
      // Сдвиг меньше кадра картинку не меняет, а перемотка стоит столько же
      if (Math.abs(video.currentTime - time) > SEEK_STEP) {
        var p = target;
        video.addEventListener("seeked", function () {
          clearTimeout(stall);
          if (Date.now() - began < SEEK_LIMIT) slow = 0;
          show(p);
          seek();
        }, { once: true });
        var began = Date.now();
        clearTimeout(stall);
        stall = setTimeout(function () {
          // Спрятанную вкладку браузер притормаживает сам, это не в счёт
          if (document.hidden || ++slow < 4) return;
          destroy();
          onChange();
        }, SEEK_LIMIT);
        video.currentTime = time;
        return;
      }
      show(target);
      if (!section.classList.contains("has-video")) {
        section.classList.add("has-video");
        onChange();
      }
    }
    // Недогруженный ролик перематывался бы рывками: ждём, пока он придёт целиком
    function check(event) {
      var ranges = video.buffered;
      loaded = loaded || event.type === "canplaythrough" ||
        Boolean(ranges.length && ranges.end(ranges.length - 1) >= video.duration - 0.1);
      seek();
    }
    // iOS показывает кадры при перемотке только после первого запуска
    function prime() {
      video.play().then(function () { video.pause(); seek(); }, function () {});
    }
    function load() {
      video.src = source.src;
      holder.prepend(video);
      // Не раньше: касание без ролика потратило бы единственный запуск впустую
      window.addEventListener("touchstart", prime, { once: true, passive: true });
      if (!source.canSwap) return;
      // Ролик должен быть готов до первого касания: после него снимки уже не меняются
      if (window.innerWidth < 900) prime();
      watcher = new IntersectionObserver(seek);
      watcher.observe(section);
    }
    /* Встроенный браузер VS Code не проигрывает ролик, открытый файлом с диска.
       Тогда ролик один раз читается в память целиком. На сайте в интернете это не нужно. */
    function loadCopy() {
      copied = true;
      fetch(source.src).then(function (answer) { return answer.blob(); }).then(function (blob) {
        if (gone) return;
        copy = URL.createObjectURL(blob);
        video.src = copy;
      }).catch(function () {
        if (gone) return;
        destroy();
        onChange();
      });
    }
    function destroy() {
      gone = true;
      clearTimeout(stall);
      if (watcher) watcher.disconnect();
      loaded = false;
      window.removeEventListener("load", load);
      window.removeEventListener("touchstart", prime);
      section.classList.remove("has-video");
      video.removeAttribute("src");
      video.load();
      video.remove();
      if (copy) URL.revokeObjectURL(copy);
    }

    ["loadeddata", "progress", "suspend", "canplay", "canplaythrough"].forEach(function (type) { video.addEventListener(type, check); });
    video.addEventListener("error", function () {
      if (!video.hasAttribute("src")) return;
      if (location.protocol === "file:" && !copied) {
        loadCopy();
        return;
      }
      destroy();
      onChange();
    });
    // Сначала первый экран со снимком, ролик следом
    if (source.early || document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true });

    return { seek: function (p) { target = p; seek(); }, destroy: destroy };
  }

  /* video: "media/hero.mp4" или { src, holder, at, onShow }, позже меняется через setVideo;
     length — сколько экранов прокрутки длится сцена. */
  function heroScene(options) {
    var section = options.section;
    var stage = options.stage;
    var source = readSource(options.video);
    var length = options.length || 3;
    var trigger = null;
    var video = null;

    function readSource(value) { return typeof value === "string" ? { src: value } : value || null; }

    // В спокойной версии закрепления нет, и ролик не загружается
    function connect() {
      if (!source || !trigger) return;
      video = scrubVideo(section, source.holder || stage, source, function () { if (trigger) options.onProgress(trigger.progress); });
      video.seek(trigger.progress);
    }

    // Другой ролик или null: прежний убирается сразу
    function setVideo(value) {
      var next = readSource(value);
      if ((next && next.src) === (source && source.src)) return;
      source = next;
      if (!trigger) return;
      if (video) video.destroy();
      video = null;
      connect();
      options.onProgress(trigger.progress);
    }

    function render(p) {
      if (video) video.seek(p);
      options.onProgress(p);
    }

    function stop() {
      if (trigger) trigger.kill();
      if (video) video.destroy();
      trigger = video = null;
      section.classList.remove("scene", "scene--still");
      stage.classList.remove("scene__stage");
    }

    function start() {
      stop();
      if (reducedMotion()) {
        section.classList.add("scene--still");
        render(1);
        placeMessenger();
        return;
      }
      // Закрепляет position: sticky, а ScrollTrigger только считает прогресс: так сцена
      // не дёргается, когда на телефоне прячется адресная строка
      section.style.setProperty("--scene-length", length);
      section.classList.add("scene");
      stage.classList.add("scene__stage");
      window.gsap.registerPlugin(window.ScrollTrigger);
      var update = function (self) { render(self.progress); };
      trigger = window.ScrollTrigger.create({
        id: "hero",
        trigger: section,
        start: "top top",
        end: function () { return "+=" + section.offsetHeight * length / (length + 1); },
        invalidateOnRefresh: true,
        onUpdate: update,
        onRefresh: update,
      });
      connect();
      render(trigger.progress);
      placeMessenger();
    }

    function restart() {
      start();
      window.ScrollTrigger.refresh();
    }

    // Другая длина сцены: остаёмся на том же месте мойки
    function setLength(value) {
      if (value === length) return;
      length = value;
      if (!trigger) return;
      var progress = trigger.progress;
      var inside = window.scrollY <= trigger.end;
      var below = window.scrollY - trigger.end;
      section.style.setProperty("--scene-length", length);
      window.ScrollTrigger.refresh();
      window.scrollTo({ top: inside ? progress * trigger.end : trigger.end + below, behavior: "instant" });
    }

    motionQuery.addEventListener("change", restart);
    scenes.add(restart);
    start();
    return {
      setLength: setLength,
      setVideo: setVideo,
      destroy: function () {
        motionQuery.removeEventListener("change", restart);
        scenes.delete(restart);
        stop();
      },
    };
  }

  // ── Ползунок «до и после» ───────────────────────────────

  /* Положение живёт в input[type=range]: о каждом движении он сообщает событием input. */
  function compare(options) {
    var box = options.root;
    var input = box.querySelector("input[type=range]");
    if (!input) {
      input = document.createElement("input");
      input.type = "range";
      box.append(input);
    }
    input.min = 0;
    input.max = 100;
    input.step = "any";
    if (!input.labels.length && !input.getAttribute("aria-label")) {
      input.setAttribute("aria-label", messages.compareLabel);
    }
    input.classList.add("site-compare__range");
    box.classList.add("site-compare");

    function apply() {
      box.style.setProperty("--split", input.value + "%");
      input.setAttribute("aria-valuetext", Math.round(input.value) + "%");
    }
    function set(value) {
      input.value = value;
      apply();
    }
    // Размер сцены не меняется во время жеста. Обновляем границу не чаще экрана.
    var drag = null, pendingFrame = 0;
    function follow() {
      pendingFrame = 0;
      if (!drag) return;
      input.value = (drag.last - drag.left) / drag.width * 100;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function cancel(event) {
      if (!drag || event.pointerId !== drag.id) return;
      cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      drag = null;
    }
    box.addEventListener("pointerdown", function (event) {
      if (drag || event.button !== 0 || event.target.closest("a, button")) return;
      var rect = box.getBoundingClientRect();
      var touch = event.pointerType !== "mouse";
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, last: event.clientX,
        left: rect.left, width: rect.width, touch: touch,
        active: !touch || !!event.target.closest(".beam__grip,.beam__core") };
      box.setPointerCapture(event.pointerId);
      if (!touch) follow();
    });
    box.addEventListener("pointermove", function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.active) {
        var dx = Math.abs(event.clientX - drag.x);
        if (dx < 4 || dx < Math.abs(event.clientY - drag.y)) return;
        drag.active = true;
      }
      drag.last = event.clientX;
      if (!drag.touch) follow();
      else if (!pendingFrame) pendingFrame = requestAnimationFrame(follow);
    });
    box.addEventListener("pointerup", function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      cancelAnimationFrame(pendingFrame);
      drag.last = event.clientX;
      if (drag.active || Math.abs(event.clientY - drag.y) < 6) follow();
      cancel(event);
      box.classList.add("is-pointed");
      input.focus({ preventScroll: true });
    });
    ["keydown", "blur"].forEach(function (type) {
      input.addEventListener(type, function () { box.classList.remove("is-pointed"); });
    });
    box.addEventListener("pointercancel", cancel);
    box.addEventListener("lostpointercapture", cancel);
    input.addEventListener("input", apply);

    set(options.value === undefined ? 50 : options.value);
    return { set: set };
  }

  // ── Окна ────────────────────────────────────────────────

  function h(tag, attributes, children) {
    var el = document.createElement(tag);
    Object.entries(attributes || {}).forEach(function (pair) { el.setAttribute(pair[0], pair[1]); });
    el.append.apply(el, [].concat(children || []));
    return el;
  }

  function wantButton() {
    return h("a", {
      class: "origin-button",
      href: settings.author.telegram + "?text=" + encodeURIComponent(settings.author.draft),
      target: "_blank",
      rel: "noopener",
    }, messages.wantButton);
  }

  /* title — заголовок окна, content — элементы внутри, className — свой класс окна,
     onClose — после закрытия. Фокус возвращается туда, откуда окно открыли. */
  var dialogCount = 0;
  function openDialog(options) {
    var titleId = "site-dialog-title-" + (++dialogCount); // окно может открыться поверх другого
    var opener = document.activeElement;
    var close = h("button", { type: "button", class: "site-dialog__close", "aria-label": messages.close });
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
    var heading = h("h2", { id: titleId, tabindex: "-1", autofocus: "" }, options.title);
    var dialog = h("dialog", { class: "site-dialog " + (options.className || ""), "aria-labelledby": titleId },
      h("div", { class: "site-dialog__body" }, [heading].concat(options.content, close)));

    // Щелчок мимо: нажатие тоже должно быть за окном, иначе его закроет выделение текста
    var pressedOutside = false;
    dialog.addEventListener("pointerdown", function (event) { pressedOutside = event.target === dialog; });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog && pressedOutside) dialog.close();
    });
    close.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("close", function () {
      if (options.onClose) options.onClose();
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      dialog.remove();
    });

    // Страница под окном не листается; полосу прокрутки не прячем, чтобы сцена не сдвинулась
    ["wheel", "touchmove"].forEach(function (type) {
      dialog.addEventListener(type, function (event) {
        if (event.target === dialog || dialog.scrollHeight <= dialog.clientHeight) event.preventDefault();
      }, { passive: false });
    });

    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  function openContact() {
    openDialog({ title: messages.contact.title, content: [
      h("p", {}, messages.contact.text),
      wantButton(),
      h("p", { class: "site-dialog__note" }, messages.contact.note),
    ] });
  }

  function openPolicy() {
    openDialog({ title: messages.policy.title, content: [
      h("p", {}, messages.policy.text),
      h("p", { class: "site-dialog__note" }, messages.policy.note),
    ] });
  }

  /* Расчёт показывает квиз (quiz.js): он регистрируется через useQuote. Без него —
     простое окно с подписью, чтобы кнопка не молчала. */
  var quoteView = null;

  function useQuote(open) { quoteView = open; }

  /* target: { kind: "service" | "package", id }, { serviceIds: [...] } или ничего. */
  function openQuote(target) {
    if (quoteView) {
      quoteView(target);
      return;
    }
    openDialog({ title: messages.quote.title, content: [h("p", { class: "site-dialog__note" }, messages.quote.note), wantButton()] });
  }

  // ── Заявка ──────────────────────────────────────────────

  /* request: { classId, serviceIds: [id], consult: boolean, photos: число снимков, phone, reply: id }.
     Строки сообщения для студии: [{ label, value }]. Их же видит посетитель после отправки. */
  function requestLines(request) {
    var words = settings.quiz;
    var classId = request.classId;
    var set = quote(request.consult ? [] : request.serviceIds, classId);
    var work = [];
    if (set.packageId) work.push(messages.quote.packageTitle + " «" + find("package", set.packageId).name + "»");
    (set.packageId ? set.extras : set.counted).forEach(function (id) { work.push(find("service", id).name); });
    set.absorbed.forEach(function (id) {
      var by = set.counted.includes("ceramic") ? "ceramic" : "restore";
      work.push(find("service", id).name + " (" + words.absorbed[by] + ")");
    });
    var reply = words.replies.find(function (item) { return item.id === request.reply; });
    var hasPrice = !request.consult && set.counted.length > 0;
    return [
      { label: words.messageCar, value: settings.classes.find(function (item) { return item.id === classId; }).label },
      { label: words.messageWork, value: request.consult || !work.length ? words.messageConsult : work.join(", ") },
      request.photos ? { label: words.messagePhotos, value: words.messagePhotosCount.replace("{n}", request.photos) } : null,
      { label: words.messagePrice, value: hasPrice ? fromPrice(set.total) : words.messageNoPrice },
      { label: words.messagePhone, value: request.phone },
      { label: words.messageReply, value: reply ? reply.message : "—" },
    ].filter(Boolean);
  }

  /* ЕДИНСТВЕННОЕ МЕСТО ОТПРАВКИ ЗАЯВКИ. В демо ничего никуда не уходит и нигде не
     сохраняется: обещание просто выполняется с готовыми строками сообщения.
     Настоящий Telegram подключается здесь: строки requestLines(request) склеить в текст
     и передать своему серверу, который отправит его ботом в чат студии (токен бота
     в коде страницы держать нельзя). Ошибка сети — отклонённое обещание. */
  function sendRequest(request) {
    var lines = requestLines(request);
    return new Promise(function (resolve) {
      setTimeout(function () { resolve({ demo: true, lines: lines }); }, 450);
    });
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target instanceof Element && event.target.closest("[data-contact], [data-quote], [data-policy]");
    if (!trigger) return;
    event.preventDefault();
    trigger.focus({ preventScroll: true }); // Safari не ставит фокус на кнопку по щелчку
    if (trigger.hasAttribute("data-policy")) {
      openPolicy();
      return;
    }
    if (trigger.hasAttribute("data-contact")) {
      openContact();
      return;
    }
    // На компьютере услуги удобнее выбирать в секции с ценами, на телефоне — в окне расчёта
    if (trigger.hasAttribute("data-to-prices") && window.innerWidth >= 900) {
      var prices = document.getElementById("services");
      if (prices) {
        prices.scrollIntoView({ behavior: "instant" });
        // С клавиатуры дальше идём по услугам, а не снова с шапки
        var title = prices.querySelector("h2");
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
        return;
      }
    }
    var parts = trigger.dataset.quote.split(":");
    openQuote(parts[1] ? { kind: parts[0], id: parts[1] } : undefined);
  });

  // ── Тексты из settings.js ───────────────────────────────

  /* data-text="studio.phone", data-text="messages.demoNote" */
  document.querySelectorAll("[data-text]").forEach(function (el) {
    var value = el.dataset.text.split(".").reduce(function (object, key) {
      return object === undefined ? undefined : object[key];
    }, settings);
    if (value === undefined) throw new Error("В settings.js нет текста: " + el.dataset.text);
    el.textContent = value;
  });

  // ── Экраны: адрес #services ────────────────────────────

  var screens = Array.from(document.querySelectorAll("[data-screen]"));
  var touched = false;

  screens.forEach(function (el) {
    if (!el.id && !document.getElementById(el.dataset.screen)) el.id = el.dataset.screen;
  });

  function goToHash() {
    var screen = screens.find(function (el) { return "#" + el.dataset.screen === location.hash; });
    if (screen && !touched) screen.scrollIntoView({ behavior: "instant" });
  }

  ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (type) {
    window.addEventListener(type, function () { touched = true; }, { passive: true, once: true });
  });
  window.addEventListener("load", function () {
    var navigation = performance.getEntriesByType("navigation")[0];
    // При обновлении браузер сам возвращает на прежнее место
    if (navigation && navigation.type !== "navigate") return;
    goToHash();
    document.fonts.ready.then(function () {
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      goToHash();
    });
  });

  window.Site = {
    formatPrice: formatPrice,
    fromPrice: fromPrice,
    price: price,
    quote: quote,
    getClass: getClass,
    setClass: setClass,
    onClass: onClass,
    heroScene: heroScene,
    compare: compare,
    openContact: openContact,
    openQuote: openQuote,
    useQuote: useQuote,
    openDialog: openDialog,
    requestLines: requestLines,
    sendRequest: sendRequest,
    reducedMotion: reducedMotion,
    previewMotion: previewMotion,
    onMotion: onMotion,
  };
})();
