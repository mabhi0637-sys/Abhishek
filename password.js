window.RADAR_ACCESS_KEY = "abhi123";

window.initPasswordLock = function (onUnlocked) {
  function verify() {
    const input = document.getElementById("passInput");
    const card = document.getElementById("lockCard");
    const err = document.getElementById("errMsg");
    if (!input || !card || !err) return;

    if (input.value === window.RADAR_ACCESS_KEY) {
      err.textContent = "";
      document.getElementById("lockScreen").style.display = "none";
      document.getElementById("appShell").style.display = "flex";
      if (typeof onUnlocked === "function") onUnlocked();
    } else {
      err.textContent = "Access Denied — Wrong Password!";
      card.classList.remove("shake");
      void card.offsetWidth;
      card.classList.add("shake");
      input.value = "";
      input.focus();
    }
  }

  const btn = document.getElementById("unlockBtn");
  const inp = document.getElementById("passInput");
  if (btn) btn.onclick = verify;
  if (inp) {
    inp.onkeydown = function (e) {
      if (e.key === "Enter") verify();
    };
  }
};
