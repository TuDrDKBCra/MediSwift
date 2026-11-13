/**
 * OBSOLETO. El demo de MediSwift es ahora el «modo observador» local (src/lib/demoSession.ts):
 * no usa ninguna cuenta de Firebase Auth, no lee datos reales y no guarda nada.
 *
 * Este script antes creaba/actualizaba la cuenta demo@mediswift.com con rol administradora
 * e imprimía su contraseña. Se deja sin efecto a propósito: no crear cuentas demo con privilegios.
 * La cuenta antigua (si existe) debe deshabilitarse en Firebase Console tras el VoBo.
 */
console.error(
  'create-demo-user está obsoleto: el demo es el modo observador local (sin cuenta de Firebase).\n' +
    'Para mostrar el botón en el login: VITE_ENABLE_DEMO_LOGIN=true (sin correo ni contraseña).',
);
process.exit(1);
