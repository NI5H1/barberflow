// js/layout.js
export function initLayout() {
  const sidebar   = document.getElementById("sidebar");
  const toggleBtn = document.getElementById("sidebar-toggle");
  const overlay   = document.getElementById("sidebar-overlay");
  const themeBtn  = document.getElementById("theme-toggle");
  const userMenu  = document.getElementById("user-menu");
  const userEmail = document.getElementById("user-email");
  const userAvatar = document.querySelector("#user-btn .w-8");

  // --- Sidebar toggle (móvil) ---
  toggleBtn?.addEventListener("click", () => {
    sidebar.classList.toggle("-translate-x-full");
    overlay?.classList.toggle("hidden");
  });
  overlay?.addEventListener("click", () => {
    sidebar.classList.add("-translate-x-full");
    overlay.classList.add("hidden");
  });

  // --- Tema oscuro/claro (persistente) ---
  const savedTheme = localStorage.getItem("theme") || "dark";
  document.documentElement.classList.toggle("dark", savedTheme === "dark");

  themeBtn?.addEventListener("click", () => {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
  });

  // --- Menú de usuario ---
  const userBtn = document.getElementById("user-btn");
  userBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    userMenu?.classList.toggle("hidden");
  });
  document.addEventListener("click", () => userMenu?.classList.add("hidden"));

  // --- Avatar dinámico con primera letra del email ---
  if (userEmail && userAvatar) {
    const observer = new MutationObserver(() => {
      const email = userEmail.textContent.trim();
      if (email && email !== "usuario@barber.com") {
        const initial = email.charAt(0).toUpperCase();
        userAvatar.textContent = initial;
      }
    });
    
    observer.observe(userEmail, { childList: true, characterData: true, subtree: true });
  }
}