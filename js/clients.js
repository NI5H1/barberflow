// js/clients.js
import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import {
  createModal, openModal, destroyModal,
  toast, confirm, setLoading,
  validateForm, showFieldError, clearFieldErrors,
  statusBadge,
} from "./ui.js";

let currentShop = null;
let allClients = [];

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando clients.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    await loadClients();
    bindEvents();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

// ============================================
// CARGAR CLIENTES
// ============================================
async function loadClients() {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("shop_id", currentShop.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error cargando clientes:", error);
    toast("Error cargando clientes", "error");
    return;
  }

  allClients = data || [];
  renderClients();
  updateStats();
}

// ============================================
// ESTADÍSTICAS
// ============================================
function updateStats() {
  const total = allClients.length;
  
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const newThisMonth = allClients.filter(c => new Date(c.created_at) >= firstDayOfMonth).length;
  
  const withEmail = allClients.filter(c => c.email && c.email.trim() !== "").length;

  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-new").textContent = newThisMonth;
  document.getElementById("stat-with-email").textContent = withEmail;
}

// ============================================
// RENDERIZAR TABLA
// ============================================
function renderClients() {
  const tbody = document.getElementById("clients-tbody");
  const search = document.getElementById("search-input").value.toLowerCase();

  let filtered = allClients.filter(c => {
    if (!search) return true;
    return (
      c.name.toLowerCase().includes(search) ||
      (c.phone && c.phone.toLowerCase().includes(search)) ||
      (c.email && c.email.toLowerCase().includes(search))
    );
  });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-4 py-12 text-center text-muted">
          <svg class="w-12 h-12 mx-auto mb-3 text-muted opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
          </svg>
          <p class="font-medium">No hay clientes</p>
          <p class="text-sm mt-1">Agrega tu primer cliente para empezar</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(c => `
  <tr class="hover:bg-surface-raised/50 transition" data-client-id="${c.id}">
    <td class="px-4 py-3">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-full bg-brand-500/20 flex items-center justify-center text-brand-600 font-semibold">
          ${c.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <p class="font-medium text-primary">${c.name}</p>
        </div>
      </div>
    </td>
    <td class="px-4 py-3">
      <div class="text-sm">
        <p class="text-secondary">${c.phone || '<span class="text-muted">—</span>'}</p>
        <p class="text-xs text-muted">${c.email || '<span class="text-muted">—</span>'}</p>
      </div>
    </td>
    <td class="px-4 py-3">
      <p class="text-sm text-secondary max-w-xs truncate">${c.notes || '<span class="text-muted">—</span>'}</p>
    </td>
    <td class="px-4 py-3 text-sm text-muted">
      ${new Date(c.created_at).toLocaleDateString("es", { day: "2-digit", month: "short", year: "numeric" })}
    </td>
    <td class="px-4 py-3 text-right">
      <div class="inline-flex gap-1">
        <button class="btn-history p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-brand-400" title="Ver historial">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </button>
        <button class="btn-edit p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-brand-400" title="Editar">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
        </button>
        <button class="btn-delete p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-red-400" title="Eliminar">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a2 2 0 012-2h2a2 2 0 012 2v3"/></svg>
        </button>
      </div>
    </td>
  </tr>
`).join("");

  attachRowEventListeners();
}

function attachRowEventListeners() {
  const rows = document.querySelectorAll("#clients-tbody tr[data-client-id]");
  
  rows.forEach(row => {
    const clientId = row.dataset.clientId;
    
    const btnHistory = row.querySelector(".btn-history");
    if (btnHistory) {
      btnHistory.addEventListener("click", (e) => {
        e.stopPropagation();
        viewHistory(clientId);
      });
    }
    
    const btnEdit = row.querySelector(".btn-edit");
    if (btnEdit) {
      btnEdit.addEventListener("click", (e) => {
        e.stopPropagation();
        openEditModal(clientId);
      });
    }
    
    const btnDelete = row.querySelector(".btn-delete");
    if (btnDelete) {
      btnDelete.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteClient(clientId);
      });
    }
  });
}

// ============================================
// VER HISTORIAL DEL CLIENTE (CORREGIDO)
// ============================================
async function viewHistory(clientId) {
  console.log("📖 Abriendo historial de cliente:", clientId);
  
  const client = allClients.find(c => c.id === clientId);
  if (!client) {
    console.error("❌ Cliente no encontrado:", clientId);
    toast("Cliente no encontrado", "error");
    return;
  }

  // 🆕 FIX: Destruir cualquier modal de historial previo antes de crear uno nuevo
  destroyModal("history-modal");
  destroyModal("history-loading");

  // Mostrar modal de carga
  createModal({
    id: "history-loading",
    title: "Cargando historial...",
    content: `<div class="flex justify-center py-8"><svg class="animate-spin w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg></div>`,
    size: "xl",
  });
  openModal("history-loading");

  // Cargar citas del cliente
  const { data: appointments, error } = await supabase
    .from("appointments")
    .select("*, barbers(name)")
    .eq("client_id", clientId)
    .order("starts_at", { ascending: false });

  // Destruir el modal de carga
  destroyModal("history-loading");

  if (error) {
    console.error("Error al cargar historial:", error);
    toast("Error al cargar historial: " + error.message, "error");
    return;
  }

  const citas = appointments || [];
  console.log(`✅ Citas encontradas para ${client.name}:`, citas.length);

  // Calcular stats
  const totalVisitas = citas.filter(c => c.status === "completed").length;
  const totalGastado = citas
    .filter(c => c.status === "completed")
    .reduce((sum, c) => sum + (parseFloat(c.price) || 0), 0);
  const ultimaVisita = citas.length > 0 ? citas[0].starts_at : null;

  // Calcular días desde la última visita
  let diasDesdeUltima = null;
  if (ultimaVisita) {
    const ahora = new Date();
    const ultima = new Date(ultimaVisita);
    diasDesdeUltima = Math.floor((ahora - ultima) / (1000 * 60 * 60 * 24));
  }

  // Formatear última visita
  let ultimaVisitaText = "Sin visitas";
  if (ultimaVisita) {
    const fecha = new Date(ultimaVisita).toLocaleDateString("es", { day: "2-digit", month: "short", year: "numeric" });
    ultimaVisitaText = diasDesdeUltima === 0 ? "Hoy" : diasDesdeUltima === 1 ? "Ayer" : `Hace ${diasDesdeUltima} días (${fecha})`;
  }

  // Generar HTML del timeline
  const timelineHTML = citas.length === 0 
    ? `<div class="text-center py-8 text-muted"><p class="font-medium">Sin citas registradas</p><p class="text-sm mt-1">Este cliente aún no tiene citas en el sistema</p></div>`
    : citas.map(c => `
      <div class="flex items-start gap-4 p-4 bg-surface-raised rounded-lg border border-default">
        <div class="flex-shrink-0 w-12 text-center">
          <p class="text-xs text-muted">${new Date(c.starts_at).toLocaleDateString("es", { day: "2-digit", month: "short" })}</p>
          <p class="text-sm font-semibold text-primary">${new Date(c.starts_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <p class="font-medium text-primary">${c.service || "Sin servicio especificado"}</p>
            ${statusBadge(c.status)}
          </div>
          <p class="text-sm text-secondary">Barbero: ${c.barbers?.name || "Sin asignar"}</p>
          ${c.notes ? `<p class="text-xs text-muted mt-1 italic">"${c.notes}"</p>` : ""}
        </div>
        <div class="flex-shrink-0 text-right">
          <p class="font-semibold text-brand-400">${c.price ? '$' + parseFloat(c.price).toFixed(2) : "—"}</p>
        </div>
      </div>
    `).join("");

  // Contenido del modal
  const content = `
    <div class="space-y-6">
      <!-- Header del cliente -->
    <div class="pb-4 border-b border-default">
      <h3 class="text-xl font-semibold text-primary">${client.name}</h3>
      <div class="flex flex-wrap gap-4 mt-2 text-sm text-secondary">
        ${client.phone ? `
          <span class="inline-flex items-center gap-1.5">
            <svg class="w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
            </svg>
            ${client.phone}
          </span>
        ` : ""}
        ${client.email ? `
          <span class="inline-flex items-center gap-1.5">
            <svg class="w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
            </svg>
            ${client.email}
          </span>
        ` : ""}
        <span class="inline-flex items-center gap-1.5">
          <svg class="w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          Cliente desde ${new Date(client.created_at).toLocaleDateString("es", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
      </div>
    </div>

      <!-- Stats -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="card p-4">
          <p class="text-xs text-muted uppercase tracking-wide">Total de visitas</p>
          <p class="text-3xl font-display text-brand-400 mt-1">${totalVisitas}</p>
        </div>
        <div class="card p-4">
          <p class="text-xs text-muted uppercase tracking-wide">Total gastado</p>
          <p class="text-3xl font-display text-brand-400 mt-1">$${totalGastado.toFixed(2)}</p>
        </div>
        <div class="card p-4">
          <p class="text-xs text-muted uppercase tracking-wide">Última visita</p>
          <p class="text-lg font-semibold text-primary mt-2">${ultimaVisitaText}</p>
        </div>
      </div>

      <!-- Timeline de citas -->
      <div>
        <h4 class="text-lg font-semibold text-primary mb-4">Historial de citas (${citas.length})</h4>
        <div class="space-y-3 max-h-96 overflow-y-auto">
          ${timelineHTML}
        </div>
      </div>
    </div>
  `;

  // Crear y abrir el modal de historial
  createModal({
    id: "history-modal",
    title: `Historial de ${client.name}`,
    content,
    size: "xl",
  });

  openModal("history-modal");
}

// ============================================
// FORMULARIO
// ============================================
function getFormHTML(client = null) {
  const isEdit = !!client;

  return `
    <form id="client-form" class="space-y-4">
      <div>
        <label class="block text-sm text-secondary mb-1">Nombre completo *</label>
        <input type="text" name="name" value="${client?.name || ""}" class="input" placeholder="Ej: Carlos García" required />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Teléfono</label>
          <input type="tel" name="phone" value="${client?.phone || ""}" class="input" placeholder="+34 600 000 000" />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Email</label>
          <input type="email" name="email" value="${client?.email || ""}" class="input" placeholder="cliente@email.com" />
        </div>
      </div>

      <div>
        <label class="block text-sm text-secondary mb-1">Notas</label>
        <textarea name="notes" rows="3" class="input" placeholder="Preferencias, alergias, estilo favorito...">${client?.notes || ""}</textarea>
        <p class="text-xs text-muted mt-1">Notas internas sobre el cliente (no se comparten con él)</p>
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn-ghost" data-modal-close>Cancelar</button>
        <button type="submit" class="btn-primary">${isEdit ? "Guardar cambios" : "Crear cliente"}</button>
      </div>
    </form>
  `;
}

// ============================================
// MODALES
// ============================================
function openCreateModal() {
  // 🆕 FIX: Destruir modal previo si existe
  destroyModal("client-modal");
  
  const modal = createModal({
    id: "client-modal",
    title: "Nuevo cliente",
    content: getFormHTML(),
    size: "md",
  });

  modal.querySelector("#client-form").addEventListener("submit", handleCreate);
  openModal("client-modal");
}

function openEditModal(clientId) {
  const client = allClients.find(c => c.id === clientId);
  if (!client) return;

  // 🆕 FIX: Destruir modal previo si existe
  destroyModal("client-modal");

  const modal = createModal({
    id: "client-modal",
    title: "Editar cliente",
    content: getFormHTML(client),
    size: "md",
  });

  modal.querySelector("#client-form").addEventListener("submit", (e) => handleUpdate(e, clientId));
  openModal("client-modal");
}

// ============================================
// VALIDACIÓN
// ============================================
function validateClient(form) {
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

  const errors = validateClient(form);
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
    phone: fd.get("phone").trim() || null,
    email: fd.get("email").trim() || null,
    notes: fd.get("notes").trim() || null,
  };

  const { data, error } = await supabase
    .from("clients")
    .insert(payload)
    .select();

  setLoading(submitBtn, false);

  if (error) {
    toast("Error al crear: " + error.message, "error");
    return;
  }
  
  destroyModal("client-modal");
  toast("Cliente creado correctamente", "success");
  await loadClients();
}

// ============================================
// ACTUALIZAR
// ============================================
async function handleUpdate(e, id) {
  e.preventDefault();
  const form = e.target;
  clearFieldErrors(form);

  const errors = validateClient(form);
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
    phone: fd.get("phone").trim() || null,
    email: fd.get("email").trim() || null,
    notes: fd.get("notes").trim() || null,
  };

  const { error } = await supabase
    .from("clients")
    .update(payload)
    .eq("id", id);
    
  setLoading(submitBtn, false);

  if (error) {
    toast("Error al actualizar: " + error.message, "error");
    return;
  }

  destroyModal("client-modal");
  toast("Cliente actualizado", "success");
  await loadClients();
}

// ============================================
// ELIMINAR
// ============================================
async function deleteClient(id) {
  const client = allClients.find(c => c.id === id);
  
  const ok = await confirm({
    title: "¿Eliminar este cliente?",
    message: `Se eliminará a "${client?.name}" permanentemente. Las citas asociadas mantendrán el nombre del cliente pero perderán el vínculo.`,
    confirmText: "Sí, eliminar",
    type: "danger",
  });
  if (!ok) return;

  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) {
    toast("Error al eliminar: " + error.message, "error");
    return;
  }
  
  toast("Cliente eliminado", "success");
  await loadClients();
}

// ============================================
// EVENTOS
// ============================================
function bindEvents() {
  document.getElementById("btn-new-client").addEventListener("click", openCreateModal);
  document.getElementById("search-input").addEventListener("input", renderClients);
}