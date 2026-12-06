(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  $("load-account-nav").addEventListener("click", (event) => {
    if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (($("json-input").value.trim() || $("file-input").files?.length) &&
        !window.confirm("Leaving for your account will clear the paper loaded on this page. Continue?")) {
      event.preventDefault();
    }
  });

  let checkId = 0;
  function checkSession() {
    const id = ++checkId;
    const render = (signedIn) => {
      if (id !== checkId) return;
      $("load-login").hidden = signedIn;
      $("load-signup").hidden = signedIn;
      $("load-my-papers").hidden = !signedIn;
    };
    window.CBTAuth.request("session").then(({ user }) => render(!!user)).catch(() => render(false));
  }

  checkSession();
  window.addEventListener("pageshow", (event) => { if (event.persisted) checkSession(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkSession(); });
})();
