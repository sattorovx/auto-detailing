(function () {
  "use strict";

  var SELECTOR = ".origin-button";
  var active = null;
  function isDisabled(button) {
    return button.disabled || button.getAttribute("aria-busy") === "true" || button.getAttribute("aria-disabled") === "true";
  }

  function setSize(button, x, y) {
    var w = button.offsetWidth;
    var h = button.offsetHeight;
    var radius = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    button.style.setProperty("--ob-size", Math.ceil(radius * 2) + "px");
  }

  // Если текст в кнопке сменился, пока она залита, круг подстраивается
  var observer = "ResizeObserver" in window
    ? new ResizeObserver(function () {
        if (active) setSize(active.button, active.x, active.y);
      })
    : null;

  function fill(button, event) {
    var rect = button.getBoundingClientRect();
    var x = event ? event.clientX - rect.left : rect.width / 2;
    var y = event ? event.clientY - rect.top : rect.height / 2;

    if (active && active.button !== button) clear(active.button);
    active = { button: button, x: x, y: y };
    button.style.setProperty("--ob-x", x + "px");
    button.style.setProperty("--ob-y", y + "px");
    setSize(button, x, y);
    button.classList.add("is-filled");
    if (observer) {
      observer.disconnect();
      observer.observe(button);
    }
  }

  function point(button, event) {
    if (isDisabled(button)) return;
    button.classList.add("is-pointed");
    fill(button, event);
  }

  function clear(button) {
    button.classList.remove("is-filled", "is-pointed");
    if (active && active.button === button) {
      active = null;
      if (observer) observer.disconnect();
    }
  }

  // Событие приходит и от вложенных элементов: реагируем только на саму кнопку
  function on(type, handler) {
    document.addEventListener(type, function (event) {
      var target = event.target;
      if (target instanceof Element && target.matches(SELECTOR)) handler(target, event);
    }, true);
  }

  on("pointerenter", function (button, event) {
    if (event.pointerType === "touch") {
      // Касание: заливка из-под пальца в режиме fill, остальное — только отклик нажатия
      if (!isDisabled(button)) fill(button, event);
      return;
    }
    point(button, event);
  });
  // Нажатие переносит центр круга: после него заливка стягивается к точке нажатия
  on("pointerdown", function (button, event) {
    if (event.button === 0 && !isDisabled(button)) fill(button, event);
  });
  on("pointerleave", clear);
  on("pointercancel", clear);
  on("focus", function (button) {
    if (button.matches(":focus-visible") && !button.matches(":hover")) point(button);
  });
  on("blur", clear);
})();
