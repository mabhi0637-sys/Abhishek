window.ADMIN_PROFILE = {
  owner: "ABHISHEK MISHRA",
  role: "ADMIN",
  terminalTitle: "ADMIN TERMINAL"
};

window.applyAdminIdentity = function () {
  const hero = document.querySelector(".admin-hero");
  const tag = document.querySelector(".admin-tag");
  const brand = document.querySelector(".brand-title");
  const badge = document.querySelector(".admin-badge");
  if (hero) hero.textContent = window.ADMIN_PROFILE.owner;
  if (tag) tag.textContent = window.ADMIN_PROFILE.terminalTitle;
  if (brand) brand.textContent = "✈️ " + window.ADMIN_PROFILE.owner;
  if (badge) badge.textContent = window.ADMIN_PROFILE.role;
};
