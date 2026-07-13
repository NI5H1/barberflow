import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import { createModal, openModal, destroyModal, toast } from "./ui.js";

let currentShop = null;
let calendar = null;
let barbers = [];

document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando calendar.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    await loadBarbers();
    initCalendar();
    
  } catch (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

async function loadBarbers() {
  const { data, error } = await supabase
    .from("barbers")
    .select("id, name")
    .eq("shop_id", currentShop.id)
    .eq("is_active", true);

  if (error) throw error;
  barbers = data || [];
  console.log("✅ Barberos cargados:", barbers.length);
}

function initCalendar() {
  const calendarEl = document.getElementById("calendar");
  
  calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    locale: 'es',
    firstDay: 1,
    height: '100%',
    editable: false, // Deshabilitar arrastrar
    selectable: false, // Deshabilitar selección
    nowIndicator: true,
    allDayText: 'Todo el día',
    
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek'
    },
    
    buttonText: {
      today: 'Hoy',
      month: 'Mes',
      week: 'Semana',
      day: 'Día',
      list: 'Lista'
    },
    
    eventTimeFormat: {
      hour: '2-digit',
      minute: '2-digit',
      meridiem: false
    },
    
    events: async function(info, successCallback, failureCallback) {
      try {
        const { data: appointments, error } = await supabase
          .from("appointments")
          .select("*, barbers(name)")
          .eq("shop_id", currentShop.id)
          .gte("starts_at", info.startStr)
          .lte("starts_at", info.endStr)
          .order("starts_at");

        if (error) throw error;

        const events = (appointments || []).map(apt => ({
          id: apt.id,
          title: `${apt.client_name}${apt.barbers?.name ? ' - ' + apt.barbers.name : ''}`,
          start: apt.starts_at,
          end: apt.ends_at,
          backgroundColor: getStatusColor(apt.status),
          borderColor: getStatusColor(apt.status),
          textColor: '#ffffff',
          extendedProps: apt
        }));

        successCallback(events);
      } catch (err) {
        console.error("❌ Error en events:", err);
        failureCallback(err);
      }
    },
    
    dateClick: handleDateClick,
    eventClick: handleEventClick
  });

  calendar.render();
  console.log("✅ Calendario renderizado");
}

function getStatusColor(status) {
  const colors = {
    pending: '#f59e0b',
    confirmed: '#3b82f6',
    completed: '#10b981',
    cancelled: '#ef4444'
  };
  return colors[status] || '#f59e0b';
}

async function handleDateClick(info) {
  const clickedDate = info.date;
  
  console.log("📅 Click en fecha:", clickedDate);

  //  FIX: Usar la fecha completa del objeto Date
  const year = clickedDate.getFullYear();
  const month = clickedDate.getMonth(); // 0-indexed
  const day = clickedDate.getDate();
  
  // Crear fecha local correcta
  const startOfDay = new Date(year, month, day, 0, 0, 0, 0);
  const endOfDay = new Date(year, month, day, 23, 59, 59, 999);
  
  // Formato YYYY-MM-DD para el modal
  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  console.log(" Buscando entre:", startOfDay.toISOString(), "y", endOfDay.toISOString());
  console.log("📅 DateStr:", dateStr);

  const { data: appointments, error } = await supabase
    .from("appointments")
    .select("*, barbers(name)")
    .eq("shop_id", currentShop.id)
    .gte("starts_at", startOfDay.toISOString())
    .lte("starts_at", endOfDay.toISOString())
    .order("starts_at");

  console.log(" Citas encontradas:", appointments?.length || 0);

  if (error) {
    console.error("❌ Error:", error);
    toast("Error al cargar citas", "error");
    return;
  }

  showDayAppointmentsModal(dateStr, appointments || []);
}

function showDayAppointmentsModal(dateStr, appointments) {
  destroyModal("day-appointments-modal");

  // 🆕 FIX: Manejar diferentes formatos de fecha
  let date;
  
  if (!dateStr || dateStr === 'Invalid Date') {
    // Si no hay fecha válida, usar hoy
    date = new Date();
  } else if (dateStr.includes('-')) {
    // Formato YYYY-MM-DD
    const [year, month, day] = dateStr.split('-').map(Number);
    date = new Date(year, month - 1, day);
  } else {
    // Intentar parsear directamente
    date = new Date(dateStr);
  }
  
  // Verificar que la fecha sea válida
  if (isNaN(date.getTime())) {
    date = new Date();
  }
  
  const dateFormatted = date.toLocaleDateString('es', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const appointmentsHTML = appointments.length === 0
    ? `<div class="text-center py-8 text-muted">
         <svg class="w-16 h-16 mx-auto mb-3 text-muted opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
           <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
         </svg>
         <p class="font-medium">No hay citas para este día</p>
       </div>`
    : appointments.map(apt => `
      <div class="p-4 bg-surface-raised rounded-lg border border-default hover:border-brand-500/30 transition cursor-pointer" 
           onclick="window.editAppointmentFromCalendar('${apt.id}')">
        <div class="flex items-start justify-between mb-2">
          <div>
            <p class="font-semibold text-primary">${apt.client_name}</p>
            <p class="text-sm text-secondary mt-1">
              ${new Date(apt.starts_at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
              ${apt.barbers?.name ? ` · ${apt.barbers.name}` : ''}
            </p>
          </div>
          <span class="flex px-2 py-1 text-xs rounded-full items-center ${getStatusBadgeColor(apt.status)}">
            ${getStatusText(apt.status)}
          </span>
        </div>
        ${apt.service ? `<p class="text-sm text-muted">${apt.service}</p>` : ''}
        ${apt.price ? `<p class="text-sm font-medium text-brand-400 mt-1">$${parseFloat(apt.price).toFixed(2)}</p>` : ''}
      </div>
    `).join("");

  const content = `
    <div class="space-y-4">
      <div class="flex items-center justify-between pb-4 border-b border-default">
        <h3 class="text-lg font-semibold text-primary capitalize">${dateFormatted}</h3>
        <span class="px-3 py-1 rounded-full bg-brand-500/10 text-brand-400 text-sm font-medium">
          ${appointments.length} ${appointments.length === 1 ? 'cita' : 'citas'}
        </span>
      </div>
      
      <div class="space-y-3 max-h-96 overflow-y-auto">
        ${appointmentsHTML}
      </div>

      <div class="flex justify-end gap-3 pt-4 border-t border-default">
        <button class="btn-ghost" data-modal-close>Cerrar</button>
      </div>
    </div>
  `;

  const modal = createModal({
    id: "day-appointments-modal",
    title: `Citas del ${dateFormatted}`,
    content,
    size: "md"
  });

  openModal("day-appointments-modal");
}

function getStatusBadgeColor(status) {
  const colors = {
    pending: "bg-amber-500/10 text-amber-400 border border-amber-500/30",
    confirmed: "bg-blue-500/10 text-blue-400 border border-blue-500/30",
    completed: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30",
    cancelled: "bg-red-500/10 text-red-400 border border-red-500/30"
  };
  return colors[status] || colors.pending;
}

function getStatusText(status) {
  const texts = {
    pending: "Pendiente",
    confirmed: "Confirmada",
    completed: "Completada",
    cancelled: "Cancelada"
  };
  return texts[status] || "Pendiente";
}

function handleEventClick(info) {
  const appointment = info.event.extendedProps;
  openAppointmentModal(appointment);
}

async function openAppointmentModal(appointment) {
  destroyModal("calendar-appointment-modal");

  const { data: clientsData } = await supabase
    .from("clients")
    .select("id, name, phone, email")
    .eq("shop_id", currentShop.id)
    .order("name");

  const clientOptions = clientsData?.map(c => 
    `<option value="${c.id}" data-name="${c.name}" data-phone="${c.phone||''}" data-email="${c.email||''}">${c.name}</option>`
  ).join("") || "";

  const barberOptions = barbers.map(b => `<option value="${b.id}">${b.name}</option>`).join("");

  const toLocalInput = (date) => {
    const d = new Date(date);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const startDate = new Date(appointment.starts_at);
  const endDate = new Date(appointment.ends_at);

  const content = `
    <form id="calendar-appointment-form" class="space-y-4">
      <div>
        <label class="block text-sm text-secondary mb-1">Cliente</label>
        <select id="client-select" class="input" disabled>
          <option value="">${appointment.client_name}</option>
        </select>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Nombre</label>
          <input type="text" value="${appointment.client_name}" class="input" disabled />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Teléfono</label>
          <input type="tel" value="${appointment.client_phone||''}" class="input" disabled />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Barbero</label>
          <select class="input" disabled>
            <option value="">${appointment.barbers?.name || 'Sin asignar'}</option>
          </select>
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Servicio</label>
          <input type="text" value="${appointment.service||''}" class="input" disabled />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm text-secondary mb-1">Inicio</label>
          <input type="datetime-local" value="${toLocalInput(startDate)}" class="input" disabled />
        </div>
        <div>
          <label class="block text-sm text-secondary mb-1">Fin</label>
          <input type="datetime-local" value="${toLocalInput(endDate)}" class="input" disabled />
        </div>
      </div>
      <div>
        <label class="block text-sm text-secondary mb-1">Precio</label>
        <input type="number" value="${appointment.price||''}" class="input" disabled />
      </div>
      <div>
        <label class="block text-sm text-secondary mb-1">Estado</label>
        <input type="text" value="${getStatusText(appointment.status)}" class="input" disabled />
      </div>
      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn-ghost" data-modal-close>Cerrar</button>
        <button type="button" class="btn-primary" onclick="window.goToAppointmentsPage('${appointment.id}')">
          Ir a Citas
        </button>
      </div>
    </form>
  `;

  const modal = createModal({
    id: "calendar-appointment-modal",
    title: "Detalle de cita",
    content,
    size: "md"
  });

  openModal("calendar-appointment-modal");
}

window.editAppointmentFromCalendar = function(appointmentId) {
  window.goToAppointmentsPage(appointmentId);
};

window.goToAppointmentsPage = function(appointmentId) {
  destroyModal("calendar-appointment-modal");
  destroyModal("day-appointments-modal");
  window.location.href = `/appointments.html?edit=${appointmentId}`;
};

window.calendar = calendar;