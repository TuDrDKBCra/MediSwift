# MediSwift Hospital — Contexto del proyecto e instrucciones

Documento de continuidad para retomar el desarrollo en otro dispositivo o en una nueva sesión con el agente de IA.

**Última actualización:** agosto 2026  
**Hospital:** MediSwift Hospital — Mexicali, B.C.  
**Proyecto Firebase:** `mediswift-hospital`  
**URL producción:** https://mediswift-hospital.web.app  
**Dominio institucional:** `@mediswift.com`

---

## Resumen de la plática (qué construimos)

### Objetivo general
Sistema HIS (Hospital Information System) para **Urgencias** de MediSwift Hospital: registro de pacientes, nota médica, solicitudes de laboratorio/imagen, recetas ligadas a inventario de farmacia, formatos de aseguradoras, reportes y acceso por roles. Panel de inicio con acceso rápido a módulos y alerta de pacientes en espera.

### Funcionalidades implementadas

| Área | Detalle |
|------|---------|
| **Interfaz HIS** | Estilo profesional tipo OpenEMR, colores y logo del hospital |
| **Firebase** | Auth + Firestore en tiempo real (`patients`, `meds`, `users`) |
| **Modo oscuro/claro** | Toggle en header |
| **Farmacia** | Inventario desde Excel, sync en tiempo real, semáforo de stock |
| **Solicitudes** | Lab, imagen e interconsultas — imprimibles |
| **Resumen derechohabiencia** | Botón en Nota Médica: prosa SOAP sin títulos, logo, firma médico |
| **Roles y login** | Correo/contraseña, acceso limitado por cargo |
| **Responsive** | Barra inferior en móvil (máx. 5 destinos + Más), pestañas horizontales, sidebar deslizable, safe-area (notch) |
| **PWA Android/iOS** | Manifest + iconos PNG 192/512/maskable, service worker de shell (sin cachear PHI/Firebase), banner Instalar, atajos Urgencias/Farmacia/Inicio |
| **Admin usuarios** | Módulo Usuarios (solo administradora) |

### Roles del hospital

- `recepcionista` — Urgencias, Pacientes (ingreso, cola)
- `enfermeria` — Signos vitales, Solicitudes
- `medico` — Nota, Recetas, Solicitudes, Expediente
- `cirujano` / `especialista` — Nota, Solicitudes, Expediente
- `farmacia` — Inventario + recetas (lectura)
- `coordinadora_seguros` — Finanzas, Aseguradoras
- `administradora` — Todo + gestión de usuarios
- `director` — Todo en modo lectura

### Archivos clave

```
mediswift-hospital/
├── src/App.tsx                      # Orquestador principal
├── src/hooks/useAuth.ts             # Login y perfiles
├── src/constants/permissions.ts     # Matriz de roles
├── src/components/LoginScreen.tsx
├── src/views/UsersAdminView.tsx
├── src/utils/generateSoapSummary.ts # Resumen derechohabiencia
├── src/utils/print.ts
├── firestore.rules
├── .env.local                       # NO subir a Git (secretos)
├── public/CONFIGURAR-USUARIOS.txt
├── abrir-mediswift.bat              # Abre en modo app (sin barra de URL)
└── iniciar.bat / desplegar-firebase.bat
```

### Problemas resueltos en la plática

- Workspace apuntaba a `C:\WINDOWS\system32` → abrir siempre la carpeta del proyecto
- Node/npm no en PATH → usar `C:\Program Files\nodejs\npm.cmd` o `iniciar.bat`
- Logo Vite EBUSY → logo en `src/assets/`, no en `public/`
- Login no abría → reglas Firestore corregidas (usuario puede leer/crear su propio perfil)
- Auth anónima reemplazada por correo/contraseña

---

## Cómo correr el proyecto

### Requisitos
- Node.js 18+ (tienes v24)
- Cuenta Firebase proyecto `mediswift-hospital`

### Primera vez en un dispositivo

```bat
cd C:\Users\Jose\Desktop\app\emr\MedicaCiudad
npm install
```

Copiar `.env.local` desde el otro PC (o crear desde `.env.example`).

### Iniciar desarrollo

```bat
iniciar.bat
```

O manualmente:

```bat
cd C:\Users\Jose\Desktop\app\emr\MedicaCiudad
npm run dev
```

### Acceso desde tablet/móvil en la red local

```bat
npm run dev -- --host
```

Abrir en el dispositivo la URL que muestra Vite (ej. `http://192.168.x.x:5173`).

### Importar inventario farmacia

```bat
npm run import:farmacia
```

Excel de referencia: `Inventario_Farmacia_MediSwift_v001.xlsx` (o ruta personalizada)

---

## Configuración Firebase (obligatorio)

### 1. Authentication
En [Firebase Console](https://console.firebase.google.com) → proyecto `mediswift-hospital`:

- **Habilitar:** Correo/Contraseña
- **Deshabilitar:** Autenticación anónima

### 2. Variables de entorno (`.env.local`)

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=mediswift-hospital.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=mediswift-hospital
VITE_FIREBASE_STORAGE_BUCKET=mediswift-hospital.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# Primer administrador (opcional)
VITE_BOOTSTRAP_ADMIN_EMAIL=admin@mediswift.com
```

Si `VITE_BOOTSTRAP_ADMIN_EMAIL` coincide con el correo del primer usuario en Firebase Auth, al primer login se crea perfil **administradora** automáticamente.

### 3. Desplegar reglas Firestore

**Importante:** sin esto el login falla.

```bat
desplegar-firebase.bat
```

Requisito previo (una vez):

```bat
npm install -g firebase-tools
firebase login
```

### 4. Crear usuarios del hospital

1. Primer ingreso con cuenta bootstrap → rol administradora
2. Módulo **Usuarios** → Nuevo usuario (nombre, correo, contraseña, rol)
3. Ver también `public/CONFIGURAR-USUARIOS.txt`

---

## Continuar en otro dispositivo

### El código (GitHub)

**En este PC (antes de cambiar):**

```bat
cd C:\Users\Jose\Desktop\app\emr\MedicaCiudad
git add .
git commit -m "Descripción del cambio"
git push
```

**En el otro dispositivo:**

```bat
git clone <url-del-repo>
cd mediswift-hospital
npm install
```

Copiar `.env.local` manualmente (USB, OneDrive, etc.).

Abrir en Cursor: **File → Open Folder** → carpeta del proyecto.

### La plática con el agente de IA

Las conversaciones **no se sincronizan solas** entre dispositivos. Para continuar:

1. Asegúrate de haber hecho `git push` con el código actualizado.
2. En el otro dispositivo abre este archivo (`CONTEXTO-Y-INSTRUCCIONES.md`).
3. Inicia un chat nuevo en Cursor/Grok y escribe:

```
Continúa el proyecto MediSwift Hospital según CONTEXTO-Y-INSTRUCCIONES.md en el repo.
[Pega aquí lo que quieras hacer a continuación]
```

Este archivo es el puente de contexto entre equipos y sesiones.

---

## Pendientes / ideas para seguir

- Desplegar en Firebase Hosting o Vercel para acceso fuera de la red local
- Verificar que `desplegar-firebase.bat` se ejecutó tras los últimos cambios de reglas
- Adjuntar formatos PDF de aseguradoras en `public/templates/aseguradoras/`
- Auditoría de quién modificó qué (audit log en Firestore)
- Cola de escritura offline de Firestore (el SW solo sirve el cascarón de la app; los guardados siguen exigiendo red)

---

## Comandos útiles

| Comando | Acción |
|---------|--------|
| `npm run dev` | Servidor desarrollo |
| `npm run build` | Compilar producción |
| `npm run import:farmacia` | Actualizar JSON de inventario |
| `desplegar-firebase.bat` | Subir reglas Firestore |
| `iniciar.bat` | Atajo para dev con Node en PATH |
| `abrir-mediswift.bat` | Abrir producción en ventana tipo app |

---

## Mensaje para el agente (copiar/pegar)

```
Proyecto: MediSwift Hospital — HIS Urgencias, Mexicali.
Stack: React 19 + TypeScript + Vite + Tailwind + Firebase 12.
URL: https://mediswift-hospital.web.app
Lee CONTEXTO-Y-INSTRUCCIONES.md antes de editar.
Firebase: mediswift-hospital. Auth por email. Colecciones: patients, meds, users.
No abrir workspace en system32; usar la carpeta del proyecto.
```

---

*Generado para mantener continuidad del desarrollo entre dispositivos y sesiones de IA.*