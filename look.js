/* Значения из settings.js определяют оформление сайта. */
(function () {
  "use strict";

  // Если из settings.js убрали строку, работает значение отсюда
  var BASE = {
    motion: true, scrollLength: 2, scrollLengthPhone: 1,
    photos: true, heroPhoto: "hero-1", comparePhoto: "compare-1", servicesPhoto: "hero-1", workPhotos: true,
    headingFont: "TikTok Sans", headingSize: 100, textSize: 100, headingWeight: 400,
    heroCaps: true, buttonCaps: false,
    heroLine2: "#F2C230", heroSize1: 100, heroSize2: 100, heroWeight1: 700, heroWeight2: 550,
    theme: "graphite", sectionThemes: {},
    quoteFont: "TikTok Sans", contactFont: "TikTok Sans", buttonRadius: 12, contactRadius: 12,
    buttonStyle: "pure", accent: "#F8D329",
    barButtonWidth: 100, barButtonHeight: 100, buttonWidth: 100, buttonHeight: 100,
    contactButtonWidth: 100, contactButtonHeight: 100,
    heroSize: 100, heroX: 0, heroY: 0, servicesSize: 100, compareSize: 100, compareX: 0, compareY: 0,
    brightness: 100, contrast: 100, shade: 60,
    spacing: 100, radius: 8, pageWidth: 100,
    buttonSpeed: 100, messenger: true,
  };
  var FONTS = {
    "TikTok Sans": { scale: 0.86, weight: 500, min: 400, max: 700, file: "tiktok-sans" },
    "Manrope": { scale: 1, weight: 500, min: 400, max: 700, file: "manrope" },
    "Onest": { scale: 0.98, weight: 500, min: 400, max: 700, file: "onest" },
    "Golos Text": { scale: 0.98, weight: 500, min: 400, max: 700, file: "golos-text" },
    "Raleway": { scale: 1, weight: 500, min: 400, max: 700, file: "raleway" },
    "Playfair Display": { scale: 0.96, weight: 500, min: 400, max: 700, file: "playfair-display" },
  };
  var THEMES = [
    { value: "graphite", label: "Тёмный графит" },
    { value: "graphite2", label: "Графитовый" },
    { value: "cosmos", label: "Космос" },
    { value: "coal", label: "Угольный" },
  ];
  var HEX = /^#[0-9a-f]{6}$/i;
  function channel(hex, from) { var c = parseInt(hex.slice(from, from + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function luminance(hex) { return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5); }
  function contrast(a, b) { var x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // Цвет текста на кнопке: тёмный сайта, если на нём не ниже 4,5, иначе белый или чёрный
  function inkFor(hex) {
    var options = ["#1F2428", "#FFFFFF", "#000000"];
    return options.find(function (ink) { return contrast(hex, ink) >= 4.5; }) || options[2];
  }

  var root = document.documentElement;
  var initial = Object.assign({}, BASE, window.SETTINGS.tweaks);
  var values = Object.assign({}, initial);
  var listeners = [];

  function link(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var el = document.createElement("link");
    el.rel = "stylesheet";
    el.href = href;
    document.head.append(el);
  }

  function known(theme) { return THEMES.some(function (entry) { return entry.value === theme; }); }
  // Белый — только для отдельных секций, кроме первого экрана: его ролик снят в тёмном боксе
  function knownFor(section, theme) { return known(theme) || (theme === "light" && section !== "hero"); }

  // lighter — насколько тоньше: заголовок первого экрана крупный, ему хватает тонкого начертания
  function weight(font, lighter) {
    return Math.min(font.max, Math.max(font.min, font.weight + values.headingWeight - 400 - (lighter || 0)));
  }

  // Строки заголовка первого экрана: 700 и 550, но в пределах того, что есть у выбранного шрифта
  function clamp(font, wanted) { return Math.min(font.max, Math.max(font.min, wanted)); }

  // Фон секции ставится атрибутом data-theme; секции без своего фона берут фон сайта с <html>
  function applySections() {
    var own = values.sectionThemes || {};
    document.querySelectorAll("[data-screen]").forEach(function (section) {
      var theme = own[section.dataset.screen];
      if (knownFor(section.dataset.screen, theme)) section.dataset.theme = theme;
      else delete section.dataset.theme;
    });
  }

  function apply() {
    ["headingFont", "quoteFont", "contactFont"].forEach(function (key) {
      if (!Object.hasOwn(FONTS, values[key])) values[key] = BASE[key];
      link("shared/fonts/" + FONTS[values[key]].file + ".css");
    });
    if (!known(values.theme)) values.theme = BASE.theme;
    values.sectionThemes = Object.fromEntries(Object.entries(values.sectionThemes || {}).filter(function (entry) { return knownFor(entry[0], entry[1]); }));
    if (!["pure", "cut", "satin", "asymmetric", "soft"].includes(values.buttonStyle)) values.buttonStyle = BASE.buttonStyle;
    var font = FONTS[values.headingFont] || FONTS["TikTok Sans"];

    var accent = HEX.test(values.accent) ? values.accent : BASE.accent;
    var ink = inkFor(accent);
    var line2 = HEX.test(values.heroLine2) ? values.heroLine2 : BASE.heroLine2;
    var plain = values.brightness === 100 && values.contrast === 100;
    var variables = {
      "--accent": "#FAD911",
      "--quote-color": accent,
      "--quote-ink": ink,
      "--quote-tint": ink === "#FFFFFF" ? "#000" : "#fff",
      "--quote-edge": contrast(accent, "#24292E") >= 3 ? accent : "#DFE6EB",
      "--hero-line2": line2,
      "--hero-w1": clamp(font, values.heroWeight1),
      "--hero-w2": clamp(font, values.heroWeight2),
      "--hero-size1": values.heroSize1 / 100 + "em",
      "--hero-size2": values.heroSize2 / 100 + "em",
      "--quote-font": '"' + values.quoteFont + '", sans-serif',
      "--contact-font": '"' + values.contactFont + '", sans-serif',
      "--quote-radius": values.buttonRadius + "px",
      "--contact-radius": values.contactRadius + "px",
      "--h": values.headingSize / 100 * font.scale,
      "--t": values.textSize / 100,
      "--s": values.spacing / 100,
      "--bar-width": values.barButtonWidth / 100,
      "--bar-height": values.barButtonHeight / 100,
      "--cta-width": values.buttonWidth / 100,
      "--cta-height": values.buttonHeight / 100,
      "--contact-width": values.contactButtonWidth / 100,
      "--contact-height": values.contactButtonHeight / 100,
      "--display-weight": weight(font),
      "--hero-weight": weight(font, 100),
      "--track": (font.track || 0) + "em",
      "--font-display": '"' + values.headingFont + '", "Geologica", sans-serif',
      "--radius": values.radius + "px",
      "--page": values.pageWidth / 100,
      "--shade": values.shade / 100,
      "--ob-speed": values.buttonSpeed / 100,
      "--photo-filter": plain ? "none" : "brightness(" + values.brightness + "%) contrast(" + values.contrast + "%)",
      "--services-size": values.servicesSize / 100,
      "--compare-size": values.compareSize / 100,
      "--compare-x": values.compareX,
      "--compare-y": values.compareY,
    };
    Object.keys(variables).forEach(function (name) { root.style.setProperty(name, variables[name]); });
    root.dataset.theme = known(values.theme) ? values.theme : "graphite";
    root.dataset.buttonStyle = values.buttonStyle;
    root.classList.toggle("hero-caps", values.heroCaps);
    root.classList.toggle("button-caps", values.buttonCaps);
    root.classList.toggle("no-messenger", !values.messenger);
    applySections();
  }

  function set(changes) {
    Object.assign(values, changes);
    apply();
    listeners.forEach(function (listener) { listener(Object.keys(changes)); });
  }

  apply();
  /* Панель «Твики» лежит вне папки сайта, на GitHub её нет. Она открывается только
     у файлов на своём компьютере и только по адресу index.html?tweaks. */
  if (location.protocol === "file:" && new URLSearchParams(location.search).has("tweaks")) {
    document.addEventListener("DOMContentLoaded", function () {
      var panel = document.createElement("script");
      panel.src = "../твики/panel.js";
      document.body.append(panel);
    });
  }
  // Секций ещё нет, пока читается <head>
  document.addEventListener("DOMContentLoaded", applySections);

  window.Look = {
    get: function (key) { return values[key]; },
    all: function () { return Object.assign({}, values); },
    initial: initial,
    set: set,
    onChange: function (listener) { listeners.push(listener); },
    link: link,
    fonts: FONTS,
    themes: THEMES,
    contrast: contrast,
    ink: inkFor,
    weight: function (name) { return weight(FONTS[name] || FONTS["TikTok Sans"]); },
  };
})();
