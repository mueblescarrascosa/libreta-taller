// Datos públicos de conexión (la clave publicable no da acceso sin sesión: lo protege RLS).
// Base «trabajo» desde el 28/12/2026 (antes estaba en la personal, ezbzllaowdcouwtretdg).
export const SUPABASE_URL = 'https://kseyndjbmkaflpoqitsj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_CbwajQX7DgAoK3fV6GVU5g_18CWeqMG';
export const VERSION = '1.55.0';
// Nombre que sale en los resúmenes y PDF (se le pasan a albañiles, fontaneros, electricistas…).
export const EMPRESA = 'Muebles Carrascosa';
export const COPYRIGHT = '© 2026 Alfonso Carrascosa Martínez';
export const CREDITO = 'Hecha con Claude';
export const BUCKET = 'medidas';
// Teléfono y estado del trabajo: necesitan la columna med_trabajos.datos (supabase/2026-11-11-trabajos-datos.sql).
// Mientras no exista, se quedan apagados para no enviar a la nube un campo que rechazaría.
export const TRABAJO_DATOS = true;
