(function () {
  var codes = {
    up: { key: "ArrowUp", keyCode: 38 },
    down: { key: "ArrowDown", keyCode: 40 },
    left: { key: "ArrowLeft", keyCode: 37 },
    right: { key: "ArrowRight", keyCode: 39 },
    fire: { key: "f", keyCode: 70 }
  };
  function send(type, spec) {
    var ev = new KeyboardEvent(type, { key: spec.key, bubbles: true, cancelable: true });
    Object.defineProperty(ev, "keyCode", { get: function () { return spec.keyCode; } });
    Object.defineProperty(ev, "which", { get: function () { return spec.keyCode; } });
    window.dispatchEvent(ev);
  }
  function bindHold(btn, name) {
    var spec = codes[name];
    var down = function (e) { e.preventDefault(); send("keydown", spec); btn.classList.add("held"); };
    var up = function (e) { e.preventDefault(); send("keyup", spec); btn.classList.remove("held"); };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
  }
  var pad = document.getElementById("evPad");
  ["up", "down", "left", "right", "fire"].forEach(function (name) {
    bindHold(pad.querySelector("[data-k=" + name + "]"), name);
  });
  pad.querySelector("[data-k=play]").addEventListener("pointerdown", function (e) {
    e.preventDefault();
    if (window.$ && $.setState) $.setState("play");
  });
  document.getElementById("evExit").addEventListener("click", function () {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: "ev-external", type: "back" }, location.origin);
    }
  });

  function fit() {
    var wrap = document.getElementById("wrap");
    if (!wrap) return;
    var padH = pad.offsetHeight || 0;
    var availW = window.innerWidth;
    var availH = window.innerHeight - padH;
    var scale = Math.min(availW / 820, availH / 620);
    wrap.style.marginLeft = "0px";
    wrap.style.marginTop = "0px";
    wrap.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
    wrap.style.top = (availH / 2) + "px";
  }
  window.addEventListener("resize", fit);
  setInterval(fit, 500);
  fit();

  // Touch taps on menus become mouse clicks the game already understands.
  var inner = document.getElementById("wrap-inner") || document.getElementById("wrap");
  function mouse(type, x, y) {
    var ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pageX: x, pageY: y });
    window.dispatchEvent(ev);
  }
  inner.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    mouse("mousemove", e.clientX, e.clientY);
    mouse("mousedown", e.clientX, e.clientY);
  });
  inner.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") return;
    mouse("mousemove", e.clientX, e.clientY);
  });
  inner.addEventListener("pointerup", function (e) {
    if (e.pointerType === "mouse") return;
    mouse("mouseup", e.clientX, e.clientY);
  });
})();
