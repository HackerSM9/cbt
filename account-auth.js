/* Same-origin account API. The browser never receives a JS-readable session token. */
(function () {
  "use strict";

  async function request(action, body) {
    const response = await fetch(`/api/auth/${action}`, {
      method: action === "session" ? "GET" : "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.headers.get("Content-Type")?.includes("application/json")) {
      throw new Error("Username accounts aren’t available on this site yet.");
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Couldn’t complete that request. Please try again.");
    return data;
  }

  window.CBTAuth = Object.freeze({ request });
})();
