/* Фотографии машины. Есть ли файл, проверяет загрузкой картинки: fetch по file:// не работает.
   Имена: photos/<пара>-clean.webp и -dirty.webp шириной 1920, рядом <имя>-960.webp для телефона. */
(function () {
  "use strict";

  var DIR = "photos/";
  var pairs = window.SETTINGS.photos || [];
  var known = {}; // адрес → Promise: адрес, если файл есть, иначе null

  function probe(url) {
    known[url] = known[url] || new Promise(function (done) {
      var image = new Image();
      image.onload = function () {
        image.decode().then(function () { done(url); }, function () { done(url); });
      };
      image.onerror = function () { done(null); };
      image.src = url;
    });
    return known[url];
  }

  // small — сначала версия 960; нет её — большая
  function find(name, small) {
    var large = DIR + name + ".webp";
    if (!small) return probe(large);
    return probe(DIR + name + "-960.webp").then(function (url) { return url || probe(large); });
  }

  // Пара годится, только когда есть оба снимка
  function loadPair(id, small) {
    return Promise.all([find(id + "-clean", small), find(id + "-dirty", small)]).then(function (urls) {
      return urls[0] && urls[1] ? { id: id, clean: urls[0], dirty: urls[1] } : null;
    });
  }

  /* Первый экран: у пары с роликом вместо снимков первый и последний кадр самого ролика —
     машина в них стоит ровно так же. Нет этих файлов — обычные снимки. */
  function loadHero(id, small) {
    var pair = pairs.find(function (item) { return item.id === id; });
    if (!pair || !pair.video) return loadPair(id, small);
    return Promise.all(["first", "last", "wall"].map(function (name) {
      var base = "media/" + id + "-" + name;
      if (!small || name === "wall") return probe(base + ".webp");
      return probe(base + "-960.webp").then(function (url) { return url || probe(base + ".webp"); });
    })).then(function (urls) {
      return urls.every(Boolean) ? { id: id, dirty: urls[0], clean: urls[1], wall: urls[2] } : loadPair(id, small);
    });
  }

  /* Ставит кадр 16:9 шириной width так, чтобы точка focus (проценты кадра) попала в (x, y),
     и считает, насколько растворить края: край внутри экрана уходит в фон, край за экраном — нет. */
  function place(width, focus, x, y, box, keepCovered) {
    var height = width * 9 / 16;
    var left = x - width * focus[0] / 100;
    var top = y - height * focus[1] / 100;
    if (keepCovered) {
      left = Math.max(Math.min(0, box.width - width), Math.min(Math.max(0, box.width - width), left));
      top = Math.max(Math.min(0, box.height - height), Math.min(Math.max(0, box.height - height), top));
    }
    return { left: left, top: top, width: width, height: height };
  }
  function fade(el, at, box) {
    function edge(gap, size, limit) { return Math.max(0, Math.min(limit, gap / size * 8)) * 100 + "%"; }
    el.style.setProperty("--fade-left", edge(at.left, at.width, 0.14));
    el.style.setProperty("--fade-right", edge(box.width - at.left - at.width, at.width, 0.14));
    el.style.setProperty("--fade-top", edge(at.top, at.height, 0.16));
    el.style.setProperty("--fade-bottom", edge(box.height - at.top - at.height, at.height, 0.24));
  }

  window.Photos = {
    pairs: pairs,
    pair: function (id) { return pairs.find(function (item) { return item.id === id; }) || pairs[0]; },
    find: find,
    loadPair: loadPair,
    loadHero: loadHero,
    place: place,
    fade: fade,
  };

  // Снимок первого экрана запрашиваем сразу, не дожидаясь остальных скриптов
  if (window.Look.get("photos")) loadHero(window.Look.get("heroPhoto"), window.innerWidth < 900);
})();
