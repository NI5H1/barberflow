// js/app.js
import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando dashboard...");
  
  try {
    initLayout();
    console.log("✅ Layout inicializado");

    const session = await requireAuth();
    if (!session) {
      console.log("❌ No hay sesión");
      return;
    }
    console.log("✅ Usuario:", session.user.email);
    console.log("✅ User ID:", session.user.id);

    // Mostrar email
    const emailEl = document.getElementById("user-email");
    if (emailEl) emailEl.textContent = session.user.email;

    // Logout
    document.getElementById("logout-btn")?.addEventListener("click", signOut);

    // Obtener o crear barbería
    console.log("📋 Buscando barbería...");
    const shop = await getOrCreateBarbershop(session.user.id, "Mi Barbería");
    console.log("✅ Barbería:", shop);

    // Mostrar nombre
    const shopNameEl = document.getElementById("shop-name");
    if (shopNameEl) shopNameEl.textContent = shop.name;

    // Cargar datos del dashboard
    await loadDashboardData(shop.id);
    
  } catch (error) {
    console.error("❌ Error en dashboard:", error);
    alert("Error: " + error.message);
  }
});

async function loadDashboardData(shopId) {
  console.log("📊 Cargando datos para shop:", shopId);
  
  try {
    const now = new Date();
    
    // Hoy
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    
    // Semana actual (lunes a domingo)
    const dayOfWeek = now.getDay(); // 0=domingo, 1=lunes, ..., 6=sábado
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysSinceMonday);
    weekStart.setHours(0, 0, 0, 0);
      
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    
    // Mes (primer día del mes actual)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    monthStart.setHours(0, 0, 0, 0);

    console.log("📅 Rangos:", {
      today: `${todayStart.toISOString()} a ${todayEnd.toISOString()}`,
      week: `${weekStart.toISOString()} a ahora`,
      month: `${monthStart.toISOString()} a ahora`
    });

    // 1. CITAS DE HOY
    const { data: todayAppointments, error: todayError } = await supabase
      .from("appointments")
      .select("*, barbers(name)")
      .eq("shop_id", shopId)
      .gte("starts_at", todayStart.toISOString())
      .lte("starts_at", todayEnd.toISOString())
      .order("starts_at");

    if (todayError) console.error("Error citas hoy:", todayError);

    // 2. INGRESOS DE HOY (excluir pendientes)
    const todayRevenue = todayAppointments
      ?.filter(a => a.status !== 'pending')
      .reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0) || 0;

    // 3. INGRESOS DE LA SEMANA
    const { data: weekAppointments, error: weekError } = await supabase
      .from("appointments")
      .select("price, status")
      .eq("shop_id", shopId)
      .gte("starts_at", weekStart.toISOString())
      .lte("starts_at", weekEnd.toISOString());
      
    if (weekError) console.error("Error ingresos semana:", weekError);

    const weeklyRevenue = weekAppointments
      ?.filter(a => a.status !== 'pending')
      .reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0) || 0;

    // 4. INGRESOS DEL MES
    const { data: monthAppointments, error: monthError } = await supabase
      .from("appointments")
      .select("price, status")
      .eq("shop_id", shopId)
      .gte("starts_at", monthStart.toISOString())
      .lte("starts_at", now.toISOString());

    if (monthError) console.error("Error ingresos mes:", monthError);

    const monthlyRevenue = monthAppointments
      ?.filter(a => a.status !== 'pending')
      .reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0) || 0;

    // ACTUALIZAR UI
    const kpiAppointments = document.getElementById("kpi-appointments");
    const kpiRevenue = document.getElementById("kpi-revenue");
    const kpiWeeklyRevenue = document.getElementById("kpi-weekly-revenue");
    const kpiMonthlyRevenue = document.getElementById("kpi-monthly-revenue");

    if (kpiAppointments) kpiAppointments.textContent = todayAppointments?.length || 0;
    if (kpiRevenue) kpiRevenue.textContent = `$${todayRevenue.toFixed(2)}`;
    if (kpiWeeklyRevenue) kpiWeeklyRevenue.textContent = `$${weeklyRevenue.toFixed(2)}`;
    if (kpiMonthlyRevenue) kpiMonthlyRevenue.textContent = `$${monthlyRevenue.toFixed(2)}`;

    // Lista de citas de hoy
    const list = document.getElementById("appointments-list");
    if (list) {
      if (!todayAppointments?.length) {
        list.innerHTML = `<p class="text-muted text-center py-4">No hay citas para hoy</p>`;
      } else {
        list.innerHTML = todayAppointments
          .map((a) => `
            <div class="flex items-center justify-between p-4 bg-surface-raised rounded-lg border border-default">
              <div>
                <p class="font-semibold text-primary">${a.client_name}</p>
                <p class="text-sm text-muted">
                  ${new Date(a.starts_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })} 
                  · ${a.barbers?.name || "Sin asignar"}
                </p>
              </div>
              <span class="px-2 py-1 text-xs rounded-full ${
                a.status === 'pending' ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                a.status === 'confirmed' ? 'bg-blue-100 text-blue-800 border border-blue-300' :
                a.status === 'completed' ? 'bg-green-100 text-green-800 border border-green-300' :
                'bg-red-100 text-red-800 border border-red-300'
              }">
                ${a.status === 'pending' ? 'Pendiente' :
                  a.status === 'confirmed' ? 'Confirmada' :
                  a.status === 'completed' ? 'Completada' :
                  'Cancelada'}
              </span>
            </div>
          `)
          .join("");
      }
    }

    console.log("✅ Dashboard actualizado");
    
  } catch (error) {
    console.error("❌ Error en loadDashboardData:", error);
  }
}

function getStatusBadgeClass(status) {
  const classes = {
    pending: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    confirmed: "bg-blue-500/10 text-blue-700 border-blue-500/30",
    completed: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    cancelled: "bg-red-500/10 text-red-700 border-red-500/30"
  };
  return classes[status] || classes.pending;
}

function getStatusBadgeText(status) {
  const texts = {
    pending: "Pendiente",
    confirmed: "Confirmada",
    completed: "Completada",
    cancelled: "Cancelada"
  };
  return texts[status] || status;
}
