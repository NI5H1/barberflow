// js/barberos.js
import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import {
  createModal, openModal, destroyModal,
  toast, confirm, setLoading,
  validateForm, showFieldError, clearFieldErrors,
} from "./ui.js";

let currentShop = null;
let allBarbers = [];

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando barberos.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    await loadBarbers();
    bindEvents();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

// ============================================
// CARGAR BARBEROS
// ============================================
async function loadBarbers() {
  const { data, error } = await supabase
    .from("barbers")
    .select("*")
    .eq("shop_id", currentShop.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error cargando barberos:", error);
    toast("Error cargando barberos", "error");
    return;
  }

  allBarbers = data || [];
  renderBarbers();
  updateStats();
}

// ============================================
// ESTADÍSTICAS
// ============================================
function updateStats() {
  const total = allBarbers.length;
  const active = allBarbers.filter(b => b.is_active).length;
  const inactive = total - active;

  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-active").textContent = active;
  document.getElementById("stat-inactive").textContent = inactive;
}

// ============================================
// RENDERIZAR TABLA
// ============================================
function renderBarbers() {
  const tbody = document.getElementById("barbers-tbody");
  const search = document.getElementById("search-input").value.toLowerCase();
  const statusFilter = document.getElementById("filter-status").value;

  let filtered = allBarbers.filter(b => {
    if (search && !b.name.toLowerCase().includes(search)) return false;
    if (statusFilter === "active" && !b.is_active) return false;
    if (statusFilter === "inactive" && b.is_active) return false;
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="px-4 py-12 text-center text-muted">
          <svg class="w-12 h-12 mx-auto mb-3 text-muted opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-3a4 4 0 100-8 4 4 0 000 8z"/>
          </svg>
          <p class="font-medium">No hay barberos</p>
          <p class="text-sm mt-1">Agrega tu primer barbero para empezar</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(b => `
    <tr class="hover:bg-surface-raised/50 transition">
      <td class="px-4 py-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-brand-500/20 flex items-center justify-center text-brand-600 font-semibold">
            ${b.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p class="font-medium text-primary">${b.name}</p>
            <p class="text-xs text-muted">Agregado ${new Date(b.created_at).toLocaleDateString("es")}</p>
          </div>
        </div>
      </td>
      <td class="px-4 py-3">
        <div class="text-sm">
          <p class="text-secondary">${b.email || '<span class="text-muted">—</span>'}</p>
          <p class="text-xs text-muted">${b.phone || '<span class="text-muted">—</span>'}</p>
        </div>
      </td>
      <td class="px-4 py-3">
        ${b.is_active 
          ? '<span class="inline-flex px-2 py-1 text-xs rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">Activo</span>'
          : '<span class="inline-flex px-2 py-1 text-xs rounded-full bg-red-500/10 text-red-600 border border-red-500/30">Inactivo</span>'
        }
      </td>
      <td class="px-4 py-3 text-right">
        <div class="inline-flex gap-1">
          <button onclick="window.toggleBarberStatus('${b.id}', ${b.is_active})" 
            class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-amber-500" 
            title="${b.is_active ? 'Desactivar' : 'Activar'}">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              ${b.is_active 
                ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/>'
                : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>'
              }
            </svg>
          </button>
          <button onclick="window.editBarber('${b.id}')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-brand-400" title="Editar">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
          </button>
          <button onclick="window.deleteBarber('${b.id}')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-red-400" title="Eliminar">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a2 2 0 012-2h2a2 2 0 012 2v3"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

// ============================================
// FORMULARIO
// ============================================
function getFormHTML(barber = null) {
  const isEdit = !!barber;

  return `
    <form id="barber-form" class="space-y-4">
      <div>
        <label class="block text-sm text-secondary mb-1">Nombre completo *</label>
        <input type="text" name="name" value="${barber?.name || ""}" class="input" placeholder="Ej: Juan Pérez" required />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Email</label>
          <input type="email" name="email" value="${barber?.email || ""}" class="input" placeholder="email@ejemplo.com" />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Teléfono</label>
          <input type="tel" name="phone" value="${barber?.phone || ""}" class="input" placeholder="+34 600 000 000" />
        </div>
      </div>

      <div class="flex items-center gap-3">
        <input type="checkbox" name="is_active" id="is_active" ${barber?.is_active !== false ? "checked" : ""} class="rounded border-default bg-surface-raised" />
        <label for="is_active" class="text-sm text-secondary">Barbero activo</label>
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn-ghost" data-modal-close>Cancelar</button>
        <button type="submit" class="btn-primary">${isEdit ? "Guardar cambios" : "Crear barbero"}</button>
      </div>
    </form>
  `;
}

// ============================================
// MODALES
// ============================================
function openCreateModal() {
  const modal = createModal({
    id: "barber-modal",
    title: "Nuevo barbero",
    content: getFormHTML(),
    size: "md",
  });

  modal.querySelector("#barber-form").addEventListener("submit", handleCreate);
  openModal("barber-modal");
}

function openEditModal(barberId) {
  const barber = allBarbers.find(b => b.id === barberId);
  if (!barber) return;

  const modal = createModal({
    id: "barber-modal",
    title: "Editar barbero",
    content: getFormHTML(barber),
    size: "md",
  });

  modal.querySelector("#barber-form").addEventListener("submit", (e) => handleUpdate(e, barberId));
  openModal("barber-modal");
}

// ============================================
// VALIDACIÓN
// ============================================
function validateBarber(form) {
  return validateForm(form, {
    name: { 
      required: true, 
      message: "El nombre es obligatorio" 
    },
    email: {
      custom: (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      message: "Email inválido",
    },
  });
}

// ============================================
// CREAR
// ============================================
async function handleCreate(e) {
  e.preventDefault();
  const form = e.target;
  clearFieldErrors(form);

  const errors = validateBarber(form);
  if (Object.keys(errors).length) {
    for (const [field, msg] of Object.entries(errors)) showFieldError(form, field, msg);
    toast("Revisa los campos marcados", "warning");
    return;
  }

  const submitBtn = form.querySelector('[type="submit"]');
  setLoading(submitBtn, true);

  const fd = new FormData(form);
  
  const payload = {
    shop_id: currentShop.id,
    name: fd.get("name").trim(),
    email: fd.get("email").trim() || null,
    phone: fd.get("phone").trim() || null,
    is_active: fd.get("is_active") === "on",
  };

  const { data, error } = await supabase
    .from("barbers")
    .insert(payload)
    .select();

  setLoading(submitBtn, false);

  if (error) {
    toast("Error al crear: " + error.message, "error");
    return;
  }
  
  destroyModal("barber-modal");
  toast("Barbero creado correctamente", "success");
  await loadBarbers();
}

// ============================================
// ACTUALIZAR
// ============================================
async function handleUpdate(e, id) {
  e.preventDefault();
  const form = e.target;
  clearFieldErrors(form);

  const errors = validateBarber(form);
  if (Object.keys(errors).length) {
    for (const [field, msg] of Object.entries(errors)) showFieldError(form, field, msg);
    toast("Revisa los campos marcados", "warning");
    return;
  }

  const submitBtn = form.querySelector('[type="submit"]');
  setLoading(submitBtn, true);

  const fd = new FormData(form);
  const payload = {
    name: fd.get("name").trim(),
    email: fd.get("email").trim() || null,
    phone: fd.get("phone").trim() || null,
    is_active: fd.get("is_active") === "on",
  };

  const { error } = await supabase
    .from("barbers")
    .update(payload)
    .eq("id", id);
    
  setLoading(submitBtn, false);

  if (error) {
    toast("Error al actualizar: " + error.message, "error");
    return;
  }

  destroyModal("barber-modal");
  toast("Barbero actualizado", "success");
  await loadBarbers();
}

// ============================================
// CAMBIAR ESTADO
// ============================================
async function toggleBarberStatus(id, currentStatus) {
  const newStatus = !currentStatus;
  const action = newStatus ? "activar" : "desactivar";
  
  const ok = await confirm({
    title: `¿${action.charAt(0).toUpperCase() + action.slice(1)} este barbero?`,
    message: newStatus 
      ? "El barbero volverá a estar disponible para asignar citas."
      : "El barbero no aparecerá como opción al crear citas, pero sus datos se conservan.",
    confirmText: `Sí, ${action}`,
    type: "info",
  });
  
  if (!ok) return;

  const { error } = await supabase.from("barbers").update({ is_active: newStatus }).eq("id", id);
  if (error) {
    toast("Error: " + error.message, "error");
    return;
  }
  
  toast(`Barbero ${newStatus ? "activado" : "desactivado"}`, "success");
  await loadBarbers();
}

// ============================================
// ELIMINAR
// ============================================
async function deleteBarber(id) {
  const barber = allBarbers.find(b => b.id === id);
  
  const ok = await confirm({
    title: "¿Eliminar este barbero?",
    message: `Se eliminará a "${barber?.name}" permanentemente. Las citas asignadas quedarán sin barbero.`,
    confirmText: "Sí, eliminar",
    type: "danger",
  });
  if (!ok) return;

  const { error } = await supabase.from("barbers").delete().eq("id", id);
  if (error) {
    toast("Error al eliminar: " + error.message, "error");
    return;
  }
  
  toast("Barbero eliminado", "success");
  await loadBarbers();
}

// ============================================
// EVENTOS
// ============================================
function bindEvents() {
  document.getElementById("btn-new-barber").addEventListener("click", openCreateModal);
  document.getElementById("search-input").addEventListener("input", renderBarbers);
  document.getElementById("filter-status").addEventListener("change", renderBarbers);
}

// Exponer funciones globales
window.editBarber = openEditModal;
window.deleteBarber = deleteBarber;
window.toggleBarberStatus = toggleBarberStatus;