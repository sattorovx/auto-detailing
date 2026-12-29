/* Экраны: доверие, студия и мастера, отзывы, как проходит работа, вопросы, финал. Тексты — SETTINGS.screens.
   У каждого экрана своё движение: цифры набегают, кадр студии раскрывается до краёв, строки отзыва
   выезжают из-под маски, шаги работы сменяются на закреплённой сцене, по финальному снимку проходит блик.
   Как появляются секции, собрано внизу файла, в разделе «Появление».
   В спокойной версии всё стоит на местах сразу. */
(function () {
  "use strict";

  var settings = window.SETTINGS;
  var data = settings.screens;
  var Site = window.Site;
  var Photos = window.Photos;
  var $ = function (selector) { return document.querySelector(selector); };
  var NS = "http://www.w3.org/2000/svg";

  function add(parent, tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return parent.appendChild(el);
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function isSmall() { return window.innerWidth < 900; }
  function still() { return Site.reducedMotion(); }

  // ── Вставки {ceramic.warranty}, {rating}… берут цены, сроки и гарантии из списка услуг ──
  function service(id) { return settings.services.find(function (item) { return item.id === id; }); }
  function fill(text) {
    return String(text).replace(/\{(\w+)(?:\.(\w+))?\}/g, function (whole, id, field) {
      if (id === "rating") return data.rating.value;
      if (id === "count") return data.rating.count;
      if (id === "votes") return data.rating.count + " " + plural(data.rating.count, data.rating.votes);
      var item = service(id);
      if (!item) return whole;
      if (field === "price") return Site.fromPrice(Site.price("service", id, settings.carClass));
      return item[field] || "";
    });
  }

  // forms: [1 и 21, 2–4, 5–20 и 11–14]
  function plural(n, forms) {
    var ten = n % 10, hundred = n % 100;
    if (ten === 1 && hundred !== 11) return forms[0];
    if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return forms[1];
    return forms[2];
  }

  // Число не отрывается от своего слова, а тире не начинает строку: «до 5 лет», «1–2 дня», «в 10:00»
  function tidy(text) {
    return text.replace(/ — /g, "\u00A0— ").replace(/(до|от|за|в|с) (?=\d)/g, "$1\u00A0").replace(/(\d) (?=лет|год|дн|день|час|минут)/g, "$1\u00A0");
  }

  // Текст, у которого для телефона есть короткий вариант textPhone: лишний прячут screens.css и mobile.css
  function phrase(el, item) {
    if (!item.textPhone) { el.textContent = tidy(fill(item.text)); return; }
    add(el, "span", "on-wide", tidy(fill(item.text)));
    add(el, "span", "on-phone", tidy(fill(item.textPhone)));
  }

  function icon(parent, className, paths, box) {
    var svg = parent.appendChild(document.createElementNS(NS, "svg"));
    svg.setAttribute("viewBox", box || "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    paths.forEach(function (d) {
      var path = svg.appendChild(document.createElementNS(NS, "path"));
      path.setAttribute("d", d);
    });
    return svg;
  }
  var CAMERA = ["M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z", "M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"];
  var STAR = "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z";
  var CHECKS = ["M2.5 12.6l4.2 4.2L14.6 8.4", "M10.6 15.3l1.5 1.5 8.2-8.4"];
  // Заглушка вместо фото мастера: силуэт профиля
  var PROFILE = ["M12 12.2a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2z", "M4.2 20.4c.9-3.9 4-6.3 7.8-6.3s6.9 2.4 7.8 6.3"];
  var PIN = "M12 21.5s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0c0 5-6.5 11.2-6.5 11.2zM12 12.6a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z";

  // ── Снимки ниже первого экрана грузятся после него и только рядом с экраном ──

  var waiting = [];
  var loaded = document.readyState === "complete";
  var watcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      watcher.unobserve(entry.target);
      entry.target.load();
    });
  }, { rootMargin: "120% 0px" });
  function later(el, load) {
    el.load = load;
    if (loaded) watcher.observe(el); else waiting.push(el);
  }
  if (!loaded) {
    window.addEventListener("load", function () {
      loaded = true;
      waiting.forEach(function (el) { watcher.observe(el); });
    }, { once: true });
  }
  // Снимок, который уже лежит в photos. Картинка появляется, только когда файл нашёлся
  function picture(parent, name, alt) {
    later(parent, function () {
      Photos.find(name, isSmall()).then(function (url) {
        if (!url) return;
        var image = add(parent, "img", "");
        image.alt = alt || "";
        image.decoding = "async";
        image.src = url;
      });
    });
  }

  /* Заглушка с подписью. Появится photos/<name>.webp — на её месте сам встанет снимок */
  function slot(parent, name, caption, className) {
    var box = add(parent, "figure", "slot " + (className || ""));
    box.dataset.photo = name;
    var empty = add(box, "div", "slot__empty");
    icon(empty, "slot__icon", CAMERA);
    add(empty, "p", "slot__caption", caption);
    later(box, function () {
      Photos.find(name, isSmall()).then(function (url) {
        if (!url) return;
        var image = add(box, "img", "slot__img");
        image.alt = caption;
        image.onload = function () { box.classList.add("has-photo"); };
        image.src = url;
      });
    });
    return box;
  }

  function stars(parent) {
    var row = add(parent, "span", "stars");
    row.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 5; i++) icon(row, "", [STAR]);
    return row;
  }
  /* Рейтинг и подписи «Отзыв с Яндекс Карт» открывают окно «Хочу такой сайт»:
     у настоящей студии здесь будет ссылка на её отзывы */
  function clickable(el) {
    el.setAttribute("data-contact", "");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.classList.add("is-clickable");
    el.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      el.click();
    });
    return el;
  }
  function source(parent, text) {
    var line = add(parent, "p", "source");
    icon(line, "source__pin", [PIN]);
    add(line, "span", "", text);
    return line;
  }

  // ── Доверие: цифры набегают ─────────────────────────────

  var trust = $(".trust");
  var trustList = add(trust, "ul", "trust__list");
  var counters = [];
  data.trust.forEach(function (item) {
    var li = add(trustList, "li", "trust__item");
    var value = fill(item.value);
    var number = add(li, "b", "trust__value", value);
    number.dataset.value = value;
    add(li, "span", "trust__label", fill(item.label));
    if (item.value === "{rating}") {
      // Кнопка — сама цифра, её зона растянута на всю ячейку (screens.css): список остаётся списком
      clickable(number).setAttribute("aria-label", value + ", " + fill(item.label));
      li.classList.add("is-clickable");
    }
    var match = /\d+(?:\s\d{3})*(?:,\d+)?/.exec(value);
    if (match) counters.push({ el: number, value: value, match: match });
  });

  function count(item, t) {
    var digits = item.match[0];
    var decimals = (digits.split(",")[1] || "").length;
    var target = parseFloat(digits.replace(/[\s ]/g, "").replace(",", "."));
    var from = target > 1900 && target < 2100 ? target - 17 : 0; // год листается, а не растёт с нуля
    var now = from + (target - from) * t;
    var text = decimals ? now.toFixed(decimals).replace(".", ",") : String(Math.round(now));
    if (!decimals && /[\s ]/.test(digits)) text = text.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    var label = item.value.slice(0, item.match.index) + text + item.value.slice(item.match.index + digits.length);
    if (item.el.textContent !== label) item.el.firstChild.nodeValue = label;
  }
  var counting = 0;
  function startCount() {
    trust.classList.add("is-counting");
    var widths = counters.map(function (item) { return item.el.offsetWidth; });
    counters.forEach(function (item, i) { item.el.style.minWidth = widths[i] + "px"; });
    var start = performance.now();
    (function frame(time) {
      var t = clamp((time - start) / 1600, 0, 1);
      if (t === 1) return stopCount();
      counters.forEach(function (item) { count(item, 1 - Math.pow(1 - t, 4)); });
      counting = requestAnimationFrame(frame);
    })(start);
  }
  function stopCount() {
    cancelAnimationFrame(counting);
    trust.classList.remove("is-counting");
    counters.forEach(function (item) { item.el.textContent = item.value; item.el.style.minWidth = ""; });
  }

  // ── Студия и мастера: кадр бокса раскрывается до краёв ──

  var studio = $(".studio");
  var studioHead = add(studio, "div", "studio__head");
  add(studioHead, "h2", "", data.studio.title);
  phrase(add(studioHead, "p"), data.studio);
  var studioShot = slot(studio, data.studio.photo, data.studio.caption, "studio__photo");
  var masters = add(studio, "ul", "masters");
  data.masters.forEach(function (item) {
    var li = add(masters, "li", "master");
    slot(li, item.photo, item.caption, "master__photo");
    var about = add(li, "div", "master__about");
    var who = add(about, "div", "master__who");
    icon(add(who, "span", "master__avatar"), "", PROFILE);
    add(who, "h3", "master__name", item.name);
    add(about, "p", "master__role", item.role + " · " + item.years.replace(/ /g, "\u00A0"));
    add(about, "p", "master__pride", item.pride);
  });

  // ── Отзывы: светлый экран, первый отзыв крупно ─────────

  var reviews = $(".reviews");
  var reviewsHead = add(reviews, "div", "reviews__head");
  add(reviewsHead, "h2", "", data.reviews.title);
  var score = clickable(add(reviewsHead, "div", "score"));
  add(score, "b", "score__value", data.rating.value);
  var scoreSide = add(score, "div", "score__side");
  stars(scoreSide);
  source(scoreSide, fill("{votes}"));

  var reviewList = add(reviews, "div", "reviews__list");
  var more;
  data.reviews.list.forEach(function (item, index) {
    if (index === 1) more = add(reviewList, "div", "reviews__more");
    var card = add(index ? more : reviewList, "article", "review" + (index ? "" : " review--main"));
    slot(card, item.photo, item.caption, "review__photo");
    var body = add(card, "div", "review__body");
    var top = add(body, "div", "review__top");
    stars(top);
    add(top, "span", "review__date", item.date);
    add(body, "p", "review__work", item.work);
    add(body, "blockquote", "review__text", item.text);
    var who = add(body, "p", "review__who");
    add(who, "span", "review__name", item.name);
    add(who, "span", "review__car", item.car);
    clickable(source(body, data.rating.review));
  });

  // Телефон: соседние отзывы стоят за краем экрана, поэтому их снимки грузятся вместе с первым
  if (isSmall()) {
    var reviewShots = Array.from(reviewList.querySelectorAll(".review__photo"));
    var loadFirst = reviewShots[0].load;
    reviewShots[0].load = function () {
      loadFirst();
      reviewShots.slice(1).forEach(function (shot) {
        watcher.unobserve(shot);
        var load = shot.load;
        shot.load = function () {};
        load();
      });
    };
  }

  // Телефон: отзывы листаются вбок, точки показывают, который из них на экране
  var cards = Array.from(reviewList.querySelectorAll(".review"));
  var dots = add(reviews, "div", "reviews__dots");
  dots.setAttribute("aria-hidden", "true");
  cards.forEach(function (card, index) { add(dots, "i", index ? "" : "is-on"); });
  reviewList.addEventListener("scroll", function () {
    var room = reviewList.scrollWidth - reviewList.clientWidth;
    var now = room > 0 ? Math.round(reviewList.scrollLeft / room * (cards.length - 1)) : 0;
    Array.from(dots.children).forEach(function (dot, index) { dot.classList.toggle("is-on", index === now); });
  }, { passive: true });

  /* Строки выезжают из-под маски. Потом текст снова обычный: переносы живут с шириной.
     Возвращает, когда тронется последняя строка */
  var quote = $(".review--main .review__text");
  function highlight(el, phrase) {
    if (!el || !phrase) return;
    var text = el.textContent;
    var start = text.indexOf(phrase);
    if (start < 0) return;
    el.textContent = text.slice(0, start);
    add(el, "span", "heading-accent", phrase);
    el.append(text.slice(start + phrase.length));
  }

  function splitLines(el, wait, move) {
    // Read line breaks from the existing text before modifying the DOM.
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var range = document.createRange();
    var lines = [], node, line;
    while ((node = walker.nextNode())) {
      var words = /\S+\s*|\s+/g, match;
      while ((match = words.exec(node.data))) {
        range.setStart(node, match.index);
        range.setEnd(node, words.lastIndex);
        var rect = range.getClientRects()[0];
        if (!line || (rect && Math.abs(line.top - rect.top) > 4)) {
          lines.push(line = { top: rect ? rect.top : 0, words: [] });
        }
        line.words.push(match[0]);
      }
    }
    el.textContent = "";
    lines.forEach(function (line, index) {
      var mask = add(el, "span", "line");
      var inner = add(mask, "span", "line__in", line.words.join(""));
      highlight(inner, el.dataset.accent);
      move(inner, "line", wait + index * 90);
    });
    return wait + lines.length * 90;
  }

  // ── Как проходит работа: шаги сменяются на закреплённой сцене ──

  var process = $(".process");
  var processStage = add(process, "div", "process__stage");
  add(processStage, "h2", "process__title", data.process.title);
  var stepList = add(processStage, "ol", "steps");
  var steps = data.process.steps.map(function (item, index) {
    var li = add(stepList, "li", "step");
    li.style.setProperty("--n", index + 1);
    var body = add(li, "div", "step__body");
    var title = add(body, "h3", "step__title");
    add(title, "span", "step__num", String(index + 1)).setAttribute("aria-hidden", "true"); // номер уже назовёт список
    title.append(item.title);
    phrase(add(body, "p", "step__text"), item);
    var figure = add(li, "figure", "step__picture");
    if (item.picture === "chat") drawChat(figure);
    else picture(figure, item.picture, data.process.pictures[item.picture] || "");
    return li;
  });

  // Переписка в Telegram нарисована вёрсткой: цена и срок — из списка услуг.
  function drawChat(figure) {
    var chat = data.process.chat;
    var talk = add(figure, "div", "talk");
    var head = add(talk, "div", "talk__head");
    add(head, "span", "talk__avatar", settings.studio.name.slice(0, 1));
    var who = add(head, "div", "");
    add(who, "p", "talk__name", settings.studio.name);
    add(who, "p", "talk__status", chat.status);
    var feed = add(talk, "div", "talk__feed");
    var mine = add(feed, "div", "bubble bubble--out bubble--photo");
    picture(add(mine, "span", "bubble__shot"), "compare-2-dirty", "");
    var caption = add(mine, "p", "bubble__caption", chat.client);
    var stamp = add(caption, "time", "bubble__time", chat.clientTime);
    icon(stamp, "bubble__read", CHECKS);
    var answer = add(feed, "div", "bubble bubble--in");
    var reply = add(answer, "p", "", tidy(fill(chat.studio)));
    add(reply, "time", "bubble__time", chat.studioTime);
  }

  var bodies = steps.map(function (step) { return step.querySelector(".step__body"); });
  var active = -1;
  function setStep(index) {
    if (index === active) return;
    // Animate the difference between two layouts, without resizing the grid on every frame.
    var oldY = active >= 0 && isSmall() && bodies.map(function (body) { return body.getBoundingClientRect().top; });
    active = index;
    steps.forEach(function (li, i) {
      li.classList.toggle("is-active", i === index);
      li.classList.toggle("is-past", i < index);
    });
    if (!oldY) return;
    bodies.forEach(function (body) { if (body.slide) body.slide.cancel(); });
    var delta = bodies.map(function (body, i) { return oldY[i] - body.getBoundingClientRect().top; });
    bodies.forEach(function (body, i) {
      if (Math.abs(delta[i]) < 0.5) return;
      body.slide = body.animate({ transform: ["translateY(" + delta[i] + "px)", "none"] },
        { duration: 450, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    });
  }
  // Закрепляем, только когда сцена целиком помещается в окно и движение не выключено
  var pinned = false;
  process.style.setProperty("--steps", steps.length);
  function configureProcess() {
    // На телефоне шаги идут простым списком: закреплённая сцена там застревала при обратной прокрутке
    pinned = !still() && !isSmall() && window.innerHeight >= 620;
    process.classList.toggle("is-pinned", pinned);
    if (!pinned) {
      steps.forEach(function (li) { li.classList.remove("is-past"); li.classList.add("is-active"); });
      bodies.forEach(function (body) { if (body.slide) body.slide.cancel(); });
      active = -1;
    }
    if (still()) studioShot.style.removeProperty("--open");
    measureScenes();
  }
  // Positions in document coordinates stay fixed during a scroll.
  var processY, processTravel, studioY;
  function measureScenes() {
    var y = window.scrollY;
    var box = process.getBoundingClientRect();
    processY = box.top + y;
    processTravel = Math.max(1, box.height - window.innerHeight);
    studioY = studioShot.getBoundingClientRect().top + y;
    updateScenes();
  }
  var lastOpen = "";
  function updateScenes() {
    if (still()) { lastOpen = ""; return; }
    var h = window.innerHeight, y = window.scrollY;
    var open = clamp((h + y - studioY) / (h * 0.75), 0, 1).toFixed(3);
    if (pinned) {
      var p = clamp((y - processY) / processTravel, 0, 0.999);
      setStep(Math.floor(p * steps.length));
    }
    if (lastOpen !== open) studioShot.style.setProperty("--open", lastOpen = open);
  }
  var geometry = new ResizeObserver(measureScenes);
  document.querySelectorAll("[data-screen]").forEach(function (screen) { geometry.observe(screen); });
  geometry.observe(studioShot);
  window.addEventListener("scroll", updateScenes, { passive: true });
  window.addEventListener("resize", configureProcess);
  Site.onMotion(configureProcess);
  configureProcess();

  // ── Частые вопросы ──────────────────────────────────────

  var faq = $(".faq");
  var faqHead = add(faq, "div", "faq__head");
  add(faqHead, "h2", "", data.faq.title);
  var faqText = add(faqHead, "p", "", data.faq.text);
  var faqMark = data.faq.highlight;
  if (faqMark && data.faq.text.indexOf(faqMark) >= 0) {
    var cut = data.faq.text.indexOf(faqMark);
    faqText.textContent = data.faq.text.slice(0, cut);
    add(faqText, "strong", "faq__mark", faqMark);
    faqText.append(data.faq.text.slice(cut + faqMark.length));
  }
  var ask = add(faqHead, "button", "faq__ask");
  ask.type = "button";
  // Ссылка в Telegram: синий круг с самолётиком и текст рядом
  ask.innerHTML = '<span class="faq__tg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2.1 10.5C7.8 8 14 5.4 20.4 3c1.4-.5 2.2.1 2 1.6-.6 4.3-1.7 10.2-2.6 15-.3 1.5-1.1 1.9-2.4 1.1l-6.6-4.5c-1.1-.8-.9-1.4-.1-2.2l6.9-6.5c.5-.5.1-.9-.5-.5L8 13c-.9.6-1.7.7-2.8.4l-3.1-1c-1.5-.5-1.5-1.2 0-1.9Z"/></svg></span>';
  add(ask, "span", "faq__ask-text", data.faq.button);
  ask.setAttribute("data-contact", "");
  ask.addEventListener("pointerenter", function (event) {
    ask.style.setProperty("--ask-x", event.offsetX + "px");
    ask.style.setProperty("--ask-y", event.offsetY + "px");
  });
  var faqList = add(faq, "div", "faq__list");
  data.faq.list.forEach(function (item) {
    var details = add(faqList, "details", "question");
    var summary = add(details, "summary", "");
    add(summary, "span", "question__text", item.q);
    icon(summary, "question__mark", ["M5 12h14", "M12 5v14"]);
    add(details, "p", "question__answer", tidy(fill(item.a)));
  });

  // ── Финал: снимок во всю ширину, призыв и контакты ─────

  var final = $(".final");
  var finalShot = add(final, "div", "final__shot");
  picture(finalShot, data.final.photo, "");
  add(finalShot, "i", "final__gleam").setAttribute("aria-hidden", "true");
  var finalCopy = add(final, "div", "final__copy");
  add(finalCopy, "h2", "", data.final.title);
  add(finalCopy, "p", "final__text", data.final.text);
  var actions = add(finalCopy, "div", "final__actions");
  var calc = add(actions, "button", "origin-button", settings.messages.quoteButton);
  calc.type = "button";
  calc.setAttribute("data-quote", "");
  var write = add(actions, "button", "origin-button final__telegram", data.final.telegram);
  write.type = "button";
  write.setAttribute("data-contact", "");
  var contacts = add(final, "dl", "final__contacts");
  [[data.final.address, settings.studio.city + ", " + settings.studio.address], [data.final.hours, settings.studio.hours], [data.final.phone, settings.studio.phone]].forEach(function (pair, index) {
    var row = add(contacts, "div", "");
    add(row, "dt", "", pair[0] + ":");
    var value = add(row, "dd", "");
    if (index < 2) {
      if (index === 0) value.append($(".hero__pin").cloneNode(true));
      value.append(pair[1]);
      if (index === 0 && settings.studio.map) {
        var route = add(row, "dd", "final__route");
        var routeButton = add(route, "button", "final__route-button", data.final.route);
        routeButton.type = "button";
        routeButton.addEventListener("click", openMap);
      }
      return;
    }
    var phone = add(value, "button", "final__phone", pair[1]);
    phone.type = "button";
    phone.setAttribute("data-contact", "");
  });

  /* Окно с картой Яндекса: карта грузится только при открытии окна, чтобы не замедлять страницу */
  function openMap() {
    var map = settings.studio.map;
    var point = map.lon + "," + map.lat;
    var frame = document.createElement("iframe");
    frame.className = "map-dialog__frame";
    frame.title = data.final.mapTitle;
    frame.loading = "eager";
    frame.referrerPolicy = "no-referrer-when-downgrade";
    frame.src = "https://yandex.ru/map-widget/v1/?ll=" + point + "&z=" + (map.zoom || 15) + "&pt=" + point + ",pm2ylm";
    var box = document.createElement("div");
    box.className = "map-dialog__map";
    box.append(frame);
    var info = document.createElement("p");
    info.className = "map-dialog__info";
    info.append($(".hero__pin").cloneNode(true), settings.studio.city + ", " + settings.studio.address + " · " + settings.studio.hours);
    Site.openDialog({ title: data.final.mapTitle, content: [box, info], className: "site-dialog--map" });
  }

  // ── Появление ───────────────────────────────────────────

  /* Группа ждёт ниже экрана (is-due) и появляется один раз, когда до неё долистали. parts — [селектор или
     элементы, приём, задержка, шаг между соседями]. Скрытое состояние ставит только этот код и только с включённым
     движением. Мимо чего пролистали, куда пришли по ссылке или с клавиатуры, видно сразу, без анимации. */
  var groups = [];
  /* Приёмы: [длительность, кадры]. Одна кривая на всех — --out из style.css. Играет element.animate:
     с CSS-анимациями прокрутка на слабом телефоне дёргалась. Каждое движение стоит времени на кадр,
     поэтому у строки их два, а не по одному на каждое слово.
     Обрезка clip-path не пропускает нажатия, поэтому строки и кнопки проявляются без неё. */
  var FRAMES = {
    fade: [700, { opacity: [0, 1] }],
    wipe: [700, { clipPath: ["inset(-0.2em 100% -0.2em 0)", "inset(-0.2em -0.2em -0.2em 0)"] }],
    down: [800, { clipPath: ["inset(0 0 100% 0)", "inset(0 0 -0.2em 0)"] }],
    rise: [600, { opacity: [0, 1], transform: ["translateY(18px)", "none"] }],
    line: [800, { clipPath: ["inset(100% -0.1em -0.2em -0.1em)", "inset(0 -0.1em -0.2em -0.1em)"], transform: ["translateY(0.15em)", "none"] }],
    stroke: [800, { transform: ["scaleX(0)", "none"], opacity: [1, 1, 0] }],
    light: [800, { transform: ["translateY(-100%)", "none"], opacity: [1, 1, 0] }],
  };
  // Shorten the stagger only during continuous rapid scrolling.
  var lastY = window.scrollY, lastTime = 0, pace = 1;
  window.addEventListener("scroll", function () {
    var now = performance.now(), dt = now - lastTime;
    var speed = Math.abs(window.scrollY - lastY) / window.innerHeight * 1000 / Math.max(16, dt);
    pace = !isSmall() || dt > 180 ? 1 : clamp(1.65 / Math.max(speed, 0.1), 0.35, 1);
    lastY = window.scrollY;
    lastTime = now;
  }, { passive: true });
  function move(el, name, wait, pseudo) {
    var timing = { duration: FRAMES[name][0] * pace, delay: wait * pace, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: pseudo ? "both" : "backwards" };
    if (pseudo) timing.pseudoElement = pseudo;
    var animation;
    try { animation = el.animate(FRAMES[name][1], timing); }
    catch (error) {
      // Старый WebKit не умеет анимировать псевдоэлементы.
      if (!pseudo) throw error;
      animation = el.animate({ opacity: [0.2, 1] }, { duration: timing.duration, delay: timing.delay });
    }
    animation.id = "in-" + name;
    return animation;
  }
  // Приём блока из движений: у строки услуги идёт линия, по краю кадра — полоса света
  function show(el, kind, wait) {
    if (kind === "row") return [move(el, "stroke", wait, "::before"), move(el.firstElementChild, "fade", wait + 120)];
    var main = [move(el, kind, wait)];
    if (kind === "down" && el.classList.contains("slot")) main.push(move(el, "light", wait, "::after"));
    return main;
  }

  function group(watch, parts, options) {
    if (!watch) return;
    var list = [];
    parts.forEach(function (part) {
      var els = typeof part[0] === "string" ? Array.from(watch.querySelectorAll(part[0])) : [].concat(part[0]);
      els.forEach(function (el, index) {
        if (part[1] === "lines" && !el.textContent.trim()) return; // пустая строка раздвинула бы вёрстку
        list.push({ el: el, kind: part[1], wait: (part[2] || 0) + index * (part[3] || 0) });
      });
    });
    groups.push(Object.assign({ watch: watch, screen: watch.closest("[data-screen]"), parts: list, state: "", time: 0 }, options));
  }
  function each(selector, parts) {
    document.querySelectorAll(selector).forEach(function (el) { group(el, typeof parts === "string" ? [[el, parts]] : parts); });
  }

  function collect() {
    // Доверие: цифры набегают, подписи проявляются вслед
    group(trustList, [[".trust__value", "count"], [".trust__label", "fade", 150, 110]], { deep: true, time: 1700, play: startCount, stop: stopCount });

    // Услуги: линия прочерчивает строку, за ней проявляются название и цена
    group($(".tool__head"), [["h2", "wipe"], ["p", "wipe", 90], [".classes", "fade", 180]]);
    group($(".tool__packages"), [["h3", "wipe"], [".package", "fade", 60, 90]]);
    each(".services .service", "row");
    group($(".request"), [["h3", "wipe"]]);

    // До и после: строки заголовка из-под маски
    group($(".compare__head"), [["h2", "lines"], ["p", "lines", 160]]);
    group($(".compare__scene"), [[".compare__label", "fade", 100, 120]]);

    // Студия: штора света сверху вниз
    group(studioHead, [["h2", "down"], ["p", "down", 120]]);
    each(".master", [[".slot", "down"], [".master__about", "fade", 160]]);

    // Отзывы: звёзды загораются, снимки проявляются, крупный отзыв — построчно
    group(reviewsHead, [["h2", "fade"], [".score__value", "fade", 80], [".stars svg", "fade", 160, 80], [".source", "fade", 480]]);
    group($(".review--main .slot"), [[$(".review--main .slot"), "fade"]]);
    group(quote, [[quote, "lines"]], { deep: true });
    each(".reviews__more .review", "fade");

    // Ход работы: разметка прочерчивается вниз, за ней шаг
    group($(".process__title"), [[$(".process__title"), "down"]]);
    each(".step__body", "down");

    // Расчёт: лампы загораются по одной, следом варианты
    group($(".quiz__intro"), [["h2", "fade"], ["p", "fade", 100]]);
    group($(".quiz__panel"), [[".quiz-lamps i", "fade", 0, 110], [".quiz-progress", "fade", 200], [".quiz-step--car .quiz-question", "fade", 120], [".quiz-car", "fade", 220, 90]]);

    // Вопросы: короткая ступенька
    group(faqHead, [["h2", "rise"], ["p", "rise", 60], [".faq__ask", "rise", 120]]);
    each(".question", "rise");

    // Финал: блик по снимку, заголовок из-под маски, контакты по очереди
    group(finalShot, [], { deep: true, time: 2100, play: function () { final.classList.add("is-lit"); }, stop: function () { final.classList.remove("is-lit"); } });
    group(finalCopy, [["h2", "lines"], [".final__text", "fade", 200], [".final__actions", "fade", 300]]);
    group(contacts, [["div", "fade", 0, 90]]);
  }

  function start(item, wait) {
    item.state = "in";
    offscreen.observe(item.watch);
    var last = item.time;
    item.parts.forEach(function (part) {
      var at = wait + part.wait;
      if (part.kind === "lines") {
        part.text = part.el.textContent;
        at = splitLines(part.el, at, move);
      }
      part.el.classList.remove("is-due");
      if (part.kind !== "lines" && part.kind !== "count") {
        part.el.classList.add("is-in", "is-in--" + part.kind);
        part.moves = show(part.el, part.kind, at);
      }
      last = Math.max(last, (at + 1000) * pace);
    });
    if (item.play) item.play();
    item.timer = setTimeout(function () { finish(item); }, last);
  }
  // Обычный вид без следов анимации: конечный кадр с ним совпадает
  function finish(item) {
    var played = item.state === "in";
    if (played) offscreen.unobserve(item.watch);
    item.state = "";
    clearTimeout(item.timer);
    Object.keys(sights).forEach(function (key) { sights[key].unobserve(item.watch); });
    item.parts.forEach(function (part) {
      part.el.classList.remove("is-due", "is-in", "is-in--" + part.kind);
      (part.moves || []).forEach(function (animation) { animation.cancel(); });
      part.moves = null;
      if (part.text) {
        part.el.textContent = part.text;
        highlight(part.el, part.el.dataset.accent);
      }
      part.text = "";
    });
    if (played && item.stop) item.stop();
  }

  var calmUntil = 0; // до этого момента показываем сразу: переход по ссылке, обновление страницы; Infinity — до первого жеста
  function meet(item, box, order) {
    if (item.state !== "due") return;
    if (box.bottom <= 0 || performance.now() < calmUntil) return finish(item);
    var name = item.screen.dataset.screen;
    order[name] = (order[name] || 0) + 1;
    start(item, Math.min(order[name] - 1, 6) * 70); // соседи, показавшиеся вместе, идут ступенькой
  }
  // Верхнее поле огромное: пролистанное мимо тоже считается встреченным
  function sight(margin) {
    return new IntersectionObserver(function (entries) {
      var order = {};
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        groups.forEach(function (item) { if (item.watch === entry.target) meet(item, entry.boundingClientRect, order); });
      });
    }, { rootMargin: "1000000px 0px " + margin + " 0px" });
  }
  var sights = { near: sight("-8%"), deep: sight("-28%") };
  // Однократные появления уже за краем экрана не требуют промежуточных кадров.
  var offscreen = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) return;
      groups.forEach(function (item) {
        if (item.watch === entry.target && item.state === "in") finish(item);
      });
    });
  });

  // Прокрутка остановилась: всё, что хоть краем на экране, появляется
  function settle() {
    var order = {};
    groups.filter(function (item) { return item.state === "due"; }).map(function (item) {
      return { item: item, box: item.watch.getBoundingClientRect() };
    }).forEach(function (pair) { if (pair.box.top < window.innerHeight) meet(pair.item, pair.box, order); });
  }
  var settleTimer = 0;
  function settleSoon() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 140);
  }

  function calm(ms) { calmUntil = performance.now() + ms; }
  function finishAll() { groups.forEach(function (item) { if (item.state) finish(item); }); }

  var moving = false;
  function arm(first) {
    if (still() !== moving) return; // ничего не поменялось
    moving = !still();
    finishAll();
    if (!moving) return;
    // Что уже на экране, не прячем
    var due = groups.filter(function (item) { return first || item.watch.getBoundingClientRect().top >= window.innerHeight; });
    due.forEach(function (item) {
      item.state = "due";
      item.parts.forEach(function (part) { part.el.classList.add("is-due"); });
      sights[item.deep ? "deep" : "near"].observe(item.watch);
    });
  }

  // Квиз собирается следом, в quiz.js
  document.addEventListener("DOMContentLoaded", function () {
    [[".tool__head h2", "для своей машины"], [".compare__head h2", "светом"], [".quiz__intro h2", "за минуту"], [".final__copy h2", "заблестит"]].forEach(function (entry) {
      var heading = $(entry[0]);
      if (!heading) return;
      heading.dataset.accent = entry[1];
      highlight(heading, entry[1]);
    });
    collect();
    var navigation = performance.getEntriesByType("navigation")[0];
    if (location.hash || (navigation && navigation.type !== "navigate")) {
      calmUntil = Infinity;
      window.addEventListener("load", function () {
        // Пришли по ссылке или после обновления: браузер ещё может досдвинуть страницу, когда догрузятся шрифты
        // и снимки. Пока посетитель сам ничего не сделал, всё, что оказалось на экране, показываем сразу
        document.fonts.ready.then(settleSoon);
      });
    }
    arm(true);
    Site.onMotion(function () { requestAnimationFrame(function () { arm(false); }); });
    window.addEventListener("scroll", settleSoon, { passive: true });
    window.addEventListener("resize", settleSoon);
    window.addEventListener("beforeprint", finishAll);
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (type) {
      window.addEventListener(type, function () { calmUntil = 0; }, { passive: true });
    });
    document.addEventListener("click", function (event) {
      if (event.target instanceof Element && event.target.closest('a[href^="#"]')) calm(500);
    });
    window.addEventListener("hashchange", function () { calm(300); settle(); });
    // С клавиатуры пришли к тому, что ещё не показано
    document.addEventListener("focusin", function (event) {
      groups.forEach(function (item) {
        if (item.state && item.parts.some(function (part) { return part.el.contains(event.target); }) &&
          (item.state === "due" || event.target.matches(":focus-visible"))) finish(item);
      });
    });
  });
})();
