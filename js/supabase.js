// js/supabase.js
// ⚠️ En producción, carga estas variables desde un archivo config.js o variables de entorno.
const SUPABASE_URL  = "https://jbfymsjrnsdvcxyknudr.supabase.co";
const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpiZnltc2pybnNkdmN4eWtudWRyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MzAyOTcsImV4cCI6MjA5OTMwNjI5N30.vmK8PtJppk58lYjb4uMdx0BpCkqF3fSf_tDZ9ELbI38";

// Cargar el SDK desde CDN (ver index.html) o importarlo si usas bundler.
// Aquí asumimos que ya está disponible como window.supabase.
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);

export const supabase = sb;
export { SUPABASE_URL, SUPABASE_ANON };