(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const request = window.CBTAuth.request;
  const heading = $("account-heading");
  const form = $("account-form");
  const password = $("account-password");
  const recovery = $("account-recovery");
  const submit = $("account-submit");
  const status = $("account-status");
  let user = null;
  let ready = false;
  let pending = false;
  let newCode = "";
  const mode = () => ({ "#signup": "signup", "#recover": "recover" }[location.hash] || "login");

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle("account-status-error", isError);
  }

  function render() {
    const current = mode();
    const signup = current === "signup";
    const reset = current === "recover";
    $("account-kicker").textContent = user && !newCode ? "Student dashboard" : "Student account";
    heading.textContent = newCode ? "Save your recovery code" : user ? "My Papers" : reset ? "Reset your password" : signup ? "Create your account" : "Log in to SM9 CBT";
    $("account-lede").textContent = newCode ? "This code is only shown once." : user ? `Signed in as ${user.username}` : reset
      ? "Enter your recovery code and choose a new password of at least 15 characters." : signup
        ? "Pick a username and a password of at least 15 characters. No email required."
        : "Use your username and password. No email address required.";
    form.hidden = !ready || !!user || !!newCode;
    $("account-dashboard").hidden = !user || !!newCode;
    $("account-recovery-result").hidden = !newCode;
    $("account-new-code").textContent = newCode;
    $("account-guest-note").hidden = !!user || !!newCode;
    $("account-recovery-field").hidden = !reset;
    recovery.required = reset;
    $("account-password-label").textContent = reset ? "New password" : "Password";
    password.autocomplete = signup || reset ? "new-password" : "current-password";
    password.minLength = signup || reset ? 15 : 0;
    submit.textContent = reset ? "Reset password" : signup ? "Create account" : "Log in";
    $("account-login-link").hidden = current === "login";
    $("account-signup-link").hidden = current !== "login";
    $("account-recover-link").hidden = current !== "login";
  }

  function describe(error) {
    return error instanceof TypeError ? "Couldn’t reach the account server. Try again, or continue as a guest." : error.message;
  }

  async function loadSession() {
    try {
      ({ user } = await request("session"));
      ready = true;
      showStatus("");
    } catch (error) { showStatus(describe(error), true); }
    render();
  }

  window.addEventListener("hashchange", () => {
    if (pending || newCode) return;
    password.value = "";
    recovery.value = "";
    if (ready) showStatus("");
    render();
    heading.focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!ready || pending) return;
    const action = mode();
    pending = submit.disabled = true;
    showStatus("One moment…");
    try {
      const result = await request(action, {
        username: $("account-username").value,
        password: password.value,
        ...(action === "recover" ? { recoveryCode: recovery.value } : {}),
      });
      user = result.user || null;
      newCode = result.recoveryCode || "";
      form.reset();
      showStatus("");
      render();
      heading.focus();
    } catch (error) { showStatus(describe(error), true); }
    finally { pending = submit.disabled = false; }
  });

  $("account-code-done").addEventListener("click", () => {
    newCode = "";
    history.replaceState(null, "", "#login");
    render();
    if (!user) showStatus("Password reset. Log in with your new password.");
    heading.focus();
  });

  const logout = $("account-sign-out");
  logout.addEventListener("click", async () => {
    logout.disabled = true;
    showStatus("Logging out…");
    try {
      await request("logout");
      user = null;
      history.replaceState(null, "", "#login");
      render();
      showStatus("You’re logged out.");
      heading.focus();
    } catch (error) { showStatus(describe(error), true); }
    finally { logout.disabled = false; }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted && !newCode) loadSession();
  });
  render();
  loadSession();
})();
