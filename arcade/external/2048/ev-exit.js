(function () {
  function back() {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: "ev-external", type: "back" }, location.origin);
    }
  }
  var b = document.getElementById("evExit");
  if (b) b.addEventListener("click", back);
})();
