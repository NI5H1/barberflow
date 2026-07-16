// js/appointments.js
import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import {
  createModal, openModal, destroyModal,
  toast, confirm, setLoading,
  validateForm, showFieldError, clearFieldErrors,
  formatDateTime, statusBadge,
} from "./ui.js";

let currentShop = null;
let barbers = [];
let clients = [];
let services = []; // 🆕 Lista de servicios
let allAppointments = [];

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando appointments.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    // 🆕 Cargar barberos, clientes y servicios en paralelo
    await Promise.all([loadBarbers(), loadClients(), loadServices()]);
    await loadAppointments();
    bindEvents();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

// ============================================
// CARGAR DATOS
// ============================================
async function loadBarbers() {
  try {
    const { data, error } = await supabase
      .from("barbers")
      .select("id, name")
      .eq("shop_id", currentShop.id)
      .eq("is_active", true)
      .order("name");

    if (error) throw error;
    barbers = data || [];
  } catch (error) {
    console.error("Error cargando barberos:", error);
    barbers = [];
  }
}

async function loadClients() {
  try {
    const { data, error } = await supabase
      .from("clients")
      .select("id, name, phone, email")
      .eq("shop_id", currentShop.id)
      .order("name");

    if (error) throw error;
    clients = data || [];
    console.log(`✅ Clientes cargados: ${clients.length}`);
  } catch (error) {
    console.error("Error cargando clientes:", error);
    clients = [];
  }
}

// 🆕 Cargar servicios para el dropdown
async function loadServices() {
  try {
    const { data, error } = await supabase
      .from("services")
      .select("id, name, price, duration_minutes")
      .eq("shop_id", currentShop.id)
      .eq("is_active", true)
      .order("name");

    if (error) throw error;
    services = data || [];
    console.log(`✅ Servicios cargados: ${services.length}`);
  } catch (error) {
    console.error("Error cargando servicios:", error);
    services = [];
  }
}

async function loadAppointments() {
  try {
    const { data, error } = await supabase
      .from("appointments")
      .select("*, barbers(name)")
      .eq("shop_id", currentShop.id)
      .order("starts_at", { ascending: false });

    if (error) throw error;
    allAppointments = data || [];
    renderAppointments();
  } catch (error) {
    console.error("Error cargando citas:", error);
    allAppointments = [];
    renderAppointments();
  }
}

// ============================================
// RENDERIZAR TABLA
// ============================================
function renderAppointments() {
  const tbody = document.getElementById("appointments-tbody");
  const search = document.getElementById("search-input").value.toLowerCase();
  const statusFilter = document.getElementById("filter-status").value;
  const periodFilter = document.getElementById("filter-period").value;

  let filtered = allAppointments.filter((a) => {
    if (search && !a.client_name.toLowerCase().includes(search)) return false;
    if (statusFilter && a.status !== statusFilter) return false;

    if (periodFilter) {
      const now = new Date();
      const start = new Date(a.starts_at);
      if (periodFilter === "today") {
        if (start.toDateString() !== now.toDateString()) return false;
      } else if (periodFilter === "week") {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        if (start < weekAgo) return false;
      } else if (periodFilter === "month") {
        const monthAgo = new Date(now);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        if (start < monthAgo) return false;
      }
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="px-4 py-12 text-center text-muted">
          <svg class="w-12 h-12 mx-auto mb-3 text-muted opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
          </svg>
          <p class="font-medium">No hay citas</p>
          <p class="text-sm mt-1">Crea tu primera cita para empezar</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (a) => `
    <tr class="hover:bg-surface-raised/50 transition">
      <td class="px-4 py-3">
        <div>
          <p class="font-medium text-primary">${a.client_name}</p>
          <p class="text-xs text-muted">${a.client_phone || "—"}</p>
        </div>
      </td>
      <td class="px-4 py-3 text-sm text-secondary">${a.barbers?.name || '<span class="text-muted italic">Sin asignar</span>'}</td>
      <td class="px-4 py-3 text-sm text-secondary">${formatDateTime(a.starts_at)}</td>
      <td class="px-4 py-3 text-sm text-secondary">${a.service || "—"}</td>
      <td class="px-4 py-3 text-sm text-secondary">${a.price ? '$' + parseFloat(a.price).toFixed(2) : "—"}</td>
      <td class="px-4 py-3">${statusBadge(a.status)}</td>
      <td class="px-4 py-3 text-right">
        <div class="inline-flex gap-1">
          <button onclick="window.editAppointment('${a.id}')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-brand-400" title="Editar">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
          </button>
          ${a.status !== "cancelled" && a.status !== "completed" ? `
            <button onclick="window.changeStatus('${a.id}', 'confirmed')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-blue-400" title="Confirmar">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
            </button>
            <button onclick="window.changeStatus('${a.id}', 'completed')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-emerald-400" title="Completar">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            </button>
            <button onclick="window.changeStatus('${a.id}', 'cancelled')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-red-400" title="Cancelar">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          ` : ""}
          <button onclick="window.deleteAppointment('${a.id}')" class="p-1.5 rounded hover:bg-surface-raised text-secondary hover:text-red-400" title="Eliminar">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a2 2 0 012-2h2a2 2 0 012 2v3"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `
    )
    .join("");
}

// ============================================
// FORMULARIO (CREAR / EDITAR)
// ============================================
function getFormHTML(appointment = null) {
  const isEdit = !!appointment;
  
  const barberOptions = barbers
    .map((b) => `<option value="${b.id}" ${appointment?.barber_id === b.id ? "selected" : ""}>${b.name}</option>`)
    .join("");

  const clientOptions = clients
    .map((c) => `<option value="${c.id}">${c.name} ${c.phone ? '- ' + c.phone : ''}</option>`)
    .join("");

  // 🆕 Opciones de servicios
  const serviceOptions = services
    .map(s => `<option value="${s.id}" data-price="${s.price}" data-duration="${s.duration_minutes}" data-name="${s.name}" ${appointment?.service_id === s.id ? 'selected' : ''}>${s.name} - $${parseFloat(s.price).toFixed(2)}</option>`)
    .join("");

  let fechaValue = "";
  let horaValue = "";
  let duracionMin = 30;
  
  if (appointment && appointment.starts_at) {
    const start = new Date(appointment.starts_at);
    const end = new Date(appointment.ends_at);
    const diffMs = end - start;
    duracionMin = Math.round(diffMs / 60000) || 30;
    
    fechaValue = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    horaValue = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
  }

  return `
    <form id="appointment-form" class="space-y-4">
      
      <!-- SELECTOR DE CLIENTE EXISTENTE -->
      <div>
        <label class="block text-sm text-secondary mb-1">Buscar cliente existente</label>
        <select id="client-select" class="input">
          <option value="">-- Escribir manualmente (Cliente nuevo) --</option>
          ${clientOptions}
        </select>
        <p class="text-xs text-muted mt-1">Selecciona un cliente para autocompletar sus datos</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Nombre del cliente *</label>
          <input type="text" name="client_name" value="${appointment?.client_name || ""}" class="input" placeholder="Nombre del cliente" required />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Teléfono</label>
          <input type="tel" name="client_phone" value="${appointment?.client_phone || ""}" class="input" placeholder="+34 600 000 000" />
        </div>
      </div>

      <div>
        <label class="block text-sm text-secondary mb-1">Email del cliente</label>
        <input type="email" name="client_email" value="${appointment?.client_email || ""}" class="input" placeholder="cliente@email.com" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Fecha *</label>
          <input type="date" name="fecha" value="${fechaValue}" class="input" required />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Hora *</label>
          <input type="time" name="hora" value="${horaValue}" class="input" required />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Duración (min)</label>
          <input type="number" name="duracion" id="service-duration" value="${appointment?.duration_minutes || duracionMin}" class="input" min="5" />
        </div>
      </div>

      <!-- 🆕 SECCIÓN DE SERVICIOS -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Servicio predefinido</label>
          <select id="service-select" class="input">
            <option value="">-- Otro / Personalizado --</option>
            ${serviceOptions}
          </select>
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Nombre del servicio (si es personalizado)</label>
          <input type="text" name="service_manual" id="service-manual" value="${appointment?.service && !appointment.service_id ? appointment.service : ''}" class="input" placeholder="Ej: Corte especial" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Barbero</label>
          <select name="barber_id" class="input">
            <option value="">Sin asignar</option>
            ${barberOptions}
          </select>
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Precio ($)</label>
          <input type="number" step="0.01" min="0" name="price" id="service-price" value="${appointment?.price || ""}" class="input" placeholder="0.00" />
        </div>
      </div>

      <div>
        <label class="block text-sm text-secondary mb-1">Notas</label>
        <textarea name="notes" rows="2" class="input" placeholder="Observaciones...">${appointment?.notes || ""}</textarea>
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn-ghost" data-modal-close>Cancelar</button>
        <button type="submit" class="btn-primary">${isEdit ? "Guardar cambios" : "Crear cita"}</button>
      </div>
    </form>
  `;
}

// ============================================
// MODALES
// ============================================
function openCreateModal() {
  const modal = createModal({
    id: "appointment-modal",
    title: "Nueva cita",
    content: getFormHTML(),
    size: "lg",
  });

  // Lógica de autocompletado de cliente
  const clientSelect = modal.querySelector("#client-select");
  clientSelect.addEventListener("change", (e) => {
    const selectedClient = clients.find(c => c.id === e.target.value);
    const nameInput = modal.querySelector('[name="client_name"]');
    const phoneInput = modal.querySelector('[name="client_phone"]');
    const emailInput = modal.querySelector('[name="client_email"]');

    if (selectedClient) {
      nameInput.value = selectedClient.name;
      phoneInput.value = selectedClient.phone || "";
      emailInput.value = selectedClient.email || "";
      [nameInput, phoneInput, emailInput].forEach(input => {
        input.classList.add('ring-2', 'ring-brand-500/50');
        setTimeout(() => input.classList.remove('ring-2', 'ring-brand-500/50'), 500);
      });
    } else {
      nameInput.value = "";
      phoneInput.value = "";
      emailInput.value = "";
    }
  });

  // 🆕 Lógica de autocompletado de servicio
  const serviceSelect = modal.querySelector("#service-select");
  const priceInput = modal.querySelector("#service-price");
  const durationInput = modal.querySelector("#service-duration");
  const manualServiceInput = modal.querySelector("#service-manual");

  serviceSelect.addEventListener("change", (e) => {
    const selectedOption = e.target.options[e.target.selectedIndex];
    if (selectedOption.value) {
      priceInput.value = selectedOption.dataset.price;
      durationInput.value = selectedOption.dataset.duration;
      manualServiceInput.value = ""; // Limpiar manual si se elige predefinido
      
      [priceInput, durationInput].forEach(input => {
        input.classList.add('ring-2', 'ring-brand-500/50');
        setTimeout(() => input.classList.remove('ring-2', 'ring-brand-500/50'), 500);
      });
    } else {
      priceInput.value = "";
      durationInput.value = "30";
    }
  });

  modal.querySelector("#appointment-form").addEventListener("submit", handleCreate);
  openModal("appointment-modal");
}

function openEditModal(appointmentId) {
  const appointment = allAppointments.find((a) => a.id === appointmentId);
  if (!appointment) return;

  const modal = createModal({
    id: "appointment-modal",
    title: "Editar cita",
    content: getFormHTML(appointment),
    size: "lg",
  });

  // Preseleccionar cliente si existe
  if (appointment.client_id) {
    const clientSelect = modal.querySelector("#client-select");
    clientSelect.value = appointment.client_id;
  }

  // Lógica de autocompletado de cliente
  const clientSelect = modal.querySelector("#client-select");
  clientSelect.addEventListener("change", (e) => {
    const selectedClient = clients.find(c => c.id === e.target.value);
    const nameInput = modal.querySelector('[name="client_name"]');
    const phoneInput = modal.querySelector('[name="client_phone"]');
    const emailInput = modal.querySelector('[name="client_email"]');

    if (selectedClient) {
      nameInput.value = selectedClient.name;
      phoneInput.value = selectedClient.phone || "";
      emailInput.value = selectedClient.email || "";
    } else {
      nameInput.value = "";
      phoneInput.value = "";
      emailInput.value = "";
    }
  });

  // 🆕 Lógica de autocompletado de servicio (igual que en crear)
  const serviceSelect = modal.querySelector("#service-select");
  const priceInput = modal.querySelector("#service-price");
  const durationInput = modal.querySelector("#service-duration");
  const manualServiceInput = modal.querySelector("#service-manual");

  serviceSelect.addEventListener("change", (e) => {
    const selectedOption = e.target.options[e.target.selectedIndex];
    if (selectedOption.value) {
      priceInput.value = selectedOption.dataset.price;
      durationInput.value = selectedOption.dataset.duration;
      manualServiceInput.value = "";
    } else {
      priceInput.value = "";
      durationInput.value = "30";
    }
  });

  modal.querySelector("#appointment-form").addEventListener("submit", (e) => handleUpdate(e, appointmentId));
  openModal("appointment-modal");
}

// ============================================
// VALIDACIÓN
// ============================================
function validateAppointment(form) {
  return validateForm(form, {
    client_name: { required: true, message: "El nombre del cliente es obligatorio" },
    fecha: { required: true, message: "La fecha es obligatoria" },
    hora: { required: true, message: "La hora es obligatoria" },
    price: {
      custom: (v) => !v || parseFloat(v) >= 0,
      message: "El precio no puede ser negativo",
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

  const errors = validateAppointment(form);
  if (Object.keys(errors).length) {
    for (const [field, msg] of Object.entries(errors)) showFieldError(form, field, msg);
    toast("Revisa los campos marcados", "warning");
    return;
  }

  const submitBtn = form.querySelector('[type="submit"]');
  setLoading(submitBtn, true);

  const fd = new FormData(form);
  
  const fecha = fd.get("fecha");
  const hora = fd.get("hora");
  const duracionMin = parseInt(fd.get("duracion")) || 30;
  
  const startsAt = new Date(`${fecha}T${hora}`);
  const endsAt = new Date(startsAt.getTime() + duracionMin * 60 * 1000);
  
  const clientId = form.querySelector("#client-select").value || null;
  
  // 🆕 Lógica de servicio
  const serviceId = form.querySelector("#service-select").value || null;
  const serviceName = serviceId 
    ? services.find(s => s.id === serviceId)?.name 
    : (form.querySelector("#service-manual").value.trim() || null);

  const payload = {
    shop_id: currentShop.id,
    client_id: clientId,
    client_name: fd.get("client_name").trim(),
    client_phone: fd.get("client_phone").trim() || null,
    client_email: fd.get("client_email").trim() || null,
    barber_id: fd.get("barber_id") || null,
    service_id: serviceId, // 🆕
    service: serviceName,  // 🆕
    price: fd.get("price") ? parseFloat(fd.get("price")) : null,
    duration_minutes: duracionMin, // 🆕
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    notes: fd.get("notes").trim() || null,
    status: "pending",
  };

  const { error } = await supabase.from("appointments").insert(payload);
  setLoading(submitBtn, false);

  if (error) {
    toast("Error al crear la cita: " + error.message, "error");
    return;
  }

  destroyModal("appointment-modal");
  toast("Cita creada correctamente", "success");
  await loadAppointments();
}

// ============================================
// ACTUALIZAR
// ============================================
async function handleUpdate(e, id) {
  e.preventDefault();
  const form = e.target;
  clearFieldErrors(form);

  const errors = validateAppointment(form);
  if (Object.keys(errors).length) {
    for (const [field, msg] of Object.entries(errors)) showFieldError(form, field, msg);
    toast("Revisa los campos marcados", "warning");
    return;
  }

  const submitBtn = form.querySelector('[type="submit"]');
  setLoading(submitBtn, true);

  const fd = new FormData(form);
  
  const fecha = fd.get("fecha");
  const hora = fd.get("hora");
  const duracionMin = parseInt(fd.get("duracion")) || 30;
  
  const startsAt = new Date(`${fecha}T${hora}`);
  const endsAt = new Date(startsAt.getTime() + duracionMin * 60 * 1000);
  
  const clientId = form.querySelector("#client-select").value || null;
  
  // 🆕 Lógica de servicio
  const serviceId = form.querySelector("#service-select").value || null;
  const serviceName = serviceId 
    ? services.find(s => s.id === serviceId)?.name 
    : (form.querySelector("#service-manual").value.trim() || null);

  const payload = {
    client_id: clientId,
    client_name: fd.get("client_name").trim(),
    client_phone: fd.get("client_phone").trim() || null,
    client_email: fd.get("client_email").trim() || null,
    barber_id: fd.get("barber_id") || null,
    service_id: serviceId, // 🆕
    service: serviceName,  // 🆕
    price: fd.get("price") ? parseFloat(fd.get("price")) : null,
    duration_minutes: duracionMin, // 🆕
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    notes: fd.get("notes").trim() || null,
  };

  const { error } = await supabase.from("appointments").update(payload).eq("id", id);
  setLoading(submitBtn, false);

  if (error) {
    toast("Error al actualizar: " + error.message, "error");
    return;
  }

  destroyModal("appointment-modal");
  toast("Cita actualizada", "success");
  await loadAppointments();
}

// ============================================
// CAMBIAR ESTADO
// ============================================
async function changeStatus(id, newStatus) {
  const labels = { confirmed: "confirmar", completed: "marcar como completada", cancelled: "cancelar" };
  const ok = await confirm({
    title: `¿${labels[newStatus].charAt(0).toUpperCase() + labels[newStatus].slice(1)} la cita?`,
    message: "Esta acción cambiará el estado de la cita.",
    confirmText: "Sí, continuar",
    type: newStatus === "cancelled" ? "danger" : "info",
  });
  if (!ok) return;

  const { error } = await supabase.from("appointments").update({ status: newStatus }).eq("id", id);
  if (error) {
    toast("Error: " + error.message, "error");
    return;
  }
  toast("Estado actualizado", "success");
  await loadAppointments();
}

// ============================================
// ELIMINAR
// ============================================
async function deleteAppointment(id) {
  const ok = await confirm({
    title: "¿Eliminar esta cita?",
    message: "Esta acción no se puede deshacer. Se perderán todos los datos de la cita.",
    confirmText: "Sí, eliminar",
    type: "danger",
  });
  if (!ok) return;

  const { error } = await supabase.from("appointments").delete().eq("id", id);
  if (error) {
    toast("Error al eliminar: " + error.message, "error");
    return;
  }
  toast("Cita eliminada", "success");
  await loadAppointments();
}

// ============================================
// EVENTOS
// ============================================
function bindEvents() {
  document.getElementById("btn-new-appointment").addEventListener("click", openCreateModal);
  document.getElementById("search-input").addEventListener("input", renderAppointments);
  document.getElementById("filter-status").addEventListener("change", renderAppointments);
  document.getElementById("filter-period").addEventListener("change", renderAppointments);
}

// Exponer funciones globales
window.editAppointment = openEditModal;
window.deleteAppointment = deleteAppointment;
window.changeStatus = changeStatus;