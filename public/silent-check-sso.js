(() => {
  "use strict";
  const allowedOrigin = window.location.origin;
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(window.location.href, allowedOrigin);
  }
})();
