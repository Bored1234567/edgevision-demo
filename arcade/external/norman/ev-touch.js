(function () {
  var codes = {
    up: { key: "ArrowUp", keyCode: 38 },
    down: { key: "ArrowDown", keyCode: 40 },
    enter: { key: "Enter", keyCode: 13 },
    space: { key: " ", keyCode: 32 }
  };
  function send(name) {
    var spec = codes[name];
    var ev = new KeyboardEvent("keydown", { key: spec.key, bubbles: true, cancelable: true });
    Object.defineProperty(ev, "keyCode", { get: function () { return spec.keyCode; } });
    Object.defineProperty(ev, "which", { get: function () { return spec.keyCode; } });
    window.dispatchEvent(ev);
    if (typeof window.onkeydown === "function") window.onkeydown(ev);
  }
  var pad = document.getElementById("evPad");
  pad.querySelector("[data-k=raise]").addEventListener("pointerdown", function (e) { e.preventDefault(); send("space"); });
  pad.querySelector("[data-k=up]").addEventListener("pointerdown", function (e) { e.preventDefault(); send("up"); });
  pad.querySelector("[data-k=down]").addEventListener("pointerdown", function (e) { e.preventDefault(); send("down"); });
  pad.querySelector("[data-k=choose]").addEventListener("pointerdown", function (e) { e.preventDefault(); send("enter"); });
  document.getElementById("evExit").addEventListener("click", function () {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: "ev-external", type: "back" }, location.origin);
    }
  });
  function fit() {
    var canvas = document.getElementById("c");
    if (!canvas) return;
    var padH = pad.offsetHeight || 0;
    var scale = Math.min(window.innerWidth / canvas.width, (window.innerHeight - padH) / canvas.height);
    canvas.style.width = Math.floor(canvas.width * scale) + "px";
    canvas.style.height = Math.floor(canvas.height * scale) + "px";
  }
  window.addEventListener("resize", fit);
  setInterval(fit, 400);
  fit();
})();
