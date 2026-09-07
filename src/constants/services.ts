import type { ServicePrice } from '../types/settings.ts';
import { ESTUDIOS_IMAGEN, ESTUDIOS_LAB, ESPECIALIDADES_CATALOGO_COMPLETO } from './catalogs.ts';

export const slug = (nombre: string, categoria: string) =>
  `${categoria}-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;

/**
 * Precios predeterminados de referencia para laboratorio clínico.
 */
const LAB_DEFAULT_PRICES: Record<string, number> = {
  'Biometría Hemática': 320,
  'Química Sanguínea 6 elementos': 450,
  'Tiempos de Coagulación': 380,
  'Grupo y Rh': 180,
  'EGO': 180,
  'Troponinas': 850,
  'Gasometría Arterial': 750,
  'Electrolitos Séricos': 450,
  'Perfil Hepático': 650,
  'Perfil Lipídico': 480,
  'D-Dímero': 890,
  'Procalcitonina': 1200,
  'Prueba de Embarazo (hCG)': 220,
  'Hemoglobina Glucosilada (HbA1c)': 380,
  'Cultivo y Antibiograma': 750,
};

/**
 * Precios predeterminados de referencia para imagenología y rayos X.
 */
const IMAGEN_DEFAULT_PRICES: Record<string, number> = {
  'Rx Tórax': 480,
  'Rx Columna Cervical': 580,
  'Rx Pelvis': 480,
  'Rx Miembro Superior': 480,
  'Rx Miembro Inferior': 480,
  'TAC Cráneo': 2800,
  'TAC Tórax': 3200,
  'USG FAST': 950,
  'USG Abdominal': 1200,
  'Rx Abdomen Agudo': 750,
  'TAC Abdomen y Pelvis': 4500,
  'USG Pélvico': 1100,
  'USG Doppler Vascular': 1800,
  'Resonancia Magnética': 5800,
};

export const DEFAULT_SERVICE_PRICES: ServicePrice[] = [
  // 1. Consultas Médicas e Interconsultas
  { id: slug('Consulta de urgencias', 'consulta'), nombre: 'Consulta de urgencias / Valoración inicial', categoria: 'consulta', precio: 850, activo: true, descripcion: 'Atención médica integral por médico urgenciólogo/general' },
  { id: slug('Triage y valoración rápida', 'consulta'), nombre: 'Triage y valoración rápida de signos vitales', categoria: 'consulta', precio: 350, activo: true, descripcion: 'Clasificación de prioridad y toma de signos vitales' },
  { id: slug('Interconsulta médica general', 'consulta'), nombre: 'Interconsulta Médica Especializada (General)', categoria: 'consulta', precio: 1500, activo: true, descripcion: 'Valoración intrahospitalaria por médico especialista' },

  // Generar interconsultas para especialidades clave del hospital
  ...ESPECIALIDADES_CATALOGO_COMPLETO.map((esp) => {
    let price = 1500;
    if (esp.id === 'traumatologia') price = 1600;
    if (esp.id === 'cardiologia') price = 1800;
    if (esp.id === 'neurologia' || esp.id === 'neurocirugia') price = 2000;
    if (esp.id === 'cirugia_gral') price = 1500;
    if (esp.id === 'pediatria') price = 1400;
    if (esp.id === 'ginecologia_obs') price = 1500;
    if (esp.id === 'uci') price = 2200;

    return {
      id: slug(`Interconsulta ${esp.nombre}`, 'consulta'),
      nombre: `Interconsulta Especialidad: ${esp.nombre}`,
      categoria: 'consulta' as const,
      precio: price,
      activo: true,
      descripcion: `Valoración y plan de tratamiento por especialista en ${esp.nombre}`,
    };
  }),

  // 2. Procedimientos Clínicos y Curaciones en Consultorio / Urgencias
  { id: slug('Curación menor de herida', 'procedimiento'), nombre: 'Curación menor de herida y asepsia', categoria: 'procedimiento', precio: 450, activo: true, descripcion: 'Lavado, desinfección y vendaje de herida menor' },
  { id: slug('Curación mayor o quemaduras', 'procedimiento'), nombre: 'Curación mayor / Quemaduras / Úlceras', categoria: 'procedimiento', precio: 850, activo: true, descripcion: 'Debridación, asepsia profunda y apósitos especiales' },
  { id: slug('Sutura simple menor a 5cm', 'procedimiento'), nombre: 'Sutura simple de herida (<5 cm)', categoria: 'procedimiento', precio: 1200, activo: true, descripcion: 'Afrontamiento de planos y cierre primario' },
  { id: slug('Sutura compleja o facial', 'procedimiento'), nombre: 'Sutura compleja / Facial / (>5 cm)', categoria: 'procedimiento', precio: 1800, activo: true, descripcion: 'Sutura por planos anatómicos o región estética' },
  { id: slug('Retiro de puntos o grapas', 'procedimiento'), nombre: 'Retiro de puntos o grapas quirúrgicas', categoria: 'procedimiento', precio: 250, activo: true, descripcion: 'Retiro de material de sutura y valoración de cicatriz' },
  { id: slug('Inmovilización con férula', 'procedimiento'), nombre: 'Inmovilización de extremidad con férula', categoria: 'procedimiento', precio: 1200, activo: true, descripcion: 'Colocación de férula de yeso o fibra de vidrio' },
  { id: slug('Colocación de yeso completo', 'procedimiento'), nombre: 'Colocación de bota o yeso completo', categoria: 'procedimiento', precio: 1800, activo: true, descripcion: 'Inmovilización rígida circular' },
  { id: slug('Electrocardiograma 12 derivaciones', 'procedimiento'), nombre: 'Electrocardiograma (ECG 12 derivaciones e interpretación)', categoria: 'procedimiento', precio: 450, activo: true, descripcion: 'Trazado electrocardiográfico basal con dictamen' },
  { id: slug('Instalación de sonda foley', 'procedimiento'), nombre: 'Instalación de sonda vesical (Foley)', categoria: 'procedimiento', precio: 650, activo: true, descripcion: 'Sondaje uretral estéril y fijación a bolsa colectora' },
  { id: slug('Instalación de sonda nasogástrica', 'procedimiento'), nombre: 'Instalación de sonda nasogástrica', categoria: 'procedimiento', precio: 600, activo: true, descripcion: 'Descompresión gástrica o nutrición enteral' },
  { id: slug('Punción venosa e instalación de venoclisis', 'procedimiento'), nombre: 'Punción venosa y colocación de catéter periférico', categoria: 'procedimiento', precio: 250, activo: true, descripcion: 'Acceso vascular periférico y venoclisis' },
  { id: slug('Colocación de catéter venoso central', 'procedimiento'), nombre: 'Colocación de catéter venoso central (CVC)', categoria: 'procedimiento', precio: 3500, activo: true, descripcion: 'Acceso vascular subclavio/yugular bajo técnica estéril' },
  { id: slug('Nebulización asistida', 'procedimiento'), nombre: 'Nebulización con oxígeno (por sesión)', categoria: 'procedimiento', precio: 280, activo: true, descripcion: 'Terapia broncodilatadora con micronebulizador' },
  { id: slug('Lavado gástrico de urgencia', 'procedimiento'), nombre: 'Lavado gástrico de urgencia', categoria: 'procedimiento', precio: 950, activo: true, descripcion: 'Evacuación gástrica por intoxicación o sobredosis' },
  { id: slug('Lavado ótico / extracción de cuerpo extraño', 'procedimiento'), nombre: 'Lavado ótico / Extracción de cuerpo extraño', categoria: 'procedimiento', precio: 550, activo: true, descripcion: 'Limpieza de conducto auditivo o remoción de objeto' },
  { id: slug('Drenaje de absceso o hematoma', 'procedimiento'), nombre: 'Drenaje de absceso o hematoma subcutáneo', categoria: 'procedimiento', precio: 1400, activo: true, descripcion: 'Incisión, drenaje, desbridación y canalización' },
  { id: slug('Paracentesis o toracocentesis', 'procedimiento'), nombre: 'Paracentesis / Toracocentesis evacuadora', categoria: 'procedimiento', precio: 2400, activo: true, descripcion: 'Punción descompresiva de cavidad pleural o peritoneal' },

  // 3. Quirófano e Intervenciones Quirúrgicas
  { id: slug('Uso de quirófano primera hora', 'quirofano'), nombre: 'Uso de Quirófano (Primera Hora)', categoria: 'quirofano', precio: 4500, activo: true, descripcion: 'Derecho de sala quirúrgica, monitoreo y equipo electromédico' },
  { id: slug('Uso de quirófano hora adicional', 'quirofano'), nombre: 'Uso de Quirófano (Hora o fracción adicional)', categoria: 'quirofano', precio: 2200, activo: true, descripcion: 'Tiempo de sala adicional en intervenciones prolongadas' },
  { id: slug('Paquete universal básico de quirófano', 'quirofano'), nombre: 'Paquete Universal de Insumos de Quirófano', categoria: 'quirofano', precio: 2800, activo: true, descripcion: 'Bulto quirúrgico, batas estériles, campos, gasas con trama, antisépticos' },
  { id: slug('Paquete quirúrgico mayor o laparoscopía', 'quirofano'), nombre: 'Paquete Quirúrgico Mayor / Torre Laparoscópica', categoria: 'quirofano', precio: 4500, activo: true, descripcion: 'Instrumental laparoscópico, lente, insuflador y consumibles' },
  { id: slug('Sala de recuperación postanestésica', 'quirofano'), nombre: 'Sala de Recuperación Post-Anestésica (por hora)', categoria: 'quirofano', precio: 650, activo: true, descripcion: 'Monitoreo hemodinámico y cuidados postoperatorios inmediatos' },
  { id: slug('Cirugía menor ambulatoria en quirófano', 'quirofano'), nombre: 'Procedimiento de Cirugía Menor en Quirófano', categoria: 'quirofano', precio: 3500, activo: true, descripcion: 'Tiempo quirúrgico ambulatorio con anestesia local/sedación' },
  { id: slug('Cirugía mayor hospitalaria', 'quirofano'), nombre: 'Procedimiento Quirúrgico Mayor Hospitalario', categoria: 'quirofano', precio: 8500, activo: true, descripcion: 'Tiempo quirúrgico hospitalario para intervención mayor' },

  // 4. Insumos y Materiales de Práctica Hospitalaria (Universalmente Usados)
  { id: slug('Manejo y disposición de RPBI consulta', 'insumo'), nombre: 'Manejo y Disposición de RPBI (Procedimientos Consulta)', categoria: 'insumo', precio: 150, activo: true, descripcion: 'Residuos Peligrosos Biológico-Infecciosos NOM-087' },
  { id: slug('Manejo y disposición de RPBI quirófano', 'insumo'), nombre: 'Manejo y Disposición de RPBI (Quirófano / Cirugía)', categoria: 'insumo', precio: 350, activo: true, descripcion: 'Disposición de desechos patológicos y punzocortantes quirúrgicos' },
  { id: slug('Kit de sutura estéril', 'insumo'), nombre: 'Kit Quirúrgico de Sutura Estéril', categoria: 'insumo', precio: 350, activo: true, descripcion: 'Portaagujas, tijera mayo, pinza Adson y campo fenestrado' },
  { id: slug('Material de sutura por unidad', 'insumo'), nombre: 'Material de Sutura (Seda / Nylon / Vicryl / Dermalon)', categoria: 'insumo', precio: 220, activo: true, descripcion: 'Hebras con aguja atraumática para cierre quirúrgico' },
  { id: slug('Paquete de gasas estériles y antiséptico', 'insumo'), nombre: 'Paquete de Gasas Estériles y Solución Antiséptica', categoria: 'insumo', precio: 120, activo: true, descripcion: 'Gasas estériles con Isodine / Clorhexidina / Microdacyn' },
  { id: slug('Anestésico local lidocaína 2%', 'insumo'), nombre: 'Anestésico Local (Lidocaína 2% con/sin Epinefrina)', categoria: 'insumo', precio: 180, activo: true, descripcion: 'Frasco ámpula o ampolleta para infiltración local' },
  { id: slug('Solución parenteral 1000ml y venoclisis', 'insumo'), nombre: 'Solución IV 1000ml (Fisiológica / Hartmann) + Equipo Venoclisis', categoria: 'insumo', precio: 250, activo: true, descripcion: 'Frasco parenteral con equipo normogotero/microgotero' },
  { id: slug('Catéter IV punzocat y llave 3 vías', 'insumo'), nombre: 'Catéter IV (Punzocat) + Llave de 3 Vías + Conector', categoria: 'insumo', precio: 140, activo: true, descripcion: 'Punzocat estéril con extensión y tapón libre de aguja' },
  { id: slug('Jeringas agujas y torundas', 'insumo'), nombre: 'Insumos de Inyección (Jeringas, agujas y torundas)', categoria: 'insumo', precio: 85, activo: true, descripcion: 'Material descartable para aplicación de fármacos' },
  { id: slug('Venda elástica de compresión', 'insumo'), nombre: 'Venda Elástica (5cm / 10cm / 15cm / 20cm)', categoria: 'insumo', precio: 95, activo: true, descripcion: 'Vendaje compresivo o de sujeción' },
  { id: slug('Apósito estéril o parche quirúrgico', 'insumo'), nombre: 'Apósito Hidrocoloide / Parche Quirúrgico Impermeable', categoria: 'insumo', precio: 180, activo: true, descripcion: 'Protección y barrera antibacteriana de herida' },
  { id: slug('Oxigenoterapia por hora flujo continuo', 'insumo'), nombre: 'Oxigenoterapia (por hora de flujo continuo)', categoria: 'insumo', precio: 220, activo: true, descripcion: 'Suministro de oxígeno medicinal por toma/tanque' },
  { id: slug('Mascarilla o puntas nasales', 'insumo'), nombre: 'Puntas Nasales / Mascarilla de Oxígeno con Reservorio', categoria: 'insumo', precio: 120, activo: true, descripcion: 'Dispositivo de administración de oxígeno' },
  { id: slug('Equipo para sonda foley', 'insumo'), nombre: 'Kit Insumos Sonda Foley (Sonda, bolsa recolectora, jeringa, gel)', categoria: 'insumo', precio: 380, activo: true, descripcion: 'Material integral para cateterismo urinario' },
  { id: slug('Equipo para sonda levin', 'insumo'), nombre: 'Kit Insumos Sonda Nasogástrica (Sonda Levin, jeringa asepto)', categoria: 'insumo', precio: 320, activo: true, descripcion: 'Material integral para intubación gástrica' },

  // 5. Hospitalización y Estancia
  { id: slug('Observación en urgencias por hora', 'hospitalizacion'), nombre: 'Observación en Urgencias (por hora)', categoria: 'hospitalizacion', precio: 650, activo: true, descripcion: 'Cama de urgencias, monitorización y cuidados de enfermería' },
  { id: slug('Cama de hospitalización general 24h', 'hospitalizacion'), nombre: 'Cama de Hospitalización General (Día / 24 horas)', categoria: 'hospitalizacion', precio: 2400, activo: true, descripcion: 'Habitación hospitalaria, enfermería y hotelería' },
  { id: slug('Cama de terapia intensiva UCI', 'hospitalizacion'), nombre: 'Terapia Intensiva / Cuidados Críticos UCI (Día / 24 hrs)', categoria: 'hospitalizacion', precio: 8500, activo: true, descripcion: 'Cama de cuidados intensivos con soporte ventilatorio continuo' },

  // 6. Laboratorio Clínico Oficial
  ...ESTUDIOS_LAB.map((nombre) => ({
    id: slug(nombre, 'laboratorio'),
    nombre,
    categoria: 'laboratorio' as const,
    precio: LAB_DEFAULT_PRICES[nombre] || 350,
    activo: true,
    descripcion: `Estudio de laboratorio clínico: ${nombre}`,
  })),

  // 7. Imagenología y Rayos X Oficial
  ...ESTUDIOS_IMAGEN.map((nombre) => ({
    id: slug(nombre, 'imagen'),
    nombre,
    categoria: 'imagen' as const,
    precio: IMAGEN_DEFAULT_PRICES[nombre] || 480,
    activo: true,
    descripcion: `Estudio de radiología / imagen: ${nombre}`,
  })),
];