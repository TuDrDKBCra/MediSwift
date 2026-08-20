import pptxgen from 'pptxgenjs';
import fs from 'fs';
import path from 'path';

async function generatePresentation() {
  const pptx = new pptxgen();

  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Hospital Médica de la Ciudad';
  pptx.company = 'Hospital Médica de la Ciudad Mexicali';
  pptx.title = 'Medi-Swift HIS v2.0 — Presentación Ejecutiva y Funcional';
  pptx.subject = 'Sistema Hospitalario Integrado, Expediente NOM-004, Aseguradoras y Farmacia';

  // Paleta de Colores Institucional
  const C_NAVY = '0F1F33';
  const C_BLUE = '0284C7';
  const C_TEAL = '0D9488';
  const C_GOLD = 'D97706';
  const C_LIGHT = 'F8FAFC';
  const C_WHITE = 'FFFFFF';
  const C_DARK = '090D16';
  const C_MUTED = '475569';
  const C_CARD_BG = 'FFFFFF';
  const C_BORDER = 'CBD5E1';

  // ----------------------------------------------------
  // DIAPOSITIVA 1: Portada Ejecutiva
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_NAVY };

    // Barra superior decorativa
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.15,
      fill: { color: C_TEAL },
    });

    slide.addText('HOSPITAL MÉDICA DE LA CIUDAD · MEXICALI, B.C.', {
      x: 1.0,
      y: 1.8,
      w: 11.33,
      h: 0.4,
      fontSize: 14,
      fontFace: 'Arial',
      bold: true,
      color: C_TEAL,
      charSpacing: 2,
    });

    slide.addText('Medi-Swift HIS v2.0', {
      x: 1.0,
      y: 2.3,
      w: 11.33,
      h: 1.2,
      fontSize: 44,
      fontFace: 'Arial',
      bold: true,
      color: C_WHITE,
    });

    slide.addText('Plataforma Integral de Gestión Hospitalaria, Expediente Clínico NOM-004,\nConciliación de Aseguradoras y Analítica Estratégica en Tiempo Real', {
      x: 1.0,
      y: 3.6,
      w: 11.33,
      h: 0.9,
      fontSize: 18,
      fontFace: 'Arial',
      color: 'CBD5E1',
      lineSpacing: 26,
    });

    // Tarjeta de información institucional al pie
    slide.addShape(pptx.ShapeType.rect, {
      x: 1.0,
      y: 5.4,
      w: 11.33,
      h: 1.3,
      fill: { color: '1A2E4A' },
      line: { color: '334155', width: 1 },
    });

    slide.addText([
      { text: 'Presentado a: ', options: { bold: true, color: C_TEAL } },
      { text: 'Dirección General, Jefatura Médica, Coordinación de Enfermería y Administración\n', options: { color: C_WHITE } },
      { text: 'Versión del Sistema: ', options: { bold: true, color: C_TEAL } },
      { text: 'Producción Cloud v2.0 (Clinical Core API)  ·  Av. Madero #714, Mexicali B.C.', options: { color: '94A3B8' } },
    ], {
      x: 1.3,
      y: 5.6,
      w: 10.7,
      h: 0.9,
      fontSize: 13,
      fontFace: 'Arial',
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 2: Diagnóstico Operativo & Oportunidades
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    // Encabezado
    slide.addText('DIAGNÓSTICO OPERATIVO & OPORTUNIDAD DE TRANSFORMACIÓN', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Superando los Cuellos de Botella de la Atención Tradicional', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const challenges = [
      {
        title: 'Expediente Físico & Tiempos Muertos',
        desc: 'Pérdida de minutos críticos buscando hojas de enfermería y notas médicas en papel, dificultando la continuidad asistencial entre turnos.',
        icon: '📋',
        color: 'E11D48',
      },
      {
        title: 'Rechazo de Reclamaciones con Aseguradoras',
        desc: 'Formatos de Quálitas, Chubb o GNP incompletos o sin CIE-10 exacto, retrasando autorizaciones de pago y cartas de garantía.',
        icon: '💼',
        color: 'D97706',
      },
      {
        title: 'Riesgo Normativo NOM-004 / COFEPRIS',
        desc: 'Omisión involuntaria de requisitos obligatorios (pronóstico, semiología, signos vitales) en notas médicas manuscritas.',
        icon: '🛡️',
        color: '2563EB',
      },
      {
        title: 'Merma de Insumos y Medicamentos',
        desc: 'Falta de trazabilidad en tiempo real sobre lotes próximos a caducar y puntos de reorden de farmacia en urgencias.',
        icon: '💊',
        color: '059669',
      },
    ];

    challenges.forEach((ch, idx) => {
      const xPos = 0.8 + (idx % 2) * 5.9;
      const yPos = 1.8 + Math.floor(idx / 2) * 2.5;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: yPos,
        w: 5.6,
        h: 2.2,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: yPos,
        w: 0.15,
        h: 2.2,
        fill: { color: ch.color },
      });

      slide.addText(`${ch.icon}  ${ch.title}`, {
        x: xPos + 0.35,
        y: yPos + 0.25,
        w: 5.0,
        h: 0.4,
        fontSize: 16,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(ch.desc, {
        x: xPos + 0.35,
        y: yPos + 0.75,
        w: 5.0,
        h: 1.2,
        fontSize: 13,
        fontFace: 'Arial',
        color: C_MUTED,
        lineSpacing: 18,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 3: Arquitectura Integral de Medi-Swift
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('ARQUITECTURA INTEGRAL DEL SISTEMA', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Los 5 Pilares Tecnológicos de Medi-Swift HIS v2.0', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const pillars = [
      {
        title: '1. Admisión & Triage',
        sub: 'Manchester Digital',
        items: ['Clasificación Rojo/Amarillo/Verde', 'Recepción en < 90 segundos', 'Identificación y digitalización de INE/Pase'],
        color: 'DC2626',
      },
      {
        title: '2. Clinical Core API',
        sub: 'Expediente NOM-004',
        items: ['Auditoría en vivo (0-100%)', 'Síntesis SOAP instantánea', 'Catálogo oficial 10,982 CIE-10'],
        color: '0284C7',
      },
      {
        title: '3. Aseguradoras',
        sub: 'Ciclo de Cobranza',
        items: ['Plantillas Quálitas, Chubb, GNP', 'Conciliación de siniestros', 'Control de montos autorizados'],
        color: '7C3AED',
      },
      {
        title: '4. Farmacia Central',
        sub: 'Control de Merma',
        items: ['Semáforo FIFO de caducidad', 'Alertas de stock crítico', 'Dispensación ligada a paciente'],
        color: '059669',
      },
      {
        title: '5. Business Intelligence',
        sub: 'Dashboards Ejecutivos',
        items: ['Métricas financieras y margen', 'Pirámide demográfica y morbilidad', 'Exportación multi-hoja Excel (.xlsx)'],
        color: 'D97706',
      },
    ];

    pillars.forEach((p, idx) => {
      const xPos = 0.8 + idx * 2.38;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: 1.8,
        w: 2.25,
        h: 4.8,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: 1.8,
        w: 2.25,
        h: 0.8,
        fill: { color: p.color },
      });

      slide.addText(p.title, {
        x: xPos + 0.1,
        y: 1.9,
        w: 2.05,
        h: 0.35,
        fontSize: 12,
        fontFace: 'Arial',
        bold: true,
        color: C_WHITE,
        align: 'center',
      });

      slide.addText(p.sub, {
        x: xPos + 0.1,
        y: 2.25,
        w: 2.05,
        h: 0.25,
        fontSize: 10,
        fontFace: 'Arial',
        color: 'F1F5F9',
        align: 'center',
      });

      const bullets = p.items.map((it) => `• ${it}`).join('\n\n');
      slide.addText(bullets, {
        x: xPos + 0.15,
        y: 2.8,
        w: 1.95,
        h: 3.6,
        fontSize: 11,
        fontFace: 'Arial',
        color: C_MUTED,
        lineSpacing: 16,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 4: Módulo Triage Manchester & Admisión
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('MÓDULO 1 · TRIAGE MANCHESTER & RECEPCIÓN', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Priorización Clínica Rápida y Trazabilidad del Paciente', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    // Tarjetas explicativas
    const cards = [
      {
        title: '🔴 Nivel 1 · Rojo (Reanimación)',
        badge: '0 minutos (Inmediato)',
        desc: 'Pacientes con compromiso hemodinámico o ventilatorio severo. Dispara alerta visual sonora en el panel de guardia.',
        color: 'DC2626',
      },
      {
        title: '🟡 Nivel 2 · Amarillo (Urgencia)',
        badge: '< 15 minutos',
        desc: 'Dolor agudo moderado-severo, fracturas, sangrado activo controlado o alteración de signos vitales basales.',
        color: 'D97706',
      },
      {
        title: '🟢 Nivel 3 · Verde (No Urgente)',
        badge: '< 45 minutos',
        desc: 'Consultas generales, curaciones, revaloraciones y padecimientos subagudos sin riesgo vital inmediato.',
        color: '059669',
      },
    ];

    cards.forEach((c, idx) => {
      const yPos = 1.8 + idx * 1.6;

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.8,
        y: yPos,
        w: 11.7,
        h: 1.4,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.8,
        y: yPos,
        w: 0.15,
        h: 1.4,
        fill: { color: c.color },
      });

      slide.addText(c.title, {
        x: 1.2,
        y: yPos + 0.2,
        w: 6.0,
        h: 0.35,
        fontSize: 16,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(`Meta de atención: ${c.badge}`, {
        x: 7.5,
        y: yPos + 0.2,
        w: 4.5,
        h: 0.35,
        fontSize: 12,
        fontFace: 'Arial',
        bold: true,
        color: c.color,
        align: 'right',
      });

      slide.addText(c.desc, {
        x: 1.2,
        y: yPos + 0.65,
        w: 10.8,
        h: 0.6,
        fontSize: 12,
        fontFace: 'Arial',
        color: C_MUTED,
      });
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.8,
      y: 5.6,
      w: 11.7,
      h: 1.0,
      fill: { color: 'E0F2FE' },
      line: { color: 'BAE6FD', width: 1 },
    });

    slide.addText('⚡ Beneficio Administrativo: Eliminación de extravíos de expediente, reducción del tiempo de espera en sala en un 40% y cumplimiento normativo NOM-027-SSA3-2013 de servicio de urgencias.', {
      x: 1.0,
      y: 5.75,
      w: 11.3,
      h: 0.7,
      fontSize: 12,
      fontFace: 'Arial',
      bold: true,
      color: '0369A1',
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 5: Expediente Clínico NOM-004 & Clinical Core API
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('MÓDULO 2 · EXPEDIENTE DIGITAL & CLINICAL CORE API', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Auditoría NOM-004 en Tiempo Real y Síntesis SOAP', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    // 4 Cajas de Funcionalidad
    const features = [
      {
        title: 'Auditoría en Vivo (0 a 100%)',
        desc: 'Valida automáticamente 11 criterios obligatorios (semiología, AHF, APNP, APP, signos, exploración, CIE-10, pronóstico) e indica si el expediente es apto para firma legal.',
        tag: 'Normatividad NOM-004',
      },
      {
        title: 'Síntesis Estructurada SOAP',
        desc: 'Genera con un solo clic el resumen clínico en formato Subjetivo, Objetivo, Análisis y Plan para notas de evolución, interconsulta o egreso.',
        tag: 'Productividad Médica',
      },
      {
        title: 'Catálogo Oficial CIE-10 (10,982 códigos)',
        desc: 'Búsqueda predictiva ultrarrápida por código o descripción nosológica, garantizando validez diagnóstica ante aseguradoras.',
        tag: 'Estandarización OMS',
      },
      {
        title: 'Exportación a PDF con Membrete Hospitalario',
        desc: 'Genera el expediente clínico foliado listo para impresión, firma autógrafa y resguardo en archivo clínico permanente.',
        tag: 'Validez Jurídica',
      },
    ];

    features.forEach((f, idx) => {
      const xPos = 0.8 + (idx % 2) * 5.9;
      const yPos = 1.8 + Math.floor(idx / 2) * 2.3;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: yPos,
        w: 5.6,
        h: 2.05,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos + 0.3,
        y: yPos + 0.25,
        w: 2.2,
        h: 0.3,
        fill: { color: 'F1F5F9' },
        line: { color: 'CBD5E1', width: 0.5 },
      });

      slide.addText(f.tag, {
        x: xPos + 0.3,
        y: yPos + 0.28,
        w: 2.2,
        h: 0.25,
        fontSize: 9,
        fontFace: 'Arial',
        bold: true,
        color: C_BLUE,
        align: 'center',
      });

      slide.addText(f.title, {
        x: xPos + 0.3,
        y: yPos + 0.65,
        w: 5.0,
        h: 0.35,
        fontSize: 14,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(f.desc, {
        x: xPos + 0.3,
        y: yPos + 1.05,
        w: 5.0,
        h: 0.85,
        fontSize: 11.5,
        fontFace: 'Arial',
        color: C_MUTED,
        lineSpacing: 15,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 6: Aseguradoras & Ciclo de Ingresos
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('MÓDULO 3 · ASEGURADORAS & CICLO DE COBRANZA', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Conciliación Financiera y Agilidad en Cartas de Garantía', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    // Columna Izquierda: Tabla Aseguradoras
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.8,
      y: 1.8,
      w: 6.0,
      h: 4.8,
      fill: { color: C_WHITE },
      line: { color: C_BORDER, width: 1 },
    });

    slide.addText('Compañías Aseguradoras con Formato Integrado', {
      x: 1.1,
      y: 2.0,
      w: 5.4,
      h: 0.4,
      fontSize: 14,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const asegList = [
      { name: 'Quálitas Compañía de Seguros', status: 'Informe Médico de Siniestro & Aviso de Accidente', color: '7C3AED' },
      { name: 'Chubb Seguros México', status: 'Plantilla de Reclamación & Tabulador de Servicios', color: '2563EB' },
      { name: 'GNP / AXA / MetLife / Atlas', status: 'Formatos Homologados de Gastos Médicos Mayores', color: '059669' },
      { name: 'Pacientes Particulares', status: 'Estado de Cuenta Desglosado & Cobranza en Caja', color: 'D97706' },
    ];

    asegList.forEach((a, idx) => {
      const ySub = 2.5 + idx * 0.95;
      slide.addShape(pptx.ShapeType.rect, {
        x: 1.1,
        y: ySub,
        w: 5.4,
        h: 0.8,
        fill: { color: 'F8FAFC' },
        line: { color: 'E2E8F0', width: 1 },
      });

      slide.addText(`✔ ${a.name}`, {
        x: 1.3,
        y: ySub + 0.1,
        w: 5.0,
        h: 0.3,
        fontSize: 12,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(a.status, {
        x: 1.3,
        y: ySub + 0.42,
        w: 5.0,
        h: 0.25,
        fontSize: 10,
        fontFace: 'Arial',
        color: C_MUTED,
      });
    });

    // Columna Derecha: Beneficios Financieros
    slide.addShape(pptx.ShapeType.rect, {
      x: 7.1,
      y: 1.8,
      w: 5.4,
      h: 4.8,
      fill: { color: C_NAVY },
    });

    slide.addText('Impacto en la Cobranza Hospitalaria', {
      x: 7.4,
      y: 2.1,
      w: 4.8,
      h: 0.4,
      fontSize: 16,
      fontFace: 'Arial',
      bold: true,
      color: C_WHITE,
    });

    const finBullets = [
      '💵 Reducción del ciclo de cobro de 45 a 18 días promedio ante aseguradoras.',
      '🛡️ Cero glosas por diagnósticos ambiguos gracias a la codificación CIE-10.',
      '📊 Control exacto entre monto autorizado, cargos acumulados y copago del paciente.',
      '📑 Exportación inmediata de informes médicos en formato oficial exigido por ajustadores.',
    ];

    slide.addText(finBullets.join('\n\n'), {
      x: 7.4,
      y: 2.8,
      w: 4.8,
      h: 3.5,
      fontSize: 13,
      fontFace: 'Arial',
      color: 'E2E8F0',
      lineSpacing: 22,
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 7: Farmacia Central & Control de Merma
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('MÓDULO 4 · FARMACIA & CONTROL DE INVENTARIO', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Gestión Inteligente de Insumos y Prevención de Pérdidas', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const farmCards = [
      {
        title: 'Rotación FIFO & Semáforo de Caducidad',
        desc: 'El sistema alerta automáticamente los lotes con menos de 30 y 60 días de vigencia para priorizar su uso y evitar mermas por vencimiento.',
        stat: 'Hasta $45,000 MXN',
        statLabel: 'Ahorro mensual evitado en merma',
      },
      {
        title: 'Alertas de Stock Mínimo y Reorden',
        desc: 'Monitoreo constante de soluciones parenterales, analgésicos, antibióticos y material de curación para evitar desabasto en turnos nocturnos.',
        stat: 'Cero Desabastos',
        statLabel: 'En insumos críticos de urgencias',
      },
      {
        title: 'Control Estricto de Medicamentos Controlados',
        desc: 'Registro riguroso de antibióticos y psicotrópicos con asignación directa a la cédula del médico prescriptor y folio del paciente.',
        stat: '100% Trazabilidad',
        statLabel: 'Auditable ante COFEPRIS',
      },
    ];

    farmCards.forEach((c, idx) => {
      const xPos = 0.8 + idx * 3.97;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: 1.8,
        w: 3.75,
        h: 4.8,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: 1.8,
        w: 3.75,
        h: 1.4,
        fill: { color: '0F1F33' },
      });

      slide.addText(c.stat, {
        x: xPos + 0.15,
        y: 2.05,
        w: 3.45,
        h: 0.45,
        fontSize: 20,
        fontFace: 'Arial',
        bold: true,
        color: C_TEAL,
        align: 'center',
      });

      slide.addText(c.statLabel, {
        x: xPos + 0.15,
        y: 2.55,
        w: 3.45,
        h: 0.35,
        fontSize: 10,
        fontFace: 'Arial',
        color: 'CBD5E1',
        align: 'center',
      });

      slide.addText(c.title, {
        x: xPos + 0.25,
        y: 3.45,
        w: 3.25,
        h: 0.6,
        fontSize: 15,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(c.desc, {
        x: xPos + 0.25,
        y: 4.15,
        w: 3.25,
        h: 2.2,
        fontSize: 12,
        fontFace: 'Arial',
        color: C_MUTED,
        lineSpacing: 18,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 8: Business Intelligence & Dashboards
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('MÓDULO 5 · BUSINESS INTELLIGENCE HOSPITALARIO', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Toma de Decisiones Basada en Datos en Tiempo Real', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const biModules = [
      { name: 'Cockpit Ejecutivo 360°', desc: 'Ingresos brutos, margen estimado, tasa de ocupación de camas y ticket promedio.' },
      { name: 'Censo y Triage Manchester', desc: 'Tiempos de espera por prioridad, pirámide de edad y género de pacientes atendidos.' },
      { name: 'Epidemiología & Morbilidad', desc: 'Ranking de causas de atención por capítulos CIE-10 (Trauma, Cardio, DM, Respiratorio).' },
      { name: 'Cartera & Aseguradoras', desc: 'Montos autorizados, en revisión y cobranza efectiva por cada compañía de seguros.' },
      { name: 'Auditoría de Calidad NOM-004', desc: 'Porcentaje de notas completas y análisis de omisiones normativas por servicio.' },
      { name: 'Exportación a Excel (.xlsx)', desc: 'Descarga de libros multicapa formateados para contabilidad y dirección médica.' },
    ];

    biModules.forEach((m, idx) => {
      const xPos = 0.8 + (idx % 3) * 3.97;
      const yPos = 1.8 + Math.floor(idx / 3) * 2.4;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: yPos,
        w: 3.75,
        h: 2.15,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addText(`📊  ${m.name}`, {
        x: xPos + 0.25,
        y: yPos + 0.25,
        w: 3.25,
        h: 0.4,
        fontSize: 14,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(m.desc, {
        x: xPos + 0.25,
        y: yPos + 0.75,
        w: 3.25,
        h: 1.2,
        fontSize: 12,
        fontFace: 'Arial',
        color: C_MUTED,
        lineSpacing: 17,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 9: Seguridad, Roles & Control de Acceso
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('SEGURIDAD & GOBERNANZA DE DATOS', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Control de Acceso Basado en Roles (RBAC) & Privacidad', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const roles = [
      { role: 'Administradora / Dirección', scope: 'Acceso total a métricas financieras, tarifas, gestión de personal, formatos y reportes.' },
      { role: 'Médico Tratante / Especialista', scope: 'Captura de historia clínica NOM-004, emisión de recetas, solicitudes de laboratorio y alta.' },
      { role: 'Enfermería / Triage', scope: 'Registro de signos vitales, somatometría, clasificación Manchester y notas de enfermería.' },
      { role: 'Admisión / Recepción', scope: 'Alta de pacientes, captura demográfica, carga de identificaciones y pase médico.' },
      { role: 'Farmacia / Suministros', scope: 'Despacho de medicamentos, control de lotes, semáforo FIFO y actualización de inventario.' },
      { role: 'Cobranza / Seguros', scope: 'Gestión de cuentas por cobrar, estados de trámite aseguradora y reportes de siniestro.' },
    ];

    roles.forEach((r, idx) => {
      const xPos = 0.8 + (idx % 2) * 5.9;
      const yPos = 1.8 + Math.floor(idx / 2) * 1.6;

      slide.addShape(pptx.ShapeType.rect, {
        x: xPos,
        y: yPos,
        w: 5.6,
        h: 1.4,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addText(`🔒  ${r.role}`, {
        x: xPos + 0.25,
        y: yPos + 0.18,
        w: 5.1,
        h: 0.35,
        fontSize: 13,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(r.scope, {
        x: xPos + 0.25,
        y: yPos + 0.55,
        w: 5.1,
        h: 0.75,
        fontSize: 11,
        fontFace: 'Arial',
        color: C_MUTED,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 10: Transparencia Operativa & Roadmap
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('TRANSPARENCIA OPERATIVA & ROADMAP DE MEJORA', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Aspectos Operativos Listos & Próximas Fases en Desarrollo', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    // Columna Izquierda: Listo en Producción
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.8,
      y: 1.8,
      w: 5.7,
      h: 4.8,
      fill: { color: C_WHITE },
      line: { color: '10B981', width: 1.5 },
    });

    slide.addText('✅ 100% Funcional y Desplegado en la Nube', {
      x: 1.1,
      y: 2.05,
      w: 5.1,
      h: 0.4,
      fontSize: 15,
      fontFace: 'Arial',
      bold: true,
      color: '065F46',
    });

    const readyItems = [
      '• Admisión, censo hospitalario y triage Manchester en tiempo real.',
      '• Expediente clínico digital NOM-004 con Clinical Core API.',
      '• Auditoría de completitud médica y generación automática SOAP.',
      '• Módulo de farmacia con semáforo FIFO y alertas de caducidad.',
      '• Formatos y tabuladores para Quálitas, Chubb y particulares.',
      '• Business intelligence hospitalario con exportación Excel (.xlsx).',
      '• Autenticación robusta y cierre sincronizado por inactividad.',
    ];

    slide.addText(readyItems.join('\n\n'), {
      x: 1.1,
      y: 2.6,
      w: 5.1,
      h: 3.8,
      fontSize: 11.5,
      fontFace: 'Arial',
      color: C_DARK,
      lineSpacing: 16,
    });

    // Columna Derecha: En Optimización / Roadmap
    slide.addShape(pptx.ShapeType.rect, {
      x: 6.8,
      y: 1.8,
      w: 5.7,
      h: 4.8,
      fill: { color: C_WHITE },
      line: { color: 'F59E0B', width: 1.5 },
    });

    slide.addText('🔄 En Proceso de Integración & Próximas Fases', {
      x: 7.1,
      y: 2.05,
      w: 5.1,
      h: 0.4,
      fontSize: 15,
      fontFace: 'Arial',
      bold: true,
      color: '92400E',
    });

    const roadmapItems = [
      '• Timbrado CFDI 4.0 directo con PAC (actualmente exporta cargos para facturación contable externa).',
      '• Homologación de Firma Electrónica Avanzada (FIEL / e.firma) ante SAT y COFEPRIS.',
      '• Lector biométrico / huella digital en módulo de recepción.',
      '• Módulo offline extendido con sincronización diferida para caídas de internet mayores a 24h.',
      '• Portal de autoconsulta de estudios para pacientes vía WhatsApp.',
    ];

    slide.addText(roadmapItems.join('\n\n'), {
      x: 7.1,
      y: 2.6,
      w: 5.1,
      h: 3.8,
      fontSize: 11.5,
      fontFace: 'Arial',
      color: C_MUTED,
      lineSpacing: 16,
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 11: Plan de Capacitación & Despliegue
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_LIGHT };

    slide.addText('ESTRATEGIA DE IMPLEMENTACIÓN & CAPACITACIÓN', {
      x: 0.8,
      y: 0.6,
      w: 11.5,
      h: 0.3,
      fontSize: 11,
      fontFace: 'Arial',
      bold: true,
      color: C_BLUE,
    });

    slide.addText('Adopción Fluida por el Personal Hospitalario', {
      x: 0.8,
      y: 0.9,
      w: 11.5,
      h: 0.6,
      fontSize: 26,
      fontFace: 'Arial',
      bold: true,
      color: C_DARK,
    });

    const phases = [
      {
        phase: 'Fase 1 · Semana 1',
        title: 'Capacitación a Médicos y Enfermería',
        desc: 'Talleres prácticos de 30 minutos sobre captura de Triage, signos vitales y nota médica NOM-004 con Clinical Core API.',
      },
      {
        phase: 'Fase 2 · Semana 2',
        title: 'Alineación de Farmacia y Admisión',
        desc: 'Carga de catálogos de medicamentos, entrenamiento en semáforo FIFO y validación de identificaciones de pacientes.',
      },
      {
        phase: 'Fase 3 · Semana 3',
        title: 'Cobranza y Coordinación de Aseguradoras',
        desc: 'Pruebas de emisión de formatos para ajustadores de Quálitas y Chubb con conciliación de saldos en tiempo real.',
      },
      {
        phase: 'Fase 4 · Semana 4 en adelante',
        title: 'Operación Plena & Business Intelligence',
        desc: 'Uso de dashboards ejecutivos por la Dirección para optimización continua de rentabilidad y calidad asistencial.',
      },
    ];

    phases.forEach((p, idx) => {
      const yPos = 1.8 + idx * 1.25;

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.8,
        y: yPos,
        w: 11.7,
        h: 1.1,
        fill: { color: C_WHITE },
        line: { color: C_BORDER, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.8,
        y: yPos,
        w: 2.2,
        h: 1.1,
        fill: { color: C_NAVY },
      });

      slide.addText(p.phase, {
        x: 0.9,
        y: yPos + 0.35,
        w: 2.0,
        h: 0.4,
        fontSize: 12,
        fontFace: 'Arial',
        bold: true,
        color: C_TEAL,
        align: 'center',
      });

      slide.addText(p.title, {
        x: 3.3,
        y: yPos + 0.15,
        w: 9.0,
        h: 0.35,
        fontSize: 14,
        fontFace: 'Arial',
        bold: true,
        color: C_DARK,
      });

      slide.addText(p.desc, {
        x: 3.3,
        y: yPos + 0.52,
        w: 9.0,
        h: 0.5,
        fontSize: 11.5,
        fontFace: 'Arial',
        color: C_MUTED,
      });
    });
  }

  // ----------------------------------------------------
  // DIAPOSITIVA 12: Cierre & Datos de Contacto
  // ----------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_NAVY };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.15,
      fill: { color: C_TEAL },
    });

    slide.addText('HOSPITAL MÉDICA DE LA CIUDAD', {
      x: 1.0,
      y: 1.8,
      w: 11.33,
      h: 0.4,
      fontSize: 14,
      fontFace: 'Arial',
      bold: true,
      color: C_TEAL,
      charSpacing: 2,
    });

    slide.addText('La Excelencia Médica Respaldada por Tecnología de Vanguardia', {
      x: 1.0,
      y: 2.3,
      w: 11.33,
      h: 1.2,
      fontSize: 36,
      fontFace: 'Arial',
      bold: true,
      color: C_WHITE,
    });

    slide.addText('Acceso a la plataforma en la nube:', {
      x: 1.0,
      y: 3.7,
      w: 11.33,
      h: 0.4,
      fontSize: 16,
      fontFace: 'Arial',
      color: 'CBD5E1',
    });

    slide.addText('👉  https://mediswift-hospital.web.app/', {
      x: 1.0,
      y: 4.1,
      w: 11.33,
      h: 0.6,
      fontSize: 22,
      fontFace: 'Arial',
      bold: true,
      color: C_TEAL,
    });

    slide.addText([
      { text: 'Soporte y Mesa de Ayuda: ', options: { bold: true, color: C_TEAL } },
      { text: 'Equipo de Tecnologías Médicas  ·  Mexicali, Baja California\n', options: { color: C_WHITE } },
      { text: 'Conformidad Normativa: ', options: { bold: true, color: C_TEAL } },
      { text: 'NOM-004-SSA3-2012 / NOM-024-SSA3-2010 / NOM-027-SSA3-2013', options: { color: '94A3B8' } },
    ], {
      x: 1.0,
      y: 5.2,
      w: 11.33,
      h: 1.2,
      fontSize: 13,
      fontFace: 'Arial',
    });
  }

  // Guardar archivo PPTX en public/docs/ y en el directorio raíz
  const docsDir = path.resolve('public/docs');
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  const outputPath = path.join(docsDir, 'Presentacion_Ejecutiva_MediSwift_Hospital.pptx');
  await pptx.writeFile({ fileName: outputPath });
  console.log(`✅ Presentación PowerPoint generada exitosamente en: ${outputPath}`);

  // Copiar también a la raíz de descargas del usuario
  const rootOutputPath = path.resolve('Presentacion_Ejecutiva_MediSwift_Hospital.pptx');
  fs.copyFileSync(outputPath, rootOutputPath);
  console.log(`✅ Copia en directorio raíz: ${rootOutputPath}`);
}

generatePresentation().catch((err) => {
  console.error('Error generando presentación:', err);
  process.exit(1);
});
