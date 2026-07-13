// js/auth.js
import { supabase } from "./supabase.js";

// ============================================
// LOGIN
// ============================================
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ 
    email, 
    password 
  });
  if (error) throw error;
  return data;
}

// ============================================
// LOGOUT
// ============================================
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  window.location.href = "/login.html";
}

// ============================================
// OBTENER SESIÓN ACTUAL
// ============================================
export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

// ============================================
// PROTEGER RUTAS
// ============================================
export async function requireAuth(redirectTo = "/login.html") {
  const session = await getSession();
  if (!session) {
    window.location.href = redirectTo;
    return null;
  }
  return session;
}

// ============================================
// RECUPERAR CONTRASEÑA
// ============================================
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password.html`
  });
  if (error) throw error;
}

// ============================================
// ACTUALIZAR CONTRASEÑA (después del reset)
// ============================================
export async function updatePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ 
    password: newPassword 
  });
  if (error) throw error;
}

// ============================================
// OBTENER O CREAR BARBERÍA DEL USUARIO
// ============================================
export async function getOrCreateBarbershop(userId, shopName) {
  // Intentar obtener la barbería existente
  const { data: existingShop, error: fetchError } = await supabase
    .from("barbershops")
    .select("*")
    .eq("owner_id", userId)
    .single();

  if (fetchError && fetchError.code !== "PGRST116") {
    throw fetchError;
  }

  // Si existe, retornarla
  if (existingShop) {
    return existingShop;
  }

  // Si no existe, crearla
  const { data: newShop, error: createError } = await supabase
    .from("barbershops")
    .insert({ 
      owner_id: userId, 
      name: shopName || "Mi Barbería" 
    })
    .select()
    .single();

  if (createError) throw createError;
  return newShop;
}

// ============================================
// ESCUCHAR CAMBIOS DE AUTENTICACIÓN
// ============================================
export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}