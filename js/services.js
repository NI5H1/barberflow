import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import { createModal, openModal, destroyModal, toast, confirm } from "./ui.js";

let currentShop = null;
let services = [];

document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando services.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    await loadServices();
    bindEvents();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

async function loadServices() {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("shop_id", currentShop.id)
    .eq("is_active", true)
    .order("name");

  if (error) {
    console.error("Error cargando servicios:", error);
    toast("Error al cargar servicios", "error");
    return;
  }

  services = data || [];
  console.log("✅ Servicios cargados:", services.length);

  renderServices();
}

function renderServices() {
  const list = document.getElementById("services-list");
  const emptyState = document.getElementById("empty-state");

  if (!services.length) {
    list.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  list.innerHTML = services.map(service => `
    <div class="card hover:border-brand-500/30 transition group">
      <div class="flex items-start justify-between mb-3">
        <div class="flex-1">
          <h3 class="text-lg font-semibold text-primary">${service.name}</h3>
          ${service.description ? `<p class="text-sm text-muted mt-1">${service.description}</p>` : ''}
        </div>
        <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition">
          <button onclick="window.editService('${service.id}')" class="p-2 rounded-lg hover:bg-surface-raised text-secondary hover:text-primary">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
            </svg>
          </button>
          <button onclick="window.deleteService('${service.id}')" class="p-2 rounded-lg hover:bg-red-500/10 text-secondary hover:text-red-400">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
            </svg>
          </button>
        </div>
      </div>
      
      <div class="flex items-center justify-between pt-3 border-t border-default">
        <div class="flex items-center gap-4">
          <div>
            <p class="text-xs text-muted">Precio</p>
            <p class="text-xl font-bold text-brand-400">$${parseFloat(service.price).toFixed(2)}</p>
          </div>
          <div>
            <p class="text-xs text-muted">Duración</p>
            <p class="text-lg font-semibold text-primary">${service.duration_minutes} min</p>
          </div>
        </div>
      </div>
    </div>
  `).join("");
}

function bindEvents() {
  document.getElementById("add-service-btn").addEventListener("click", () => showServiceModal());
  document.getElementById("add-first-service-btn").addEventListener("click", () => showServiceModal());
}

function showServiceModal(service = null) {
  destroyModal("service-modal");

  const isEdit = service !== null;
  const title = isEdit ? "Editar Servicio" : "Nuevo Servicio";

  const content = `
    <form id="service-form" class="space-y-4">
      <div>
        <label class="block text-sm text-secondary mb-1">Nombre del servicio *</label>
        <input 
          type="text" 
          id="service-name" 
          class="input" 
          value="${service?.name || ''}"
          placeholder="Ej: Corte Clásico"
          required 
        />
      </div>

      <div>
        <label class="block text-sm text-secondary mb-1">Descripción</label>
        <textarea 
          id="service-description" 
          class="input" 
          rows="3"
          placeholder="Descripción opcional del servicio"
        >${service?.description || ''}</textarea>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Precio *</label>
          <input 
            type="number" 
            id="service-price" 
            class="input" 
            value="${service?.price || ''}"
            placeholder="0.00"
            step="0.01"
            min="0"
            required 
          />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Duración (minutos) *</label>
          <input 
            type="number" 
            id="service-duration" 
            class="input" 
            value="${service?.duration_minutes || 30}"
            placeholder="30"
            min="5"
            required 
          />
        </div>
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn-ghost" data-modal-close>Cancelar</button>
        <button type="submit" class="btn-primary">
          ${isEdit ? 'Guardar Cambios' : 'Crear Servicio'}
        </button>
      </div>
    </form>
  `;

  const modal = createModal({
    id: "service-modal",
    title,
    content,
    size: "md"
  });

  openModal("service-modal");

  // Manejar submit
  document.getElementById("service-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveService(service?.id);
  });
}

async function saveService(serviceId = null) {
  const name = document.getElementById("service-name").value.trim();
  const description = document.getElementById("service-description").value.trim();
  const price = parseFloat(document.getElementById("service-price").value);
  const duration = parseInt(document.getElementById("service-duration").value);

  if (!name || isNaN(price) || isNaN(duration)) {
    toast("Completá todos los campos requeridos", "error");
    return;
  }

  const serviceData = {
    shop_id: currentShop.id,
    name,
    description: description || null,
    price,
    duration_minutes: duration
  };

  try {
    if (serviceId) {
      // Actualizar
      const { error } = await supabase
        .from("services")
        .update(serviceData)
        .eq("id", serviceId);

      if (error) throw error;
      toast("Servicio actualizado correctamente", "success");
    } else {
      // Crear
      const { error } = await supabase
        .from("services")
        .insert(serviceData);

      if (error) throw error;
      toast("Servicio creado correctamente", "success");
    }

    destroyModal("service-modal");
    await loadServices();

  } catch (error) {
    console.error("Error al guardar servicio:", error);
    toast("Error: " + error.message, "error");
  }
}

window.editService = function(serviceId) {
  const service = services.find(s => s.id === serviceId);
  if (service) {
    showServiceModal(service);
  }
};

window.deleteService = async function(serviceId) {
  const confirmed = await confirm({
    title: "¿Eliminar servicio?",
    message: "Esta acción no se puede deshacer.",
    confirmText: "Eliminar",
    cancelText: "Cancelar",
    type: "danger"
  });

  if (!confirmed) return;

  try {
    // Soft delete
    const { error } = await supabase
      .from("services")
      .update({ is_active: false })
      .eq("id", serviceId);

    if (error) throw error;

    toast("Servicio eliminado", "success");
    await loadServices();

  } catch (error) {
    console.error("Error al eliminar servicio:", error);
    toast("Error: " + error.message, "error");
  }
};