import { initLayout } from "./layout.js";
import { requireAuth, signOut, getOrCreateBarbershop } from "./auth.js";
import { supabase } from "./supabase.js";
import { toast } from "./ui.js";

let currentShop = null;
let revenueChart = null;

document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Iniciando reports.js...");
  
  try {
    initLayout();

    const session = await requireAuth();
    if (!session) return;

    document.getElementById("user-email").textContent = session.user.email;
    document.getElementById("logout-btn").addEventListener("click", signOut);

    currentShop = await getOrCreateBarbershop(session.user.id);
    console.log("✅ Barbería:", currentShop);

    await loadAllReports();
    
  } catch (error) {
    console.error(" Error:", error);
    toast("Error al cargar: " + error.message, "error");
  }
});

async function loadAllReports() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  const monthStart = new Date(currentYear, currentMonth, 1);
  const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
  
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
  const prevMonthStart = new Date(prevYear, prevMonth, 1);
  const prevMonthEnd = new Date(prevYear, prevMonth + 1, 0, 23, 59, 59, 999);

  console.log("📅 Rangos:", {
    current: `${monthStart.toISOString()} a ${monthEnd.toISOString()}`,
    previous: `${prevMonthStart.toISOString()} a ${prevMonthEnd.toISOString()}`
  });

  const [currentMonthData, prevMonthData, last12Months, barbersData, clientsData] = await Promise.all([
    loadMonthData(monthStart, monthEnd),
    loadMonthData(prevMonthStart, prevMonthEnd),
    loadLast12Months(),
    loadBarbersRanking(monthStart, monthEnd),
    loadTopClients()
  ]);

  const currentKPIs = calculateKPIs(currentMonthData);
  const prevKPIs = calculateKPIs(prevMonthData);

  updateKPIs(currentKPIs, prevKPIs);
  renderRevenueChart(last12Months);
  renderBarbersTable(barbersData);
  renderHeatmap(currentMonthData);
  renderClientsTable(clientsData);
  renderComparison(currentKPIs, prevKPIs);
}

async function loadMonthData(start, end) {
  const { data, error } = await supabase
    .from("appointments")
    .select("*, barbers(name)")
    .eq("shop_id", currentShop.id)
    .gte("starts_at", start.toISOString())
    .lte("starts_at", end.toISOString());

  if (error) {
    console.error("Error cargando datos del mes:", error);
    return [];
  }

  return data || [];
}

async function loadLast12Months() {
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const { data, error } = await supabase
    .from("appointments")
    .select("starts_at, price, status")
    .eq("shop_id", currentShop.id)
    .gte("starts_at", twelveMonthsAgo.toISOString())
    .lte("starts_at", now.toISOString());

  if (error) {
    console.error("Error cargando últimos 12 meses:", error);
    return [];
  }

  return data || [];
}

async function loadBarbersRanking(start, end) {
  const { data, error } = await supabase
    .from("appointments")
    .select("barber_id, barbers(name), price, status, starts_at")
    .eq("shop_id", currentShop.id)
    .gte("starts_at", start.toISOString())
    .lte("starts_at", end.toISOString());

  if (error) {
    console.error("Error cargando ranking:", error);
    return [];
  }

  const barbersMap = {};
  (data || []).forEach(apt => {
    if (!apt.barber_id) return;
    
    if (!barbersMap[apt.barber_id]) {
      barbersMap[apt.barber_id] = {
        name: apt.barbers?.name || "Sin nombre",
        citas: 0,
        ingresos: 0
      };
    }
    
    barbersMap[apt.barber_id].citas++;
    if (apt.status !== 'pending') {
      barbersMap[apt.barber_id].ingresos += parseFloat(apt.price) || 0;
    }
  });

  return Object.values(barbersMap).sort((a, b) => b.ingresos - a.ingresos);
}

async function loadTopClients() {
  const { data, error } = await supabase
    .from("appointments")
    .select("client_id, client_name, client_phone, price, status, starts_at")
    .eq("shop_id", currentShop.id);

  if (error) {
    console.error("Error cargando clientes:", error);
    return [];
  }

  const clientsMap = {};
  (data || []).forEach(apt => {
    const key = apt.client_id || apt.client_name;
    
    if (!clientsMap[key]) {
      clientsMap[key] = {
        name: apt.client_name,
        phone: apt.client_phone,
        visitas: 0,
        gastado: 0,
        ultimaVisita: null
      };
    }
    
    clientsMap[key].visitas++;
    if (apt.status !== 'pending') {
      clientsMap[key].gastado += parseFloat(apt.price) || 0;
    }
    
    const aptDate = new Date(apt.starts_at);
    if (!clientsMap[key].ultimaVisita || aptDate > clientsMap[key].ultimaVisita) {
      clientsMap[key].ultimaVisita = aptDate;
    }
  });

  return Object.values(clientsMap)
    .sort((a, b) => b.gastado - a.gastado)
    .slice(0, 10);
}

function calculateKPIs(appointments) {
  const total = appointments.length;
  const cancelled = appointments.filter(a => a.status === 'cancelled').length;
  const revenue = appointments
    .filter(a => a.status !== 'pending')
    .reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0);
  
  const ticket = total > 0 ? revenue / total : 0;
  const cancellationRate = total > 0 ? (cancelled / total) * 100 : 0;

  return {
    revenue,
    appointments: total,
    ticket,
    cancellationRate,
    newClients: 0,
    occupancy: 0
  };
}

function updateKPIs(current, previous) {
  const formatChange = (current, previous) => {
    if (previous === 0) return current > 0 ? '<span class="text-emerald-500 font-medium">↑ Nuevo</span>' : "—";
    const change = ((current - previous) / previous) * 100;
    const arrow = change >= 0 ? "↑" : "↓";
    const color = change >= 0 ? "text-emerald-500" : "text-red-500";
    return `<span class="${color} font-medium">${arrow} ${Math.abs(change).toFixed(1)}% vs mes anterior</span>`;
  };

  document.getElementById("kpi-revenue").textContent = `$${current.revenue.toFixed(2)}`;
  document.getElementById("kpi-revenue-change").innerHTML = formatChange(current.revenue, previous.revenue);

  document.getElementById("kpi-appointments").textContent = current.appointments;
  document.getElementById("kpi-appointments-change").innerHTML = formatChange(current.appointments, previous.appointments);

  document.getElementById("kpi-ticket").textContent = `$${current.ticket.toFixed(2)}`;
  document.getElementById("kpi-ticket-change").innerHTML = formatChange(current.ticket, previous.ticket);

  document.getElementById("kpi-cancellation").textContent = `${current.cancellationRate.toFixed(1)}%`;
  document.getElementById("kpi-cancellation-change").innerHTML = formatChange(current.cancellationRate, previous.cancellationRate);

  document.getElementById("kpi-new-clients").textContent = "—";
  document.getElementById("kpi-new-clients-change").textContent = "Próximamente";

  document.getElementById("kpi-occupancy").textContent = "—";
  document.getElementById("kpi-occupancy-change").textContent = "Próximamente";
}

function renderRevenueChart(data) {
  const ctx = document.getElementById("revenue-chart").getContext("2d");
  const isDark = document.documentElement.classList.contains("dark");
  
  const monthsMap = {};
  data.forEach(apt => {
    if (apt.status === 'pending') return;
    
    const date = new Date(apt.starts_at);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    if (!monthsMap[key]) monthsMap[key] = 0;
    monthsMap[key] += parseFloat(apt.price) || 0;
  });

  const labels = Object.keys(monthsMap).sort();
  const values = labels.map(key => monthsMap[key]);

  if (revenueChart) revenueChart.destroy();

  const barColor = isDark ? 'rgba(234, 179, 8, 0.8)' : 'rgba(234, 179, 8, 0.9)';
  const borderColor = 'rgba(234, 179, 8, 1)';
  const textColor = isDark ? '#cbd5e1' : '#4b5563';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

  revenueChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels.map(label => {
        const [year, month] = label.split('-');
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('es', { month: 'short', year: 'numeric' });
      }),
      datasets: [{
        label: 'Ingresos',
        data: values,
        backgroundColor: barColor,
        borderColor: borderColor,
        borderWidth: 2,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#1f2937' : '#ffffff',
          titleColor: textColor,
          bodyColor: textColor,
          borderColor: isDark ? '#374151' : '#e5e7eb',
          borderWidth: 1,
          callbacks: {
            label: (context) => `$${context.parsed.y.toFixed(2)}`
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: textColor,
            font: { size: window.innerWidth < 640 ? 10 : 12 }
          },
          grid: { color: gridColor }
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: textColor,
            callback: (value) => `$${value}`
          },
          grid: { color: gridColor }
        }
      }
    }
  });
}

function renderBarbersTable(barbers) {
  const tbody = document.getElementById("barbers-tbody");
  
  if (!barbers.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-muted">Sin datos este mes</td></tr>`;
    return;
  }

  const daysInMonth = new Date().getDate();

  tbody.innerHTML = barbers.map((barber, index) => `
    <tr class="hover:bg-surface-raised/50 transition">
      <td class="px-4 py-3 text-primary font-semibold">${index + 1}</td>
      <td class="px-4 py-3 text-primary">${barber.name}</td>
      <td class="px-4 py-3 text-secondary">${barber.citas}</td>
      <td class="px-4 py-3 text-brand-400 font-semibold">$${barber.ingresos.toFixed(2)}</td>
      <td class="px-4 py-3 text-secondary">$${(barber.ingresos / daysInMonth).toFixed(2)}</td>
    </tr>
  `).join("");
}

function renderHeatmap(appointments) {
  const tbody = document.getElementById("heatmap-tbody");
  const isDark = document.documentElement.classList.contains("dark");
  
  const heatmap = {};
  const hours = [];
  
  appointments.forEach(apt => {
    const date = new Date(apt.starts_at);
    const day = date.getDay();
    const hour = date.getHours();
    
    if (!heatmap[hour]) heatmap[hour] = {};
    if (!heatmap[hour][day]) heatmap[hour][day] = 0;
    heatmap[hour][day]++;
    
    if (!hours.includes(hour)) hours.push(hour);
  });

  hours.sort((a, b) => a - b);

  if (!hours.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-8 text-center text-muted">Sin datos este mes</td></tr>`;
    return;
  }

  tbody.innerHTML = hours.map(hour => {
    const row = heatmap[hour] || {};
    const total = Object.values(row).reduce((sum, count) => sum + count, 0);
    
    const cells = [1, 2, 3, 4, 5, 6, 0].map(day => {
      const count = row[day] || 0;
      const intensity = count > 0 ? Math.min(count * 0.3, 1) : 0;
      
      const bgColor = isDark 
        ? `rgba(234, 179, 8, ${intensity * 0.8})`
        : `rgba(234, 179, 8, ${intensity})`;
      
      const textColor = count > 0 
        ? (isDark && intensity > 0.5 ? '#ffffff' : '#1f2937')
        : (isDark ? '#64748b' : '#9ca3af');
      
      return `<td class="px-3 py-2 text-center font-medium" style="background-color: ${bgColor}; color: ${textColor}">${count || '—'}</td>`;
    }).join("");

    return `
      <tr class="hover:bg-surface-raised/50 transition">
        <td class="px-3 py-2 text-primary font-medium">${String(hour).padStart(2, '0')}:00</td>
        ${cells}
        <td class="px-3 py-2 text-right text-primary font-semibold">${total}</td>
      </tr>
    `;
  }).join("");
}

function renderClientsTable(clients) {
  const tbody = document.getElementById("clients-tbody");
  
  if (!clients.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-muted">Sin datos</td></tr>`;
    return;
  }

  tbody.innerHTML = clients.map((client, index) => {
    const lastVisit = client.ultimaVisita 
      ? formatDaysAgo(client.ultimaVisita)
      : "—";

    return `
      <tr class="hover:bg-surface-raised/50 transition">
        <td class="px-4 py-3 text-primary font-semibold">${index + 1}</td>
        <td class="px-4 py-3">
          <p class="text-primary font-medium">${client.name}</p>
          ${client.phone ? `<p class="text-xs text-muted">${client.phone}</p>` : ''}
        </td>
        <td class="px-4 py-3 text-secondary">${client.visitas}</td>
        <td class="px-4 py-3 text-brand-400 font-semibold">$${client.gastado.toFixed(2)}</td>
        <td class="px-4 py-3 text-muted">${lastVisit}</td>
      </tr>
    `;
  }).join("");
}

function renderComparison(current, previous) {
  const tbody = document.getElementById("comparison-tbody");
  
  const metrics = [
    { name: "Ingresos", current: current.revenue, previous: previous.revenue, format: v => `$${v.toFixed(2)}` },
    { name: "Citas", current: current.appointments, previous: previous.appointments, format: v => v },
    { name: "Ticket Promedio", current: current.ticket, previous: previous.ticket, format: v => `$${v.toFixed(2)}` },
    { name: "Tasa de Cancelación", current: current.cancellationRate, previous: previous.cancellationRate, format: v => `${v.toFixed(1)}%` }
  ];

  tbody.innerHTML = metrics.map(metric => {
    const change = metric.previous > 0 ? ((metric.current - metric.previous) / metric.previous) * 100 : 0;
    const arrow = change >= 0 ? "↑" : "↓";
    const color = change >= 0 ? "text-emerald-500" : "text-red-500";
    const bgColor = change >= 0 ? "bg-emerald-500/10" : "bg-red-500/10";

    return `
      <tr class="hover:bg-surface-raised/50 transition">
        <td class="px-4 py-3 text-primary font-medium">${metric.name}</td>
        <td class="px-4 py-3 text-primary">${metric.format(metric.current)}</td>
        <td class="px-4 py-3 text-secondary">${metric.format(metric.previous)}</td>
        <td class="px-4 py-3">
          <span class="px-2 py-1 rounded ${bgColor} ${color} text-sm font-semibold">
            ${arrow} ${Math.abs(change).toFixed(1)}%
          </span>
        </td>
      </tr>
    `;
  }).join("");
}

function formatDaysAgo(date) {
  const now = new Date();
  const diff = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  if (diff < 7) return `Hace ${diff} días`;
  if (diff < 30) return `Hace ${Math.floor(diff / 7)} semanas`;
  return `Hace ${Math.floor(diff / 30)} meses`;
}

// Observar cambios de tema
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.attributeName === "class") {
      loadAllReports();
    }
  });
});

observer.observe(document.documentElement, { attributes: true });