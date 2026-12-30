(function () {
  function key(type, name, code) {
    var ev = new KeyboardEvent(type, { key: name, code: code, bubbles: true, cancelable: true });
    document.dispatchEvent(ev);
  }
  function bindHold(btn, name, code) {
    var down = function (e) { e.preventDefault(); key("keydown", name, code); btn.classList.add("held"); };
    var up = function (e) { e.preventDefault(); key("keyup", name, code); btn.classList.remove("held"); };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
  }
  function bindTap(btn, name, code) {
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      key("keydown", name, code);
      key("keyup", name, code);
    });
  }
  function exit() {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: "ev-external", type: "back" }, location.origin);
    }
  }
  var bar = document.getElementById("evPad");
  bindHold(bar.querySelector("[data-k=left]"), "ArrowLeft", "ArrowLeft");
  bindHold(bar.querySelector("[data-k=right]"), "ArrowRight", "ArrowRight");
  bindHold(bar.querySelector("[data-k=jump]"), "ArrowUp", "ArrowUp");
  bindTap(bar.querySelector("[data-k=swap]"), " ", "Space");
  bindTap(bar.querySelector("[data-k=start]"), "Enter", "Enter");
  document.getElementById("evExit").addEventListener("click", exit);
})();
