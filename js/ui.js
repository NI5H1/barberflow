// js/ui.js

// ============================================
// SISTEMA DE MODALES
// ============================================
export function createModal({ id = "modal", title = "", content = "", size = "md" } = {}) {
  const sizes = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };

  const modal = document.createElement("div");
  modal.id = id;
  modal.className = "hidden fixed inset-0 z-50 overflow-y-auto";
  modal.innerHTML = `
    <div class="flex min-h-screen items-center justify-center p-4">
      <!-- Overlay -->
      <div class="modal-overlay fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" data-modal-close></div>
      
      <!-- Contenido -->
      <div class="modal-content relative w-full ${sizes[size]} bg-surface-alt border border-slate-800 rounded-xl shadow-2xl animate-fade-in">
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h3 class="text-lg font-semibold text-slate-100">${title}</h3>
          <button class="modal-close p-1 rounded-lg hover:bg-surface-raised text-slate-400 hover:text-slate-100" data-modal-close>
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <!-- Body -->
        <div class="modal-body px-6 py-4">${content}</div>
      </div>
    </div>
  `;

  const titleEl = modal.querySelector("h3");
  if (titleEl) {
    titleEl.className = "text-xl font-semibold text-primary";
  }

  document.body.appendChild(modal);

  // Cerrar al hacer click en overlay o botón X
  modal.querySelectorAll("[data-modal-close]").forEach((el) => {
    el.addEventListener("click", () => closeModal(id));
  });

  // Cerrar con ESC
  const escHandler = (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closeModal(id);
      document.removeEventListener("keydown", escHandler);
    }
  };
  document.addEventListener("keydown", escHandler);

  return modal;
}

export function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
  }
}

export function destroyModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.remove();
    document.body.style.overflow = "";
  }
}

// ============================================
// SISTEMA DE TOASTS
// ============================================
let toastContainer = null;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "toast-container";
    toastContainer.className = "fixed top-4 right-4 z-[100] space-y-2 pointer-events-none";
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function toast(message, type = "info", duration = 4000) {
  const container = getToastContainer();

  const colors = {
    success: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
    error: "bg-red-500/10 border-red-500/30 text-red-300",
    warning: "bg-amber-500/10 border-amber-500/30 text-amber-300",
    info: "bg-brand-500/10 border-brand-500/30 text-brand-300",
  };

  const icons = {
    success: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`,
    error: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`,
    warning: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`,
    info: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
  };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg border backdrop-blur-sm shadow-lg animate-fade-in ${colors[type]}`;
  toast.innerHTML = `${icons[type]}<span class="text-sm font-medium">${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";
    toast.style.transition = "all 0.3s";
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ============================================
// CONFIRMACIÓN
// ============================================
export function confirm({
  title = "¿Estás seguro?",
  message = "Esta acción no se puede deshacer.",
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  type = "danger", // danger | warning | info
} = {}) {
  return new Promise((resolve) => {
    const colors = {
      danger: "bg-red-500 hover:bg-red-600",
      warning: "bg-amber-500 hover:bg-amber-600",
      info: "bg-brand-500 hover:bg-brand-400",
    };

    const modalId = "confirm-modal-" + Date.now();
    createModal({
      id: modalId,
      title,
      size: "sm",
      content: `
        <p class="text-slate-300 mb-6">${message}</p>
        <div class="flex justify-end gap-3">
          <button class="btn-ghost" data-action="cancel">${cancelText}</button>
          <button class="px-4 py-2 rounded-lg text-surface font-semibold text-white ${colors[type]}" data-action="confirm">${confirmText}</button>
        </div>
      `,
    });

    openModal(modalId);

    const modal = document.getElementById(modalId);
    modal.querySelector('[data-action="cancel"]').addEventListener("click", () => {
      destroyModal(modalId);
      resolve(false);
    });
    modal.querySelector('[data-action="confirm"]').addEventListener("click", () => {
      destroyModal(modalId);
      resolve(true);
    });
  });
}

// ============================================
// LOADING STATE
// ============================================
export function setLoading(button, isLoading) {
  if (!button) return;
  const originalContent = button.dataset.originalContent || button.innerHTML;

  if (isLoading) {
    button.dataset.originalContent = originalContent;
    button.disabled = true;
    button.innerHTML = `
      <svg class="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
      </svg>
      <span class="ml-2">Procesando...</span>
    `;
    button.classList.add("opacity-75", "cursor-not-allowed");
  } else {
    button.disabled = false;
    button.innerHTML = originalContent;
    button.classList.remove("opacity-75", "cursor-not-allowed");
  }
}

// ============================================
// VALIDACIÓN DE FORMULARIOS
// ============================================
export function validateForm(form, rules) {
  const errors = {};
  const formData = new FormData(form);

  for (const [field, fieldRules] of Object.entries(rules)) {
    const value = formData.get(field)?.toString().trim() || "";

    if (fieldRules.required && !value) {
      errors[field] = fieldRules.message || "Este campo es obligatorio";
      continue;
    }

    if (value && fieldRules.minLength && value.length < fieldRules.minLength) {
      errors[field] = `Mínimo ${fieldRules.minLength} caracteres`;
      continue;
    }

    if (value && fieldRules.pattern && !fieldRules.pattern.test(value)) {
      errors[field] = fieldRules.message || "Formato inválido";
      continue;
    }

    if (value && fieldRules.custom && !fieldRules.custom(value, formData)) {
      errors[field] = fieldRules.message || "Valor inválido";
    }
  }

  return errors;
}

export function showFieldError(form, fieldName, message) {
  const input = form.querySelector(`[name="${fieldName}"]`);
  if (!input) return;

  input.classList.add("border-red-500", "focus:ring-red-500");

  let errorEl = input.parentElement.querySelector(".field-error");
  if (!errorEl) {
    errorEl = document.createElement("p");
    errorEl.className = "field-error text-xs text-red-400 mt-1";
    input.parentElement.appendChild(errorEl);
  }
  errorEl.textContent = message;
}

export function clearFieldErrors(form) {
  form.querySelectorAll(".field-error").forEach((el) => el.remove());
  form.querySelectorAll("input, select, textarea").forEach((el) => {
    el.classList.remove("border-red-500", "focus:ring-red-500");
  });
}

// ============================================
// UTILIDADES
// ============================================
export function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("es", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(dateString) {
  return new Date(dateString).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTime(dateString) {
  return `${formatDate(dateString)} · ${formatTime(dateString)}`;
}

export function statusBadge(status) {
  const styles = {
    pending: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    confirmed: "bg-blue-500/10 text-blue-700 border-blue-500/30",
    completed: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    cancelled: "bg-red-500/10 text-red-700 border-red-500/30",
  };
  const labels = {
    pending: "Pendiente",
    confirmed: "Confirmada",
    completed: "Completada",
    cancelled: "Cancelada",
  };
  return `<span class="inline-flex px-2 py-1 text-xs rounded-full border ${styles[status]}">${labels[status]}</span>`;
}