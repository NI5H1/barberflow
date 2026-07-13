// js/settings.js
import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import {
  createModal, openModal, destroyModal,
  toast, confirm, setLoading,
  validateForm, showFieldError, clearFieldErrors,
} from "./ui.js";

let currentShop = null;
let session = null;

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando settings.js...");
  
  try {
    initLayout();

    session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    // Cargar datos de la barbería
    currentShop = await getOrCreateBarbershop(session.user.id);
    loadBarbershopData();
    loadAccountData();
    bindEvents();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

// ============================================
// CARGAR DATOS
// ============================================
function loadBarbershopData() {
  document.getElementById("shop_name").value = currentShop.name || "";
  document.getElementById("address").value = currentShop.address || "";
  document.getElementById("phone").value = currentShop.phone || "";
  document.getElementById("contact_email").value = currentShop.contact_email || "";
}

function loadAccountData() {
  document.getElementById("account-email").textContent = session.user.email;
  
  const createdAt = new Date(session.user.created_at).toLocaleDateString("es", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  document.getElementById("account-created").textContent = createdAt;
}

// ============================================
// GUARDAR DATOS DE BARBERÍA
// ============================================
async function handleSaveBarbershop(e) {
  e.preventDefault();
  
  const formData = {
    name: document.getElementById("shop_name").value.trim(),
    address: document.getElementById("address").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    contact_email: document.getElementById("contact_email").value.trim(),
  };

  if (!formData.name) {
    toast("El nombre de la barbería es obligatorio", "warning");
    return;
  }

  const { error } = await supabase
    .from("barbershops")
    .update(formData)
    .eq("id", currentShop.id);

  if (error) {
    toast("Error al guardar: " + error.message, "error");
    return;
  }

  currentShop = { ...currentShop, ...formData };
  toast("Datos de la barbería actualizados", "success");
  
  // Actualizar el nombre en el sidebar si existe
  const shopNameEl = document.querySelector("#shop-name");
  if (shopNameEl) {
    shopNameEl.textContent = formData.name;
  }
}

// ============================================
// CAMBIAR CONTRASEÑA
// ============================================
function handleChangePassword() {
  const modal = createModal({
    id: "password-modal",
    title: "Cambiar contraseña",
    content: `
      <form id="password-form" class="space-y-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Nueva contraseña *</label>
          <input type="password" name="new_password" class="input" placeholder="Mínimo 6 caracteres" required minlength="6" />
          <p class="text-xs text-muted mt-1">Debe tener al menos 6 caracteres</p>
        </div>

        <div>
          <label class="block text-sm text-secondary mb-1">Confirmar contraseña *</label>
          <input type="password" name="confirm_password" class="input" placeholder="Repite la contraseña" required />
        </div>

        <div class="flex justify-end gap-3 pt-4">
          <button type="button" class="btn-ghost" data-modal-close>Cancelar</button>
          <button type="submit" class="btn-primary">Actualizar contraseña</button>
        </div>
      </form>
    `,
    size: "md",
  });

  modal.querySelector("#password-form").addEventListener("submit", handlePasswordSubmit);
  openModal("password-modal");
}

async function handlePasswordSubmit(e) {
  e.preventDefault();
  const form = e.target;
  
  const newPassword = form.querySelector('[name="new_password"]').value;
  const confirmPassword = form.querySelector('[name="confirm_password"]').value;

  if (newPassword !== confirmPassword) {
    toast("Las contraseñas no coinciden", "error");
    return;
  }

  if (newPassword.length < 6) {
    toast("La contraseña debe tener al menos 6 caracteres", "error");
    return;
  }

  const submitBtn = form.querySelector('[type="submit"]');
  setLoading(submitBtn, true);

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  setLoading(submitBtn, false);

  if (error) {
    toast("Error al cambiar contraseña: " + error.message, "error");
    return;
  }

  destroyModal("password-modal");
  toast("Contraseña actualizada correctamente", "success");
}

// ============================================
// EVENTOS
// ============================================
function bindEvents() {
  document.getElementById("barbershop-form").addEventListener("submit", handleSaveBarbershop);
  document.getElementById("btn-change-password").addEventListener("click", handleChangePassword);
}