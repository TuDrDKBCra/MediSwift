import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  TabStopType,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = __dirname;
const NAVY = "0B2F64";
const LIME = "7CB342";
const SLATE = "334155";
const MUTED = "64748B";
const RED = "B91C1C";
const AMBER = "B45309";
const GREEN = "166534";
const LIGHT = "F1F5F9";
const WHITE = "FFFFFF";
const PAGE_W = 12240;
const PAGE_H = 15840;
const MARGIN = 1080;
const CONTENT_W = PAGE_W - MARGIN * 2; // 10080 DXA ≈ 7 in
const IMG_MAX = 620;

const border = { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" };
const borders = { top: border, bottom: border, left: border, right: border };
const noBorder = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

function px(file, maxW = IMG_MAX) {
  const map = {
    "01-inicio-desktop.png": [1440, 900],
    "02-pacientes.png": [1440, 900],
    "02b-header.png": [1440, 60],
    "03-expediente-signos.png": [1440, 900],
    "04-historia-clinica.png": [1440, 900],
    "05-farmacia.png": [1440, 900],
    "06-seguros.png": [1440, 900],
    "07-menu-cuenta.png": [1440, 900],
    "08-modo-oscuro.png": [1440, 900],
    "09-inicio-oscuro.png": [1440, 900],
    "10-inicio-movil.png": [500, 844],
    "10b-menu-movil.png": [500, 844],
    "11-login-movil.png": [500, 844],
    "12-login-desktop.png": [1440, 900],
    "logo-01-cruz-hoja.jpg": [1024, 1024],
    "logo-02-header-navy.jpg": [1024, 1024],
    "logo-03-monograma-mc.jpg": [1024, 1024],
    "logo-04-wordmark-ciudad.jpg": [1280, 720],
    "logo-05-mediswift-ave.jpg": [1024, 1024],
    "logo-actual.png": [200, 60],
  };
  const [w, h] = map[file];
  const width = Math.min(maxW, w);
  const height = Math.round(width * (h / w));
  return { width, height };
}

function img(file, alt, maxW = IMG_MAX) {
  const { width, height } = px(file, maxW);
  const ext = path.extname(file).toLowerCase();
  const type = ext === ".jpg" || ext === ".jpeg" ? "jpg" : "png";
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 80 },
    children: [
      new ImageRun({
        type,
        data: fs.readFileSync(path.join(DIR, file)),
        transformation: { width, height },
        altText: { name: alt, description: alt, title: alt },
      }),
    ],
  });
}

function caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    children: [
      new TextRun({
        text,
        italics: true,
        size: 18,
        color: MUTED,
        font: "Arial",
      }),
    ],
  });
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 160, line: 276 },
    children: [
      new TextRun({
        text,
        font: "Arial",
        size: 22,
        color: SLATE,
        ...opts,
      }),
    ],
  });
}

function bullet(text, ref = "bullets") {
  return new Paragraph({
    numbering: { reference: ref, level: 0 },
    spacing: { after: 80 },
    children: [new TextRun({ text, font: "Arial", size: 22, color: SLATE })],
  });
}

function idea(text) {
  return new Paragraph({
    numbering: { reference: "ideas", level: 0 },
    spacing: { after: 80 },
    children: [new TextRun({ text, font: "Arial", size: 22, color: "0F172A" })],
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: NAVY, space: 4 },
    },
    spacing: { before: 360, after: 200 },
    children: [new TextRun({ text, font: "Arial", size: 32, bold: true, color: NAVY })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 140 },
    children: [new TextRun({ text, font: "Arial", size: 26, bold: true, color: NAVY })],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
    children: [new TextRun({ text, font: "Arial", size: 24, bold: true, color: "1E3A5F" })],
  });
}

function label(kind, text) {
  const colors = {
    Hallazgo: { fill: "FEF2F2", color: RED },
    Idea: { fill: "ECFDF5", color: GREEN },
    Prioridad: { fill: "FFFBEB", color: AMBER },
  };
  const c = colors[kind] || colors.Hallazgo;
  return new Paragraph({
    spacing: { before: 80, after: 80 },
    shading: { type: ShadingType.CLEAR, fill: c.fill },
    border: {
      left: { style: BorderStyle.SINGLE, size: 24, color: c.color, space: 8 },
    },
    children: [
      new TextRun({ text: `${kind}: `, bold: true, size: 22, color: c.color, font: "Arial" }),
      new TextRun({ text, size: 22, color: SLATE, font: "Arial" }),
    ],
  });
}

function cell(text, width, opts = {}) {
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: { fill: opts.fill || WHITE, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            font: "Arial",
            size: opts.size || 20,
            bold: !!opts.bold,
            color: opts.color || SLATE,
          }),
        ],
      }),
    ],
  });
}

function table(headers, rows, widths) {
  const headerRow = new TableRow({
    children: headers.map((h, i) =>
      cell(h, widths[i], { fill: NAVY, color: WHITE, bold: true }),
    ),
  });
  const body = rows.map(
    (r) => new TableRow({ children: r.map((v, i) => cell(String(v), widths[i], r._opts?.[i])) }),
  );
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [headerRow, ...body],
  });
}

const children = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 80 },
    children: [
      new TextRun({
        text: "HOSPITAL MÉDICA DE LA CIUDAD",
        font: "Arial",
        size: 22,
        color: LIME,
        bold: true,
        characterSpacing: 240,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 120 },
    children: [
      new TextRun({
        text: "Revisión de interfaz y propuesta de marca",
        font: "Arial",
        size: 48,
        bold: true,
        color: NAVY,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [
      new TextRun({
        text: "MediSwift HIS  ·  capturas reales de http://localhost:5173/",
        font: "Arial",
        size: 22,
        color: MUTED,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
    children: [
      new TextRun({
        text: "2 de septiembre de 2026  ·  escritorio 1440×900 y móvil 390×844",
        font: "Arial",
        size: 20,
        color: MUTED,
      }),
    ],
  }),
  img("02b-header.png", "Barra superior actual del HIS"),
  caption("Figura 0. Header actual: tres marcas conviven en la misma barra (logo, SIRES y nombre del hospital)."),

  p(
    "Este documento recorre la app tal como se ve hoy, señala las zonas que saturan o confunden, y propone un cambio concreto por cada captura. Al final hay cinco direcciones de logo alineadas con los colores reales del producto (navy #0B2F64 y verde lima del emblema actual).",
  ),

  h1("1. Cómo se hizo esta revisión"),
  bullet("Se abrió MediSwift HIS en Chrome DevTools sobre Vite local (http://localhost:5173/)."),
  bullet("Sesión de demostración, rol Administrador, paciente de referencia Arturo Ortiz Ávalos (MDCXLS0003)."),
  bullet("Pantallas: login, inicio, pacientes, expediente, historia clínica, farmacia, seguros, menú de cuenta, modo oscuro y vista móvil."),
  bullet("No se implementó ningún cambio de código: esto es un informe de diseño para decidir, no un parche."),

  h1("2. Mapa de prioridades"),
  table(
    ["Área", "Problema", "Impacto", "Esfuerzo"],
    [
      ["Header / marca", "Tres nombres de producto a la vez", "Alto", "Bajo"],
      ["Inicio", "Calendario vacío + KPIs contradictorios", "Alto", "Medio"],
      ["Expediente", "Cola + ficha + pestañas + documentos apilados", "Alto", "Medio"],
      ["Directorio", "IDs técnicos y acción única de borrar", "Alto", "Bajo"],
      ["Seguros", "Selector con duplicados y nombres basura", "Alto", "Medio"],
      ["Historia clínica", "Barra de herramientas todavía densa", "Medio", "Medio"],
      ["Móvil", "Header saturado; el resto escala bien", "Medio", "Medio"],
      ["Modo oscuro", "Ya es usable; pulir tokens restantes", "Bajo", "Bajo"],
      ["Login", "Sólido; unificar marca con el header", "Bajo", "Bajo"],
    ],
    [2200, 3880, 2000, 2000],
  ),
  new Paragraph({ spacing: { after: 200 }, children: [] }),

  h1("3. Header y marca en pantalla"),
  img("02b-header.png", "Header de MediSwift HIS"),
  caption("Figura 1. De izquierda a derecha: historial, logo, wordmark SIRES, cinco módulos, estado, Accesibilidad y cuenta."),

  label(
    "Hallazgo",
    "En 1440 px la barra intenta ser navegación, marca, estatus operativo y cuenta al mismo tiempo. El logo ya dice «Médica de la Ciudad»; al lado se repite «SIRES - Hospital Médica de la Ciudad»; el H1 de la página lo vuelve a escribir. El usuario no sabe si el producto se llama Médica de la Ciudad, SIRES o MediSwift.",
  ),
  h3("Qué cambiar"),
  idea("Dejar un solo lockup: emblema + «Médica de la Ciudad». Quitar el wordmark SIRES del header (puede vivir en pie de página o en documentos NOM-024)."),
  idea("Los módulos (Inicio, Admisión, Pacientes, Farmacia, Seguros) deben ser el único menú. Quitar el bloque «MÓDULOS» duplicado al final del inicio."),
  idea("Mover «Accesibilidad» dentro del menú de cuenta. En el header basta un icono de usuario + indicador En línea."),
  idea("La cinta de demostración puede ser un chip discreto junto al nombre de cuenta, no una franja de ancho completo que empuja el layout."),
  idea("Los botones atrás/adelante son poco hospitalarios. Si se conservan, que sean un historial «Usted está en…» con migas, no chevrones vacíos."),

  h1("4. Inicio (tablero del día)"),
  img("01-inicio-desktop.png", "Tablero de inicio en modo claro"),
  caption("Figura 2. Inicio en escritorio: la agenda ocupa la mitad izquierda; el itinerario, pendientes y camas se apilan a la derecha y se recortan."),

  label(
    "Hallazgo",
    "El calendario mensual está vacío en septiembre y aun así se lleva ~50 % del viewport. Los KPIs dicen EN ESPERA 0 y EN CONSULTA 0, pero ACTIVOS 4 y el itinerario muestra tres consultas del día. Esa contradicción rompe la confianza en el tablero. Camas y el atajo de módulos quedan debajo del pliegue.",
  ),
  h3("Qué cambiar"),
  idea("Invertir la jerarquía: el itinerario del día (quién está aquí ahora) debe ser el bloque dominante. El calendario mensual pasa a una pestaña o a un widget compacto «próximos 7 días»."),
  idea("Unificar KPIs con la misma fuente de verdad: si hay 4 pacientes en consulta, EN CONSULTA debe ser 4. Colorear por umbral (espera > 15 min = ámbar)."),
  idea("El reloj ornamental se puede reducir a la fecha en el header. Ese espacio sirve mejor para «Siguiente paciente» o «Cama libre más cercana»."),
  idea("Corregir el texto «Vista del lista» → «Lista»."),
  idea("Camas: un mapa compacto de 7 celdas cabe en una sola fila; no necesita tres subtítulos y un bloque de «EN CONSULTA» que duplica el itinerario."),

  img("09-inicio-oscuro.png", "Tablero de inicio en modo oscuro"),
  caption("Figura 3. El modo oscuro del inicio es coherente; el problema es de layout, no de color."),

  h1("5. Directorio de pacientes"),
  img("02-pacientes.png", "Directorio e historial de pacientes"),
  caption("Figura 4. Tabla de 81 expedientes: columnas de aseguradora en slug, edad 0 años y la única acción visible es eliminar."),

  label(
    "Hallazgo",
    "La tabla es un listado de base de datos, no una cola clínica. «chubb», «qualitas» y «aseg_general_de_seguros_3193» no son nombres que recepción deba leer. Salcedo Farías aparece con «0 años» porque falta fecha de nacimiento. El subtítulo «100 en papelera» asusta y no ayuda a atender. La única acción por fila es el bote de basura: abrir el expediente exige adivinar que el nombre es clicable.",
  ),
  h3("Qué cambiar"),
  idea("Mostrar aseguradora con nombre comercial (CHUBB, Qualitas, Particular). Guardar el id interno fuera de la UI."),
  idea("Edad: si no hay nacimiento, mostrar «Edad no registrada», nunca «0 años»."),
  idea("Primera acción de cada fila: «Abrir expediente». El borrado, solo en menú ⋮ y solo para administradora."),
  idea("Reducir columnas en escritorio a: paciente, folio, estado, triage, aseguradora, saldo. El resto en el detalle."),
  idea("Ocultar el conteo de papelera del encabezado; déjelo dentro de la pestaña Papelera."),
  idea("Renombrar «Traer historias de AcheSwift» a «Importar historias clínicas» o moverlo a Configuración."),

  h1("6. Expediente: la ventana más saturada"),
  img("03-expediente-signos.png", "Expediente en pestaña Signos vitales con cola abierta"),
  caption("Figura 5. Al abrir un paciente conviven: KPIs globales, cola de 4, ficha, pestañas, lista de documentos con borrar, y el formulario de signos."),

  label(
    "Hallazgo",
    "Esta es la pantalla que más confunde. El ojo no tiene un punto de entrada. La cola a la izquierda (correcta para triaje) pelea con la ficha, con una tira de documentos oficiales y con signos vitales vacíos (--/--). Cada documento trae su propio botón rojo «Eliminar por completo (admin)». Los indicadores superiores marcan TRIAGE 0 / CONSULTA 0 mientras el paciente está En consulta.",
  ),
  h3("Qué cambiar"),
  idea("Al abrir Historia clínica, colapsar la cola (ya empieza a ocurrir). Al abrir Signos, dejar la cola visible: es el contexto de urgencias."),
  idea("Una sola ficha compacta: nombre, folio, triage, estado, cama. Quitar de esta vista «Calculadoras», el selector AcheSwift y el flujo de atención en párrafo."),
  idea("Los documentos de la visita van a la pestaña «Solicitudes / Notas», no como lista eterna sobre signos vitales. Un contador «9 notas» basta."),
  idea("Eliminar (admin) no debe ser un botón permanente por fila. Menú ⋮ en cada nota, o solo en el visor de impresión."),
  idea("Signos vacíos: mostrar un CTA «Capturar signos» en lugar de una retícula de campos deshabilitados con --."),

  h1("7. Historia clínica"),
  img("04-historia-clinica.png", "Historia clínica NOM-004 del paciente"),
  caption("Figura 6. Historia clínica a pantalla completa: mejor ordenada, pero con dos barras de herramientas y el asistente clínico encima del formulario."),

  label(
    "Hallazgo",
    "El rediseño reciente se nota: la cola se oculta y el formulario usa el ancho. Siguen sobrando controles. Hay un selector de tipo de nota en la ficha y otro igual (AcheSwift) dentro de la HC. El navegador salta de la sección 5 a la 8 (faltan 6 y 7 a la vista). El chip «2/9 · 22 %» no se entiende. El IMC pide peso y talla aunque 70.5 kg y 170 cm ya están capturados.",
  ),
  h3("Qué cambiar"),
  idea("Una sola barra: Editar | Guardar | PDF oficial | Formatos. Calculadoras, Vademécum, Word y SOAP van al asistente colapsado o a un menú «Más»."),
  idea("Un solo selector de plantilla (Adulto / Ped / RN / SOAP). No repetirlo en ficha y en HC."),
  idea("Renombrar «2/9 · 22 %» a «Completitud: 2 de 9 apartados»."),
  idea("Calcular IMC en cuanto existan peso y talla; no mostrar el placeholder «Ingrese peso y talla»."),
  idea("Si las secciones 6 y 7 existen, mostrarlas en el índice. Si se fusionaron, renumerar 1–9 para no parecer un expediente incompleto."),

  h1("8. Farmacia"),
  img("05-farmacia.png", "Inventario de farmacia hospitalaria"),
  caption("Figura 7. Inventario denso: KPIs útiles arriba, tabla con nomenclatura mezclada y caducidades en rojo."),

  label(
    "Hallazgo",
    "Los filtros de caducidad y stock son claros. La tabla mezcla catálogo sucio (Amoxicilina 500 mg vs AMOXICILINA 500MG CÁPSULAS, códigos J01CA04 vs AMOX-500). «VENCIDOS / ≤7D» es un título ilegible. No hay agrupación visual por anaquel o por criticidad más allá del color de texto.",
  ),
  h3("Qué cambiar"),
  idea("Normalizar el maestro: un nombre comercial, una presentación, un código ATC. Los duplicados se fusionan en importación."),
  idea("KPI en lenguaje humano: «5 vencidos», «2 caducan en 30 días», «20 bajo mínimo»."),
  idea("Fila vencida con fondo rosa suave, no solo texto rojo. Fila controlada (morfina, midazolam) con candado visible."),
  idea("La tarjeta «No hay solicitudes pendientes» puede ser un chip, no un encabezado H3 que compite con el título del inventario."),

  h1("9. Seguros y finanzas"),
  img("06-seguros.png", "Módulo de cuentas hospitalarias y cobranza"),
  caption("Figura 8. Tres botones-sección gigantes y un combo de paciente con decenas de duplicados («Paciente sin nombre», «Prueba 2», slugs de aseguradora)."),

  label(
    "Hallazgo",
    "El combo PACIENTE es un volcado de Firestore: pruebas, nombres invertidos, «Si», «sasa saaafafafa fafa» y el id aseg_general_de_seguros_3193. Nadie de caja puede trabajar así. Los botones 1 / 2 / 3 ocupan una fila entera para lo que debería ser una pestaña. El saldo ($450) se lee bien; el resto no.",
  ),
  h3("Qué cambiar"),
  idea("Reemplazar el <select> por un buscador con autocompletado (nombre o folio). Ocultar cuentas de prueba y pacientes sin nombre en producción."),
  idea("Pestañas compactas: Cobranza | Informes | Tarifario. El estilo actual parece un asistente de tres pasos, no un módulo diario."),
  idea("Mostrar «CHUBB» / «Qualitas» / «Particular», nunca el id interno."),
  idea("Un panel izquierdo con «9 cuentas con saldo» como lista, y a la derecha el detalle del seleccionado. Es el patrón de cualquier caja hospitalaria."),

  h1("10. Menú de cuenta"),
  img("07-menu-cuenta.png", "Menú de cuenta y configuración"),
  caption("Figura 9. El menú mezcla tutoriales, reportes, usuarios, apariencia, atajos y cierre de sesión. Accesibilidad ya existe como botón en el header."),

  label(
    "Hallazgo",
    "Hay dos entradas de Accesibilidad (header + menú). Presentaciones ejecutivas y tutoriales no deberían estar al mismo nivel que Cerrar sesión. Un médico de urgencias abre este menú para cambiar de rol o salir, y se encuentra una lista de once destinos.",
  ),
  h3("Qué cambiar"),
  idea("Agrupar: Cuenta (rol, apariencia, atajos, salir) / Administración (usuarios, configuración, reportes) / Ayuda (tutorial). Los de administración solo si el rol lo permite."),
  idea("Quitar el botón Accesibilidad del header; dejarlo en Cuenta."),
  idea("«Modo oscuro» puede ser un interruptor, no un renglón más de navegación."),

  h1("11. Modo oscuro"),
  img("08-modo-oscuro.png", "Seguros en modo oscuro con el menú abierto"),
  caption("Figura 10. Paleta oscura #0B132B, header navy y texto claro. Contraste general correcto."),

  label(
    "Hallazgo",
    "El modo oscuro ya es usable y el header se mantiene institucional. El menú blanco sobre el contenido oscuro está bien. El riesgo restante es el de siempre: tablas y badges (Pendiente, Verde, Vencido) que a veces conservan fondos de modo claro.",
  ),
  h3("Qué cambiar"),
  idea("Auditar badges de estado y filas de tablas para que usen tokens dark: (ya hay data-theme; hay que completar los que aún dependen de slate-900 fijo)."),
  idea("El banner de demostración en oscuro debería ser ámbar/navy, no una franja clara que «rompe» el header."),

  h1("12. Móvil"),
  new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: [5040, 5040],
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: noBorder,
            width: { size: 5040, type: WidthType.DXA },
            children: [
              img("10-inicio-movil.png", "Inicio en viewport móvil", 240),
              caption("Figura 11a. Inicio móvil: pestañas Tablero / Agenda y barra inferior."),
            ],
          }),
          new TableCell({
            borders: noBorder,
            width: { size: 5040, type: WidthType.DXA },
            children: [
              img("10b-menu-movil.png", "Menú de cuenta en móvil", 240),
              caption("Figura 11b. El menú de cuenta cubre casi toda la pantalla."),
            ],
          }),
        ],
      }),
    ],
  }),

  label(
    "Hallazgo",
    "La barra inferior de módulos es la decisión correcta. El header móvil sigue intentando mostrar logo + wordmark + accesibilidad + cuenta, y el logo se recorta. El itinerario funciona; el calendario mensual no debería ser la vista por defecto en 390 px.",
  ),
  h3("Qué cambiar"),
  idea("Header móvil: solo emblema (sin wordmark SIRES) + cuenta. Accesibilidad dentro del menú."),
  idea("Inicio móvil por defecto = Tablero (itinerario + camas). Agenda como segunda pestaña, vista Lista o Día, no Mes."),
  idea("Menú de cuenta como hoja inferior (bottom sheet) agrupada, no un overlay que tapa el tablero entero."),

  h1("13. Acceso (login)"),
  img("12-login-desktop.png", "Pantalla de acceso en escritorio"),
  caption("Figura 12. Login en escritorio: el mejor momento de marca de toda la app. Fondo navy, logo centrado, un solo formulario."),
  img("11-login-movil.png", "Pantalla de acceso en móvil", 260),
  caption("Figura 13. Login móvil. Clara y usable; el logo actual se ve pequeño y pixelado al ampliarse."),

  label(
    "Hallazgo",
    "El login es la pantalla más limpia. El problema es de consistencia: aquí la marca se siente hospital; dentro del HIS se siente software (SIRES + MediSwift + Antigravity). El logo PNG de 200×60 se ve suave al escalar. El pie menciona Ache-Swift, un nombre que recepción no necesita ver.",
  ),
  h3("Qué cambiar"),
  idea("Usar el mismo lockup del login en el header interno (emblema + Médica de la Ciudad + Mexicali)."),
  idea("Sustituir el PNG actual por un SVG o PNG @2x del logo elegido."),
  idea("Pie de login: «Sistema hospitalario · NOM-004 / NOM-024». AcheSwift y Antigravity no van en la puerta de entrada."),

  h1("14. Pie de página y créditos"),
  p(
    "El footer actual lee: «MediSwift por Dr.JFSF impulsado por Antigravity · SIRES / NOM-024-SSA3-2012 (ECE)». En un HIS de producción, el crédito de la herramienta de desarrollo no debe aparecer junto a la norma oficial. Sugiero: «Hospital Médica de la Ciudad · Mexicali, B.C. · NOM-004 / NOM-024» y, si se desea, un «MediSwift» discreto como nombre del sistema, no como firma de autor.",
  ),

  h1("15. Principios para las siguientes iteraciones"),
  bullet("Una marca en pantalla: Hospital Médica de la Ciudad. MediSwift es el sistema; SIRES es el marco normativo; AcheSwift es el editor embebido."),
  bullet("Una acción primaria por vista. Si hay más de tres botones de igual peso, agrupar."),
  bullet("Nombres humanos: aseguradoras, estados, caducidades. Los ids se quedan en datos."),
  bullet("El expediente usa todo el ancho cuando se edita; la cola es un cajón, no una columna permanente."),
  bullet("Móvil: tablero del día primero, calendario después."),
  bullet("No borrar funciones (Antigravity / AcheSwift / calculadoras): reubicarlas en «Más» o en el asistente colapsado."),

  new Paragraph({ children: [new PageBreak()] }),
  h1("16. Propuestas de logo"),
  p(
    "Hoy el hospital usa un emblema de cruz y hoja en verde lima sobre wordmark navy. La idea no está mal; el archivo es pequeño, el header lo duplica con SIRES y no hay versión para favicon, documento membretado ni icono de PWA. Abajo hay cinco direcciones. Todas usan la paleta real de la app (navy #0B2F64 y lima #7CB342).",
  ),

  h2("Logo actual (referencia)"),
  img("logo-actual.png", "Logo actual de Médica de la Ciudad", 200),
  caption("Figura 14. Archivo actual (logo-mediswift.png, 200×60). Legible en header, frágil al ampliarse en login."),

  h2("A. Cruz y hoja, refinada  —  recomendada para el HIS"),
  img("logo-01-cruz-hoja.jpg", "Propuesta de emblema cruz y hoja", 280),
  caption("Figura 15. Misma idea del logo actual, geometría más limpia. Sirve como icono de app, favicon y sello en PDF."),
  p(
    "Por qué encaja: no inventa una marca nueva; ordena la que el hospital ya reconoce. En el header iría este emblema a 32–40 px, sin el wordmark SIRES al lado. En documentos NOM-024 se combina con el nombre en navy.",
  ),

  h2("B. Versión para header oscuro"),
  img("logo-02-header-navy.jpg", "Propuesta de logo sobre fondo navy", 280),
  caption("Figura 16. Cruz blanca + hoja lima + wordmark en una sola pieza, pensada para la barra #0B2F64."),
  p(
    "Por qué encaja: el header ya es navy. Un PNG recortado sobre fondo blanco obliga a transparencias y halos. Esta variante nace para esa barra y para el splash / login.",
  ),

  h2("C. Monograma MC  —  favicon, receta, bordado"),
  img("logo-03-monograma-mc.jpg", "Monograma MC con cruz", 280),
  caption("Figura 17. M + C entrelazadas, cruz lima en el vano. Funciona a 16 px (pestaña del navegador) y en recetas."),
  p(
    "Por qué encaja: «Médica de la Ciudad» es largo. El HIS necesita un isotipo que sobreviva en la pestaña, en el PWA y en el botón flotante de paciente. No sustituye al wordmark; lo complementa.",
  ),

  h2("D. Wordmark con cruz-ciudad  —  papelería y portada"),
  img("logo-04-wordmark-ciudad.jpg", "Wordmark Médica de la Ciudad con skyline", 520),
  caption("Figura 18. Cruz lima con silueta urbana + «Médica de la Ciudad / Mexicali · Cuidamos la vida». Ideal para membrete, informe de aseguradora y diapositivas."),
  p(
    "Por qué encaja: el nombre ya es «de la Ciudad». La skyline traduce eso sin copiar un edificio real. Uso: PDF, Word, portada de login a pantalla completa. No usarla en el header (es demasiado ancha); ahí va A o B."),
  p(
    "Nota: este render es un concepto. Antes de producción hay que pasar el dibujo a SVG y revisar el kerning del lema.",
  ),

  h2("E. Emblema MediSwift (el software, no el hospital)"),
  img("logo-05-mediswift-ave.jpg", "Emblema MediSwift ave y cruz", 280),
  caption("Figura 19. Ave navy + cruz lima. Identidad del sistema HIS, distinta de la del hospital."),
  p(
    "Por qué encaja: conviene separar las dos marcas. El hospital es Médica de la Ciudad (confianza clínica, Mexicali). El producto es MediSwift (velocidad, expediente, AcheSwift embebido). Esta marca puede vivir en «Acerca de», en la PWA y en presentaciones comerciales, no en la receta ni en el consentimiento informado."),

  h2("Cómo las usaría en la app"),
  table(
    ["Superficie", "Hoy", "Propuesta"],
    [
      ["Header del HIS", "Logo + SIRES + nombre", "Emblema A o B + «Médica de la Ciudad»"],
      ["Login / splash", "PNG 200×60", "Variante B a SVG, lema Cuidamos la vida"],
      ["Favicon / PWA", "Genérico o el PNG chico", "Monograma C"],
      ["PDF / receta / NOM-024", "Logo pixelado", "Wordmark D o A + datos fiscales"],
      ["Acerca de / pie", "MediSwift + Antigravity", "MediSwift (emblema E) + NOM-024"],
    ],
    [2520, 3780, 3780],
  ),

  h2("Paleta recomendada (ya está en el producto)"),
  table(
    ["Token", "Hex", "Uso"],
    [
      ["Navy institucional", "#0B2F64", "Header, títulos, wordmark"],
      ["Lima vital", "#7CB342", "Emblema, estados OK, acentos"],
      ["Slate texto", "#0F172A / #E2E8F0", "Texto principal claro / oscuro"],
      ["Ámbar clínico", "#B45309", "Pendiente, caducidad próxima"],
      ["Rojo triage", "#B91C1C", "Urgente, vencido, destructivo"],
    ],
    [2800, 2520, 4760],
  ),

  h1("17. Siguiente paso sugerido"),
  p(
    "Si este informe se aprueba, el orden de implementación más rentable es: (1) unificar marca en header y login, (2) corregir KPIs y nombres de aseguradora, (3) aligerar expediente (cola colapsable + documentos en su pestaña), (4) sustituir el combo de Seguros por búsqueda, (5) redibujar el logo elegido a SVG y usarlo en header, favicon y membrete. Nada de lo anterior implica borrar AcheSwift, calculadoras ni formatos oficiales: se reubican.",
  ),
  p("Capturas y propuestas de logo quedan en la carpeta docs/ux-audit-2026-09 junto a este archivo."),
];

const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      {
        id: "Heading1",
        name: "Heading 1",
        basedOn: "Normal",
        next: "Normal",
        quickFormat: true,
        run: { size: 32, bold: true, font: "Arial", color: NAVY },
        paragraph: { spacing: { before: 360, after: 200 }, outlineLevel: 0 },
      },
      {
        id: "Heading2",
        name: "Heading 2",
        basedOn: "Normal",
        next: "Normal",
        quickFormat: true,
        run: { size: 26, bold: true, font: "Arial", color: NAVY },
        paragraph: { spacing: { before: 280, after: 140 }, outlineLevel: 1 },
      },
      {
        id: "Heading3",
        name: "Heading 3",
        basedOn: "Normal",
        next: "Normal",
        quickFormat: true,
        run: { size: 24, bold: true, font: "Arial", color: "1E3A5F" },
        paragraph: { spacing: { before: 200, after: 100 }, outlineLevel: 2 },
      },
    ],
  },
  numbering: {
    config: [
      {
        reference: "bullets",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "•",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
        ],
      },
      {
        reference: "ideas",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "→",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: PAGE_W, height: PAGE_H },
          margin: { top: 1080, right: MARGIN, bottom: 1080, left: MARGIN },
        },
      },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              border: {
                bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 4 },
              },
              children: [
                new TextRun({
                  text: "Médica de la Ciudad  ·  revisión de interfaz",
                  font: "Arial",
                  size: 18,
                  color: NAVY,
                  bold: true,
                }),
              ],
            }),
          ],
        }),
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              border: {
                top: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1", space: 6 },
              },
              tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }],
              children: [
                new TextRun({
                  text: "MediSwift HIS  ·  confidencial interno",
                  font: "Arial",
                  size: 16,
                  color: MUTED,
                }),
                new TextRun({ text: "\t", font: "Arial", size: 16 }),
                new TextRun({
                  text: "Pág. ",
                  font: "Arial",
                  size: 16,
                  color: MUTED,
                }),
                new TextRun({ children: [PageNumber.CURRENT], font: "Arial", size: 16, color: MUTED }),
              ],
            }),
          ],
        }),
      },
      children,
    },
  ],
});

const out = path.join(DIR, "Revision-UX-MediSwift-HIS.docx");
const buf = await Packer.toBuffer(doc);
fs.writeFileSync(out, buf);
const desktop = path.join("C:\\Users\\Jose\\Desktop", "Revision-UX-MediSwift-HIS.docx");
fs.copyFileSync(out, desktop);
console.log("Wrote", out, buf.length, "bytes");
console.log("Copied", desktop);
