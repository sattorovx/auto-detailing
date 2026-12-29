/* Квиз: расчёт стоимости в секции #quiz и в окне. Тексты — SETTINGS.quiz.
   Окно открывают все кнопки «Рассчитать» через Site.openQuote; цена — Site.quote,
   отправка — Site.sendRequest, текст сообщения — Site.requestLines. */
(function () {
  "use strict";

  var settings = window.SETTINGS;
  var words = settings.quiz;
  var Site = window.Site;
  var STEPS = ["car", "work", "contact"];
  var count = 0;

  // Снимки классов: вырезаны из фото студии, лежат в photos/quiz-<класс>.webp, 480×320
  var CAR_PHOTO = { width: 480, height: 320 };
  var CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
  var CAMERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13" r="3.2"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var PLANE = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><path d="M10 25v-3.2l2.6-1 2.2-4.2c.3-.6.9-1 1.6-1h7.4c.6 0 1.2.3 1.5.8l2.7 4.3 2 .9V25h-2.4a2.6 2.6 0 0 1-5.2 0h-5a2.6 2.6 0 0 1-5.2 0z"/></svg>';

  /* Элемент: текст всегда вставляется как текст, разметку дают только svg-константы выше. */
  function h(tag, attributes, children) {
    var el = document.createElement(tag);
    Object.keys(attributes || {}).forEach(function (name) {
      var value = attributes[name];
      if (value === false || value === null || value === undefined) return;
      el.setAttribute(name, value === true ? "" : value);
    });
    [].concat(children === undefined ? [] : children).forEach(function (child) {
      if (child !== null && child !== undefined) el.append(child);
    });
    return el;
  }
  function svg(markup, className) {
    var box = document.createElement("span");
    box.className = className;
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = markup;
    return box;
  }
  // Снимок класса грузится, когда карточка подошла к экрану; до того адреса у картинки нет, а место под неё занято в css.
  // Нет файла — остаётся пустая плашка, не битая картинка
  var carWatch = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      carWatch.unobserve(entry.target);
      entry.target.src = entry.target.dataset.src;
    });
  }, { rootMargin: "120% 0px" });
  function carPhoto(id) {
    var image = h("img", { alt: "", width: CAR_PHOTO.width, height: CAR_PHOTO.height, loading: "lazy", decoding: "async", "data-src": "photos/quiz-" + id + ".webp" });
    image.addEventListener("error", function () { image.remove(); });
    carWatch.observe(image);
    return h("span", { class: "quiz-car__pic", "aria-hidden": "true" }, image);
  }
  function find(list, id) { return list.find(function (item) { return item.id === id; }); }
  function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, function (all, key) { return values[key]; });
  }

  /* Поле телефона: +7 стоит с самого начала, дальше только 10 цифр номера.
     Семёрка из +7 в номер не входит, поэтому при удалении не превращается в его цифру. */
  function onlyDigits(value) { return value.replace(/\D/g, ""); }
  function formatPhone(digits) {
    var out = "+7 ";
    if (digits) out += "(" + digits.slice(0, 3);
    if (digits.length > 3) out += ") " + digits.slice(3, 6);
    if (digits.length > 6) out += "-" + digits.slice(6, 8);
    // Лишние цифры видны: номер из буфера молча не обрезаем
    if (digits.length > 8) out += "-" + digits.slice(8);
    return out;
  }
  function phoneField(input) {
    var shown = "";   // что стояло в поле до правки
    var number = "";  // цифры после +7
    var foreign = false; // вставлен номер другой страны: оставляем как есть и просим российский

    function put(caret) {
      shown = formatPhone(number);
      if (input.value !== shown) input.value = shown;
      if (caret === undefined || document.activeElement !== input) return;
      // Курсор — сразу за цифрой номера с этим порядковым номером
      var at = 3;
      for (var seen = 0; seen < caret && at < shown.length; at++) if (/\d/.test(shown[at])) seen++;
      input.setSelectionRange(at, at);
    }
    function set(value) {
      number = value;
      foreign = false;
      shown = "";
      if (number) put();
      else input.value = "";
    }

    input.addEventListener("focus", function () {
      if (input.value) return;
      number = "";
      put(0);
    });
    input.addEventListener("blur", function () { if (!number && !foreign) set(""); });
    input.addEventListener("input", function (event) {
      var value = input.value;
      if (foreign) {
        value = value.replace(/[^\d+()\- ]/g, "");
        if (/^\+[^7\d]*[0-689]/.test(value)) {
          if (value !== input.value) input.value = value;
          return;
        }
        foreign = false;
        shown = "";
        number = "";
      }
      // Что изменилось: head и tail остались на месте, между ними вставленный текст
      var caret = input.selectionStart === null ? value.length : input.selectionStart;
      var head = 0;
      while (head < caret && head < shown.length && value[head] === shown[head]) head++;
      var tail = 0;
      while (tail < value.length - caret && tail < shown.length - head && value[value.length - 1 - tail] === shown[shown.length - 1 - tail]) tail++;
      var text = value.slice(head, value.length - tail);
      var before = onlyDigits(shown.slice(2, Math.max(2, head)));
      var after = onlyDigits(shown.slice(Math.max(2, shown.length - tail)));

      if (!text) {
        // Стёрли скобку или дефис — стираем соседнюю цифру, иначе курсор застрянет
        if (value.length < shown.length && before + after === number) {
          if (event.inputType === "deleteContentForward") after = after.slice(1);
          else before = before.slice(0, -1);
        }
        number = before + after;
        return put(before.length);
      }

      var plus = text.lastIndexOf("+");
      var added = onlyDigits(text.slice(plus + 1));
      var withCode = plus >= 0 || (head === 1 && added.length > 1);
      if (withCode && added && added[0] !== "7") {
        foreign = true;
        number = "";
        input.value = shown = "+" + text.slice(plus + 1).replace(/[^\d()\- ]/g, "");
        return;
      }
      if ((withCode && added) || (added.length === 11 && /^[78]/.test(added))) added = added.slice(1);
      // Вставлен целый номер — он заменяет набранное
      if (added.length === 10) before = after = "";
      var next = before + added + after;
      // Привычные 8 или 7 перед номером: кодов на 79, 89 и 88 нет. Остальные 8… ясны на 11-й цифре
      if (/^([78]9|88)/.test(next) || (next.length === 11 && /^8[^0]/.test(next))) {
        next = next.slice(1);
        if (before) before = before.slice(1);
        else added = added.slice(1);
      }
      // Номер уже полный: лишняя цифра его не меняет
      if (next.length > 10 && number.length === 10) return put(before.length);
      number = next;
      put(before.length + added.length);
    });

    return {
      set: set,
      digits: function () { return number; },
      foreign: function () { return foreign; },
    };
  }

  /* target — выбор, с которым квиз открыли: { kind, id }, { serviceIds } или ничего.
     place: "section" | "dialog". */
  function createQuiz(options) {
    var id = "quiz-" + (++count);
    var state = { services: new Set(), consult: false, photos: [], reply: words.replies[0].id };
    var index = 0;
    var touched = false;
    var tried = {};
    var listeners = [];

    function take(target) {
      var ids = [];
      if (target && target.serviceIds) ids = target.serviceIds;
      else if (target && target.kind === "package") ids = find(settings.packages, target.id).includes;
      else if (target && target.kind === "service") ids = [target.id];
      state.services = new Set(ids);
      state.consult = false;
    }
    take(options.target);

    var form = h("form", { class: "quiz-form quiz-form--" + options.place, novalidate: true, "aria-label": words.dialogTitle });
    var lamps = h("div", { class: "quiz-lamps", "aria-hidden": "true" }, STEPS.map(function () { return h("i"); }));
    var progress = h("p", { class: "quiz-progress", "aria-live": "polite" });
    var steps = {};
    var errors = {};

    function step(name, question, hint) {
      var questionId = id + "-" + name;
      var box = h("div", { class: "quiz-step quiz-step--" + name, "data-step": name, role: "group", "aria-labelledby": questionId, hidden: true }, [
        h("h3", { class: "quiz-question", id: questionId, tabindex: "-1" }, question),
        hint ? h("p", { class: "quiz-hint" }, hint) : null,
      ]);
      steps[name] = box;
      return box;
    }
    function errorLine(name) {
      errors[name] = h("p", { class: "quiz-error", id: id + "-" + name + "-error", "aria-live": "polite" });
      return errors[name];
    }
    function choice(type, name, value, body, className) {
      var input = h("input", { type: type, name: id + "-" + name, value: value });
      return { input: input, el: h("label", { class: className }, [input].concat(body)) };
    }

    // ── 1. Машина ──
    var classInputs = {};
    var carStep = step("car", words.carQuestion);
    carStep.append(h("div", { class: "quiz-cars" }, settings.classes.map(function (item) {
      var option = choice("radio", "class", item.id, [
        carPhoto(item.id),
        h("span", { class: "quiz-car__name" }, words.classes[item.id] || item.label),
      ], "quiz-tile quiz-car");
      classInputs[item.id] = option.input;
      option.input.addEventListener("change", function () { Site.setClass(item.id); });
      return option.el;
    })));

    // ── 2. Что сделать ──
    var packageButtons = {};
    var serviceRows = {};
    var workStep = step("work", words.workQuestion);
    // Телефон: на экране один список — услуги или готовые сборки. Прячет второй mobile.css
    var workTabs = [["services", settings.texts.tabServices], ["packages", words.packagesLabel]].map(function (item) {
      var tab = h("button", { type: "button", "data-tab": item[0] }, item[1]);
      tab.addEventListener("click", function () { showTab(item[0]); });
      return tab;
    });
    function showTab(name) {
      workStep.dataset.tab = name;
      workTabs.forEach(function (tab) { tab.setAttribute("aria-pressed", String(tab.dataset.tab === name)); });
    }
    // Открыли с готовой сборкой — сразу видно, что она отмечена
    showTab(options.target && options.target.kind === "package" ? "packages" : "services");
    workStep.append(
      h("div", { class: "quiz-tabs", role: "group", "aria-label": settings.messages.tabsLabel }, workTabs),
      h("p", { class: "quiz-group" }, words.packagesLabel),
      h("div", { class: "quiz-packages" }, settings.packages.map(function (item) {
        var price = h("span", { class: "quiz-package__price" });
        var button = h("button", { type: "button", class: "quiz-package", "data-package": item.id, "aria-pressed": "false" }, [
          h("span", { class: "quiz-package__name" }, item.name),
          price,
          h("span", { class: "quiz-package__contents" }, item.contents),
        ]);
        button.addEventListener("click", function () {
          // Нажатие на выбранный пакет снимает его, добавленные сверх него услуги остаются
          var on = button.getAttribute("aria-pressed") === "true";
          if (on) item.includes.forEach(function (serviceId) { state.services.delete(serviceId); });
          else state.services = new Set(item.includes);
          state.consult = false;
          changedWork();
        });
        packageButtons[item.id] = { el: button, price: price };
        return button;
      })),
      h("p", { class: "quiz-group" }, words.servicesLabel)
    );
    var list = h("div", { class: "quiz-services" });
    settings.services.forEach(function (item) {
      var price = h("span", { class: "quiz-check__price" });
      var option = choice("checkbox", "work", item.id, [
        svg(CHECK, "quiz-mark"),
        h("span", { class: "quiz-check__name" }, item.name),
        price,
      ], "quiz-check");
      option.input.addEventListener("change", function () {
        if (option.input.checked) state.services.add(item.id);
        else state.services.delete(item.id);
        if (option.input.checked) state.consult = false;
        changedWork();
      });
      serviceRows[item.id] = { el: option.el, input: option.input, price: price };
      list.append(option.el);
    });
    var consult = choice("checkbox", "work", "consult", [svg(CHECK, "quiz-mark"), h("span", { class: "quiz-check__name" }, words.consult)], "quiz-check quiz-check--consult");
    consult.input.addEventListener("change", function () {
      state.consult = consult.input.checked;
      if (state.consult) state.services.clear();
      changedWork();
    });
    list.append(consult.el);
    workStep.append(list);
    errorLine("work"); // стоит у кнопки «Дальше»: в окне полоса с ней закрыла бы ошибку под списком

    function changedWork() {
      touched = true;
      refresh();
    }

    // ── 3. Ориентир, фото и контакт ──
    var contactStep = step("contact", "");
    var forLine = contactStep.querySelector(".quiz-question");
    var price = h("p", { class: "quiz-price" });
    var rows = h("dl", { class: "quiz-rows" });
    var priceNote = h("p", { class: "quiz-note" });
    var phoneId = id + "-phone";
    var phone = h("input", {
      type: "tel", id: phoneId, name: "phone", inputmode: "tel", autocomplete: "tel",
      placeholder: "+7 (___) ___-__-__", maxlength: "64", class: "quiz-input",
      "aria-describedby": phoneId + "-hint " + id + "-phone-error",
    });
    // Фото машины: только превью в браузере. В демо снимки никуда не уходят
    var photoMax = words.photosMax || 5;
    var photoInput = h("input", { type: "file", accept: "image/*", multiple: true, id: id + "-photos", class: "quiz-photos__input" });
    var photoList = h("ul", { class: "quiz-photos__list" });
    var photoNote = h("p", { class: "quiz-field__hint", id: id + "-photos-hint" }, fill(words.photosHint, { max: photoMax }));
    var photoButton = h("label", { for: id + "-photos", class: "quiz-photos__add", "aria-describedby": id + "-photos-hint" }, [svg(CAMERA, "quiz-photos__icon"), words.photos]);
    photoInput.addEventListener("change", function () {
      var files = Array.from(photoInput.files || []).filter(function (file) { return /^image\//.test(file.type); });
      var room = photoMax - state.photos.length;
      files.slice(0, Math.max(0, room)).forEach(function (file) {
        state.photos.push({ file: file, url: URL.createObjectURL(file) });
      });
      photoNote.textContent = files.length > room ? fill(words.photosFull, { max: photoMax }) : fill(words.photosHint, { max: photoMax });
      photoInput.value = "";
      drawPhotos();
    });
    function drawPhotos() {
      photoList.replaceChildren.apply(photoList, state.photos.map(function (item, i) {
        var remove = h("button", { type: "button", class: "quiz-photos__remove", "aria-label": words.photosRemove }, svg(CROSS, ""));
        remove.addEventListener("click", function () {
          URL.revokeObjectURL(item.url);
          state.photos.splice(i, 1);
          photoNote.textContent = fill(words.photosHint, { max: photoMax });
          drawPhotos();
          photoInput.focus();
        });
        return h("li", { class: "quiz-photos__item" }, [h("img", { src: item.url, alt: "" }), remove]);
      }));
      photoList.hidden = !state.photos.length;
      photoButton.hidden = state.photos.length >= photoMax;
    }
    function clearPhotos() {
      state.photos.forEach(function (item) { URL.revokeObjectURL(item.url); });
      state.photos = [];
      drawPhotos();
    }
    drawPhotos();
    var consent = h("input", { type: "checkbox", name: id + "-consent", "aria-describedby": id + "-consent-error " + id + "-demo" });
    var submit = h("button", { type: "submit", class: "quiz-submit origin-button" }, words.submit);
    contactStep.append(
      h("div", { class: "quiz-estimate" }, [price, rows, priceNote]),
      h("div", { class: "quiz-fields" }, [
        h("div", { class: "quiz-field quiz-photos" }, [photoInput, photoButton, photoList, photoNote]),
        h("div", { class: "quiz-field" }, [
          h("label", { for: phoneId, class: "quiz-label" }, words.phone),
          phone,
          h("p", { class: "quiz-field__hint", id: phoneId + "-hint" }, words.phoneHint),
          errorLine("phone"),
        ]),
        h("div", { class: "quiz-field", role: "radiogroup", "aria-labelledby": id + "-reply" }, [
          h("p", { class: "quiz-label", id: id + "-reply" }, words.reply),
          h("div", { class: "quiz-replies" }, words.replies.map(function (item) {
            var option = choice("radio", "reply", item.id, [h("span", {}, item.label)], "quiz-reply");
            option.input.defaultChecked = item.id === state.reply;
            option.input.addEventListener("change", function () { state.reply = item.id; });
            return option.el;
          })),
        ]),
        h("div", { class: "quiz-field" }, [
          h("label", { class: "quiz-check quiz-consent" }, [consent, svg(CHECK, "quiz-mark"), h("span", { class: "quiz-check__name" }, words.consent)]),
          errorLine("consent"),
          h("p", { class: "quiz-demo", id: id + "-demo" }, words.demo),
          h("button", { type: "button", class: "policy-link quiz-policy", "data-policy": true }, settings.messages.policy.link),
        ]),
      ]),
      submit,
      errorLine("send")
    );

    var phoneValue = phoneField(phone);
    phone.addEventListener("input", function () { if (tried.contact) checkContact(false); });
    consent.addEventListener("change", function () { if (tried.contact) checkContact(false); });

    // ── Спасибо и пример сообщения ──
    var doneStep = step("done", words.thanksTitle);
    var message = h("div", { class: "quiz-message" });
    var photoAsk = h("p", { class: "quiz-hint" }, words.thanksPhoto); // не нужен, если фото уже приложены
    var again = h("button", { type: "button", class: "quiz-again" }, words.again);
    doneStep.append(
      h("p", { class: "quiz-thanks" }, words.thanks),
      photoAsk,
      h("p", { class: "quiz-group quiz-example" }, words.exampleTitle),
      h("div", { class: "quiz-chat" }, [
        h("p", { class: "quiz-chat__from" }, [svg(PLANE, "quiz-chat__icon"), words.messageFrom]),
        message,
      ]),
      h("div", { class: "quiz-actions" }, [
        h("a", {
          class: "origin-button quiz-want",
          href: settings.author.telegram + "?text=" + encodeURIComponent(settings.author.draft),
          target: "_blank", rel: "noopener",
        }, settings.messages.wantButton),
        again,
      ])
    );
    again.addEventListener("click", restart);

    // ── Навигация ──
    var back = h("button", { type: "button", class: "quiz-back" }, words.back);
    var sum = h("p", { class: "quiz-sum" }, [h("span", { class: "quiz-sum__label" }, words.sum), h("span", { class: "quiz-sum__value" })]);
    var next = h("button", { type: "button", class: "quiz-next origin-button" }, words.next);
    var nav = h("div", { class: "quiz-nav" }, [errors.work, back, sum, next]);

    form.append(h("div", { class: "quiz-head" }, [lamps, progress]), carStep, workStep, contactStep, doneStep, nav);

    back.addEventListener("click", function () { go(index - 1); });
    next.addEventListener("click", forward);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (STEPS[index] === "contact") send();
      else if (index < STEPS.length) forward();
    });

    function forward() {
      var name = STEPS[index];
      tried[name] = true;
      if (!valid(name)) {
        refresh();
        var first = Array.from(steps[name].querySelectorAll("input")).find(function (input) { return input.getClientRects().length; });
        if (first) first.focus({ preventScroll: true }); // ошибка у кнопки остаётся на экране
        return;
      }
      go(index + 1);
    }

    function valid(name) {
      if (name === "work") return state.consult || state.services.size > 0;
      return true;
    }

    function setError(name, text) {
      errors[name].textContent = text || "";
      var input = name === "phone" ? phone : name === "consent" ? consent : null;
      if (input) {
        if (text) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
      }
    }

    /* Проверка контакта. focus — поставить фокус на первое поле с ошибкой. */
    function checkContact(focus) {
      var digits = phoneValue.digits();
      var phoneError = phoneValue.foreign() ? words.phoneForeign : !digits.length ? words.phoneEmpty : digits.length !== 10 ? words.phoneShort : "";
      var consentError = consent.checked ? "" : words.consentError;
      setError("phone", phoneError);
      setError("consent", consentError);
      if (focus && phoneError) phone.focus();
      else if (focus && consentError) consent.focus();
      return !phoneError && !consentError;
    }

    var sending = false;
    function send() {
      tried.contact = true;
      if (sending || !checkContact(true)) return;
      var digits = phoneValue.digits();
      var request = {
        classId: Site.getClass(),
        serviceIds: state.consult ? [] : orderedServices(),
        consult: state.consult,
        photos: state.photos.length,
        phone: formatPhone(digits),
        reply: state.reply,
      };
      sending = true;
      setError("send", "");
      submit.setAttribute("aria-busy", "true");
      submit.textContent = words.sending;
      // Site.sendRequest берётся в момент отправки: сюда подключают настоящий Telegram
      Site.sendRequest(request).then(function (result) {
        showMessage(result && result.lines ? result.lines : Site.requestLines(request));
        photoAsk.hidden = request.photos > 0;
        // Телефон нигде не остаётся: ни в поле, ни в памяти браузера
        phoneValue.set("");
        consent.checked = false;
        clearPhotos();
        go(STEPS.length);
      }, function () {
        setError("send", words.sendError);
      }).then(function () {
        sending = false;
        submit.removeAttribute("aria-busy");
        submit.textContent = words.submit;
      });
    }

    function showMessage(lines) {
      var time = new Date();
      var clock = String(time.getHours()).padStart(2, "0") + ":" + String(time.getMinutes()).padStart(2, "0");
      message.replaceChildren(
        h("p", { class: "quiz-message__head" }, words.messageHead),
        h("dl", {}, lines.map(function (line) {
          return h("div", {}, [h("dt", {}, line.label), h("dd", {}, line.value)]);
        })),
        h("p", { class: "quiz-message__time" }, h("time", {}, clock))
      );
    }

    function restart() {
      take(null);
      clearPhotos();
      state.reply = words.replies[0].id;
      tried = {};
      touched = false;
      form.reset();
      Object.keys(errors).forEach(function (name) { setError(name, ""); });
      go(0);
    }

    function orderedServices() {
      return settings.services.map(function (item) { return item.id; }).filter(function (serviceId) { return state.services.has(serviceId); });
    }

    // ── Отрисовка ──
    function go(to, quiet) {
      index = Math.max(0, Math.min(to, STEPS.length));
      var name = STEPS[index] || "done";
      Object.keys(steps).forEach(function (key) { steps[key].hidden = key !== name; });
      form.dataset.step = name;
      refresh();
      if (quiet) return;
      var question = steps[name].querySelector(".quiz-question");
      question.focus({ preventScroll: true });
      // Новый шаг виден с начала: в окне листаем окно, в секции — страницу
      var top = form.getBoundingClientRect().top;
      if (options.place === "dialog") {
        var dialog = form.closest("dialog");
        if (dialog) dialog.scrollTop = 0;
      } else if (top < 0 || top > window.innerHeight * 0.6) {
        form.scrollIntoView({ block: "start", behavior: Site.reducedMotion() ? "instant" : "smooth" });
      }
    }

    function refresh() {
      var classId = Site.getClass();
      var ids = orderedServices();
      var set = Site.quote(ids, classId);
      var done = index >= STEPS.length;

      Object.keys(classInputs).forEach(function (key) { classInputs[key].checked = key === classId; });
      settings.packages.forEach(function (item) {
        packageButtons[item.id].price.textContent = Site.fromPrice(item.prices[classId]);
        packageButtons[item.id].el.setAttribute("aria-pressed", String(!state.consult && set.packageId === item.id));
      });
      settings.services.forEach(function (item) {
        var row = serviceRows[item.id];
        var absorbed = set.absorbed.includes(item.id);
        row.input.checked = state.services.has(item.id);
        row.el.classList.toggle("is-absorbed", absorbed);
        row.price.textContent = absorbed
          ? words.absorbed[set.counted.includes("ceramic") ? "ceramic" : "restore"]
          : Site.fromPrice(item.prices[classId]);
      });
      consult.input.checked = state.consult;
      setError("work", STEPS[index] === "work" && tried.work && !valid("work") ? words.workError : "");

      writeEstimate(set, classId);

      // Шаг и сколько осталось
      Array.from(lamps.children).forEach(function (lamp, i) {
        lamp.classList.toggle("is-on", i < index || done);
        lamp.classList.toggle("is-current", i === index);
      });
      var left = STEPS.length - 1 - index;
      var spoken = fill(words.progressSpoken, { n: index + 1, total: STEPS.length });
      progress.replaceChildren(
        h("span", { "aria-hidden": "true" }, fill(words.progress, { n: index + 1, total: STEPS.length })),
        h("span", { class: "visually-hidden" }, spoken),
        " · " + fill(words.left[left === 0 ? 0 : left === 1 ? 1 : 2], { left: left })
      );
      if (done) progress.replaceChildren();
      progress.hidden = done;
      back.hidden = index === 0 || done;
      next.hidden = index >= STEPS.length - 1;
      nav.hidden = done;
      var hasSum = !state.consult && ids.length > 0 && index < 2;
      sum.hidden = !hasSum;
      if (hasSum) sum.lastChild.textContent = Site.fromPrice(set.total);
    }

    function writeEstimate(set, classId) {
      var forClass = fill(words.priceFor, { "class": words.classFor[classId] });
      if (state.consult || !set.counted.length) {
        forLine.textContent = words.consultTitle;
        price.hidden = true;
        price.textContent = "";
        rows.replaceChildren();
        priceNote.textContent = words.consultText;
        return;
      }
      var parts = [];
      var lines = [];
            if (set.packageId) {
        var item = find(settings.packages, set.packageId);
        parts.push("«" + item.name + "»");
        lines.push([settings.messages.quote.packageTitle + " «" + item.name + "»",
          item.contents,
          Site.fromPrice(item.prices[classId])]);
      }
      (set.packageId ? set.extras : set.counted).forEach(function (serviceId) {
        var service = find(settings.services, serviceId);
        parts.push(service.short);
        lines.push([service.name, [service.duration, service.warranty && settings.messages.quote.warranty.toLowerCase() + " " + service.warranty].filter(Boolean).join(" · "), Site.fromPrice(service.prices[classId])]);
      });
      set.absorbed.forEach(function (serviceId) {
        lines.push([find(settings.services, serviceId).name, "", words.absorbed[set.counted.includes("ceramic") ? "ceramic" : "restore"]]);
      });
      forLine.textContent = forClass;
      price.hidden = false;
      price.textContent = Site.fromPrice(set.total);
      rows.replaceChildren.apply(rows, lines.map(function (line) {
        return h("div", {}, [
          h("dt", {}, [line[0], line[1] ? h("span", {}, line[1]) : null]),
          h("dd", {}, line[2]),
        ]);
      }));
      priceNote.textContent = words.priceNote;
    }

    listeners.push(Site.onClass(refresh));
    // Из блока услуг с выбранными услугами окно открывается сразу на шаге с телефоном
    var startAtContact = options.target && options.target.startAt === "contact" && state.services.size > 0;
    go(startAtContact ? STEPS.indexOf("contact") : 0, true);

    return {
      el: form,
      /* Выбор из блока услуг, пока посетитель сам не трогал этот шаг */
      offer: function (ids) {
        if (touched || index > 1) return;
        state.services = new Set(ids);
        refresh();
      },
      destroy: function () { listeners.forEach(function (off) { off(); }); clearPhotos(); },
    };
  }

  // ── Окно: его открывают все «Рассчитать» ──
  Site.useQuote(function (target) {
    var quiz = createQuiz({ target: target, place: "dialog" });
    Site.openDialog({ title: words.dialogTitle, content: [quiz.el], className: "site-dialog--quiz", onClose: quiz.destroy });
  });

  // ── Секция ближе к концу страницы ──
  var section = document.getElementById("quiz");
  if (!section) return;
  var quiz = createQuiz({ place: "section" });
  section.append(
    h("div", { class: "quiz__intro" }, [
      h("h2", {}, words.title),
      h("p", {}, words.text),
    ]),
    h("div", { class: "quiz__panel" }, quiz.el)
  );

  // Что отмечено в блоке услуг, то уже отмечено и здесь
  function chosenAbove() {
    return Array.from(document.querySelectorAll("[data-screen=services] .services input:checked")).map(function (input) { return input.value; });
  }
  new IntersectionObserver(function (entries) {
    if (entries.some(function (entry) { return entry.isIntersecting; })) quiz.offer(chosenAbove());
  }, { rootMargin: "0px 0px -20% 0px" }).observe(section);
})();
