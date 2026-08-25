import type { RecetaItem } from '../types';

export interface SoapMacro {
  id: string;
  title: string;
  shortTitle: string;
  badge: string;
  icon?: string;
  category: 'cardio' | 'trauma' | 'respi' | 'abdo' | 'neuro' | 'infecto' | 'general';
  motivoConsulta: string;
  padecimientoActual: string;
  antecedentesHeredofamiliares?: string;
  antecedentesPersonalesNoPatologicos?: string;
  antecedentesPersonalesPatologicos?: string;
  interrogatorioAparatosSistemas?: string;
  exploracionFisica: string;
  estudiosAuxiliares?: string;
  diagnosticoCie10: { codigo: string; nombre: string };
  pronostico: string;
  planTratamiento: string;
}

export interface EmergencyBundle {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  badgeColor: string;
  icon: string;
  urgency: 'critico' | 'urgente' | 'prioritario';
  labStudies: string[];
  imagingStudies: string[];
  treatmentPlan: string;
  rxItems: RecetaItem[];
  defaultNotes: string;
}

export interface RxTemplate {
  id: string;
  title: string;
  category: 'analgesia' | 'gastro' | 'antiemetico' | 'antibiotico' | 'soluciones' | 'cardio';
  description: string;
  badge: string;
  items: RecetaItem[];
  plainText: string;
}

/**
 * 6 One-Click SOAP Note Macros for Emergency & Clinical Practice
 */
export const CLINICAL_SOAP_MACROS: SoapMacro[] = [
  {
    id: 'macro-sca',
    title: 'Síndrome Coronario Agudo / Dolor Precordial (SCA)',
    shortTitle: 'SCA / Precordial',
    badge: 'Cardio',
    category: 'cardio',
    motivoConsulta: 'Dolor torácico opresivo de inicio súbito con irradiación a miembro torácico izquierdo.',
    padecimientoActual:
      'Inicia padecimiento actual hace aproximadamente 2 horas con dolor torácico de tipo opresivo, intensidad 8/10 en escala EVA, retroesternal, con irradiación a extremidad superior izquierda y mandíbula, acompañado de diaforesis profusa, náusea y disnea de medianos esfuerzos. Niega síncope.',
    antecedentesHeredofamiliares: 'Padre finado por cardiopatía isquémica a los 58 años. Madre viva con Hipertensión Arterial Sistémica.',
    antecedentesPersonalesNoPatologicos: 'Tabaquismo positivo a razón de 5 paquetes/año. Sedentarismo.',
    antecedentesPersonalesPatologicos: 'Hipertensión Arterial Sistémica de 8 años de evolución en tratamiento irregular con Enalapril. Niega diabetes mellitus. Alergias a medicamentos negadas.',
    interrogatorioAparatosSistemas: 'Cardiovascular: referido en padecimiento actual. Respiratorio: disnea leve. Gastrointestinal: náusea sin llegar al vómito. Resto sin alteraciones referidas.',
    exploracionFisica:
      'Paciente consciente, orientado en tiempo, espacio y persona, álgido, con facies de angustia, diaforético, piel pálida con llenado capilar de 2 segundos. Cuello sin ingurgitación yugular, pulsos carotídeos presentes y simétricos. Tórax normolíneo, ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos ni galopes audibles. Campos pulmonares bien ventilados sin estertores ni sibilancias. Abdomen blando, depresible, no doloroso, sin visceromegalias. Extremidades íntegras, sin edema.',
    estudiosAuxiliares:
      'Electrocardiograma de 12 derivaciones urgente: desnivel del segmento ST / inversión simétrica de onda T. Pendiente reporte de troponinas ultrasensibles y CPK-MB.',
    diagnosticoCie10: {
      codigo: 'I20.0',
      nombre: 'Angina inestable / Síndrome coronario agudo sin elevación del ST',
    },
    pronostico: 'Reservado a evolución clínica y resultados de biomarcadores cardíacos seriados.',
    planTratamiento:
      '1. Reposo absoluto en cama a 30 grados con monitorización continua de signos vitales y ECG.\n2. Oxigenoterapia suplementaria por puntas nasales a 3 L/min solo si SatO2 < 90%.\n3. Doble antiagregación plaquetaria: Ácido Acetilsalicílico 300 mg VO masticado (dosis de carga) + Clopidogrel 300 mg VO.\n4. Anticoagulación: Enoxaparina 60 mg SC cada 12 horas (1 mg/kg).\n5. Analgesia / Vasodilatador: Dinitrato de isosorbida 5 mg sublingual si TA sistólica > 100 mmHg.\n6. Solicitar Troponina I seriada (0, 3 y 6 horas), CPK, CPK-MB, BH, QS 6, TP, TTP e INR.\n7. Telerradiografía de tórax portátil.\n8. Valoración urgente por Cardiología / Hemodinamia para estratificación invasiva oportuna.',
  },
  {
    id: 'macro-trauma',
    title: 'Politrauma / Trauma Mayor / Accidente Vial',
    shortTitle: 'Politrauma / TCE',
    badge: 'Trauma',
    category: 'trauma',
    motivoConsulta: 'Politraumatismo secundario a accidente automovilístico / colisión de vehículo de motor.',
    padecimientoActual:
      'Paciente que ingresa traído por servicio de ambulancia tras sufrir accidente automovilístico por colisión frontal de alto impacto contra muro de contención. Refiere dolor cervical intenso, dolor torácico osteomuscular y contusiones múltiples en extremidades. Niega pérdida del estado de alerta.',
    antecedentesHeredofamiliares: 'No relevantes para el evento agudo.',
    antecedentesPersonalesNoPatologicos: 'Conductor con cinturón de seguridad colocado al momento del impacto.',
    antecedentesPersonalesPatologicos: 'Interrogados y negados. Alergias medicamentosas negadas.',
    interrogatorioAparatosSistemas: 'Osteomuscular: dolor difuso postraumático y limitación funcional en región cervical. Resto diferido por urgencia.',
    exploracionFisica:
      'Paciente en camilla rígida con collarín cervical colocado. Vía aérea permeable con control cervical estricto (A). Ventilación: adecuada entrada y salida de aire bilateral, ruidos respiratorios simétricos, sin datos de neumotórax a tensión (B). Circulación: pulsos periféricos presentes y sincrónicos, sin hemorragia externa activa (C). Neurológico: Glasgow 15/15 (Ocular 4, Verbal 5, Motor 6), pupilas isocóricas y normorreflécticas (D). Exposición: escoriaciones en tórax anterior por cinturón, dolor a la palpación de arcos costales anteriores, abdomen blando no doloroso, pelvis estable, extremidades sin deformidades óseas evidentes (E).',
    estudiosAuxiliares:
      'Serie de trauma: Rx columna cervical (AP y Lateral), Rx de tórax PA, Rx de pelvis. Ultrasonido FAST abdominal negativo para líquido libre en los 4 cuadrantes. Pendiente TAC simple de cráneo.',
    diagnosticoCie10: {
      codigo: 'T14.9',
      nombre: 'Traumatismo no especificado / Politraumatizado / Esguince cervical',
    },
    pronostico: 'Favorable a reserva de evolución radiológica y descartar lesiones viscerales ocultas.',
    planTratamiento:
      '1. Mantener inmovilización cervical con collarín semirrígido tipo Philadelphia.\n2. Vena permeable con Solución Fisiológica 0.9% 1,000 ml IV para 8 horas.\n3. Analgesia: Ketorolaco 30 mg IV dosis única + Paracetamol 1 g IV infusión en 15 minutos.\n4. Protección gástrica: Omeprazol 40 mg IV cada 24 horas.\n5. Laboratorios: Biometría hemática completa, Química sanguínea, TP, TTP, Tipo de sangre y Factor Rh.\n6. Realizar serie radiológica de trauma y TAC simple de cráneo con ventana ósea.\n7. Vigilancia neurológica estrecha con escala de Glasgow horaria y signos vitales cada 30 minutos.',
  },
  {
    id: 'macro-respi',
    title: 'Neumonía / Infección Respiratoria Aguda Grave (IRAS)',
    shortTitle: 'Neumonía / IRAS',
    badge: 'Respi',
    category: 'respi',
    motivoConsulta: 'Tos productiva con expectoración verdosa, fiebre y dificultad para respirar.',
    padecimientoActual:
      'Inicia hace 4 días con tos productiva con expectoración mucopurulenta verdosa, disnea de medianos a pequeños esfuerzos, escalofríos, diaforesis nocturna y picos febriles cuantificados de hasta 38.8 °C. Refiere además dolor torácico de tipo pleurítico en hemitórax derecho que se exacerba con la inspiración profunda y accesos de tos.',
    antecedentesHeredofamiliares: 'Sin antecedentes de neumopatías familiares de importancia.',
    antecedentesPersonalesNoPatologicos: 'Exposición a humo de biomasa (leña) durante la infancia. Esquema de vacunación incompleto para influenza y neumococo.',
    antecedentesPersonalesPatologicos: 'Diabetes Mellitus tipo 2 de 5 años de evolución en control con Metformina 850 mg cada 12 h. Alergias negadas.',
    interrogatorioAparatosSistemas: 'Respiratorio: tos productiva, dolor pleurítico, polipnea. General: astenia, adinamia, hiporexia y fiebre.',
    exploracionFisica:
      'Paciente consciente, febril al tacto, polipneico, con aleteo nasal discreto y tiros intercostales leves. Orofaringe hiperémica sin exudados purulentos amigdalinos. Cuello sin adenopatías palpables. Tórax con amplexión y amplexación disminuidas en hemitórax derecho; a la auscultación se aprecian estertores crepitantes teleinspiratorios en región basal derecha y soplo tubario localizado. Ruidos cardíacos taquicárdicos sin soplos. Abdomen blando, no doloroso. Extremidades con llenado capilar de 2 segundos, sin cianosis distal.',
    estudiosAuxiliares:
      'Radiografía de tórax PA y lateral: condensación alveolar con broncograma aéreo en lóbulo inferior derecho, sin derrame pleural visible. Biometría hemática con leucocitosis de 15,200/mm3 a expensas de neutrofilia (85%) y bandemia leve (4%).',
    diagnosticoCie10: {
      codigo: 'J18.9',
      nombre: 'Neumonía no especificada / Neumonía adquirida en la comunidad (CURB-65: 1 punto)',
    },
    pronostico: 'Favorable con adherencia oportuna al esquema antimicrobiano y broncodilatador.',
    planTratamiento:
      '1. Reposo relativo con cabecera elevada a 45 grados.\n2. Oxigenoterapia suplementaria por puntas nasales a 2-3 L/min para mantener SatO2 > 92%.\n3. Hidratación: Solución Hartmann 1,000 ml IV cada 12 horas.\n4. Antibioticoterapia empírica: Ceftriaxona 1 g IV cada 12 horas + Claritromicina 500 mg VO cada 12 horas por 7 días.\n5. Antipirético / Analgésico: Paracetamol 1 g IV cada 8 horas si temperatura >= 38.0 °C o dolor pleurítico.\n6. Micronebulizaciones con Salbutamol 2.5 mg + Bromuro de Ipratropio 0.5 mg cada 8 horas.\n7. Terapia de higiene bronquial y espirometría incentivada.',
  },
  {
    id: 'macro-abdo',
    title: 'Abdomen Agudo / Sospecha Quirúrgica (Apendicitis / Colecistitis)',
    shortTitle: 'Abdomen Agudo',
    badge: 'Cirugía',
    category: 'abdo',
    motivoConsulta: 'Dolor abdominal agudo de inicio súbito, náusea y vómito de contenido gastroalimentario.',
    padecimientoActual:
      'Inicia hace aproximadamente 14 horas con dolor abdominal difuso tipo cólico de localización inicial en mesogastrio y región periumbilical, el cual a las 6 horas migra y se fija en fosa ilíaca derecha aumentando a intensidad 9/10 punzante continuo. Se acompaña de hiporexia absoluta (anorexia), náusea, dos episodios de vómito gastroalimentario y sensación febril no cuantificada.',
    antecedentesHeredofamiliares: 'Sin antecedentes de patología quirúrgica o digestiva hereditaria.',
    antecedentesPersonalesNoPatologicos: 'Alimentación regular en calidad y cantidad.',
    antecedentesPersonalesPatologicos: 'Sin antecedentes médico-quirúrgicos previos. Niega alergias medicamentosas.',
    interrogatorioAparatosSistemas: 'Digestivo: dolor en FID, vómito y anorexia. Urinario: niega disuria o pujo vesical.',
    exploracionFisica:
      'Paciente en posición antálgica (flexión de cadera derecha), facies dolorosa, diaforesis leve. Mucosa oral semihidratada. Cardiopulmonar sin compromiso aparente. Abdomen plano, con ruidos hidroaéreos disminuidos en frecuencia e intensidad; a la palpación presenta dolor exquisito a la descompresión en fosa ilíaca derecha. Signo de McBurney francamente positivo (+), signo de Blumberg positivo (+), signo de Rovsing positivo (+), maniobra de Psoas y Obturador positivos. Resistencia muscular involuntaria presente en cuadrante inferior derecho. Sin datos de irritación peritoneal generalizada.',
    estudiosAuxiliares:
      'Biometría hemática con leucocitosis de 14,800/mm3, neutrofilia del 82%. Examen General de Orina normal sin leucocituria ni hematuria (descarta infección de vías urinarias). Ultrasonido de apéndice / abdomen en proceso.',
    diagnosticoCie10: {
      codigo: 'K35.8',
      nombre: 'Apendicitis aguda no especificada / Abdomen agudo quirúrgico (Alvarado: 8 pts)',
    },
    pronostico: 'Bueno para la vida y función condicionado a resolución quirúrgica temprana.',
    planTratamiento:
      '1. AYUNO ESTRICTO ABSOLUTO. No administrar alimentos ni líquidos orales.\n2. Canalizar dos vías periféricas con catéter venoso calibre 18G.\n3. Solución Hartmann 1,000 ml IV para pasar en 4 horas, continuar a 125 ml/h.\n4. Profilaxis antibiótica prequirúrgica: Cefoxitina 2 g IV dosis única o Ceftriaxona 1 g IV + Metronidazol 500 mg IV.\n5. Analgesia: Ketorolaco 30 mg IV dosis única previa autorización de Cirugía General.\n6. Gastroprotección: Omeprazol 40 mg IV dosis única.\n7. Tiempos de coagulación (TP, TTP, INR), Grupo sanguíneo y Factor Rh de carácter urgente.\n8. INTERCONSULTA URGENTE A CIRUGÍA GENERAL para valoración de apendicectomía laparoscópica.',
  },
  {
    id: 'macro-hta',
    title: 'Crisis Hipertensiva (Emergencia / Urgencia Hipertensiva)',
    shortTitle: 'Crisis HTA',
    badge: 'Urgencia',
    category: 'cardio',
    motivoConsulta: 'Cefalea holocraneana pulsátil intensa, fosfenos, acúfenos y cifras tensionales elevadas.',
    padecimientoActual:
      'Inicia hace 3 horas con cefalea pulsátil de localización occipital que se generaliza a todo el cráneo (EVA 7/10), acompañada de acúfenos bilaterales, fosfenos (visión borrosa) y sensación de palpitaciones precordiales. Cifras de TA tomadas en domicilio de 190/115 mmHg. Niega dolor torácico opresivo, disnea o focalización neurológica.',
    antecedentesHeredofamiliares: 'Ambos padres con Hipertensión Arterial Sistémica y Enfermedad Vascular Cerebral.',
    antecedentesPersonalesNoPatologicos: 'Ingesta habitual de sodio elevada. Tabaquismo ocasional.',
    antecedentesPersonalesPatologicos: 'Hipertensión Arterial Sistémica diagnosticada hace 10 años, con abandono terapéutico farmacológico hace 2 semanas. Alergias negadas.',
    interrogatorioAparatosSistemas: 'Neurológico: cefalea y fotofobia. Cardiovascular: palpitaciones. Resto sin datos de daño a órgano blanco agudo.',
    exploracionFisica:
      'Paciente alerta, orientado en sus tres esferas neurológicas, reactivo, sin déficit motor ni sensitivo en pares craneales o extremidades. Fondo de ojo sin hemorragias en llama ni exudados algodonosos ni edema de papila evidente. Cuello simétrico, sin soplos carotídeos ni plétora yugular. Tórax normolíneo, ruidos cardíacos rítmicos, reforzamiento del segundo ruido aórtico, sin soplos agregados. Campos pulmonares limpios sin estertores de estasis. Abdomen sin soplos en arterias renales. Extremidades con pulsos periféricos simétricos, sin edema.',
    estudiosAuxiliares:
      'Electrocardiograma de 12 derivaciones: ritmo sinusal, FC 88 lpm, criterios de voltaje para hipertrofia ventricular izquierda (Sokolow-Lyon > 35 mm), sin datos de isquemia subepicárdica aguda. Química sanguínea: creatinina 1.0 mg/dL, glucosa 112 mg/dL. EGO sin proteinuria.',
    diagnosticoCie10: {
      codigo: 'I10',
      nombre: 'Hipertensión esencial (primaria) / Urgencia hipertensiva sin daño agudo a órgano blanco',
    },
    pronostico: 'Favorable con titulación gradual de la presión arterial y reinstalación de tratamiento.',
    planTratamiento:
      '1. Reposo en área tranquila con reducción de estímulos luminosos y auditivos durante 30 minutos.\n2. Antihipertensivo oral: Captopril 25 mg vía sublingual / oral o Amlodipino 5 mg VO dosis inicial.\n3. Meta terapéutica: Disminuir la PAM no más del 20-25% en las primeras 2 a 4 horas (evitar hipotensión brusca).\n4. Monitorización de TA cada 15 a 30 minutos hasta lograr estabilidad hemodinámica (< 160/100 mmHg).\n5. Solicitar ECG de 12 derivaciones, Química sanguínea 6, Electrolitos séricos y EGO.\n6. Ajustar esquema crónico ambulatorio (Telmisartán 40 mg cada 24 h + Hidroclorotiazida 12.5 mg cada 24 h).\n7. Cita a consulta externa de Medicina Interna / Cardiología en 48 horas.',
  },
  {
    id: 'macro-gea',
    title: 'Gastroenteritis Aguda con Deshidratación Moderada',
    shortTitle: 'GEA / Deshidratación',
    badge: 'Digestivo',
    category: 'infecto',
    motivoConsulta: 'Diarrea líquida profusa de inicio súbito, cólicos abdominales, náusea y vómito.',
    padecimientoActual:
      'Inicia hace 18 horas tras la ingesta de mariscos/alimentos en la vía pública con dolor abdominal difuso tipo cólico, acompañado de múltiples evacuaciones diarreicas (8 episodios en 12 horas), de consistencia líquida, abundantes, color amarillento, sin moco ni sangre macroscópica visible. Se agregan 4 episodios de vómito gastroalimentario y fiebre de 38.2 °C, con intolerancia transitoria a la vía oral y sed intensa.',
    antecedentesHeredofamiliares: 'No relevantes para el padecimiento actual.',
    antecedentesPersonalesNoPatologicos: 'Consumo habitual de alimentos fuera del hogar.',
    antecedentesPersonalesPatologicos: 'Interrogados y negados. Alergias a medicamentos negadas.',
    interrogatorioAparatosSistemas: 'Digestivo: diarrea acuosa, náusea y dolor cólico. Genitourinario: disminución en el volumen urinario (oliguria leve).',
    exploracionFisica:
      'Paciente consciente, orientado, con astenia y adinamia marcadas, signos de deshidratación moderada: mucosa oral seca, ojos ligeramente hundidos, saliva filante, signo del lienzo húmedo negativo, turgencia cutánea levemente disminuida. Ruidos cardíacos rítmicos, taquicárdicos (FC 102 lpm), pulsos periféricos llenos. Abdomen blando, depresible, difusamente doloroso a la palpación superficial y profunda sin datos de peritonismo ni rebote. Ruidos hidroaéreos marcadamente aumentados (peristalsis de lucha). Extremidades sin edema.',
    estudiosAuxiliares:
      'Examen coprológico y coproparasitoscópico en serie de 3 en proceso. Química sanguínea 6 elementos y electrolitos séricos para evaluar función renal y equilibrio hidroelectrolítico.',
    diagnosticoCie10: {
      codigo: 'A09',
      nombre: 'Diarrea y gastroenteritis de presunto origen infeccioso con deshidratación moderada',
    },
    pronostico: 'Favorable con rehidratación intravenosa y manejo sintomático / antimicrobiano adecuado.',
    planTratamiento:
      '1. Vía oral suspendida temporalmente por 2 horas; reiniciar con suero oral (Vida Suero Oral) a tolerancia.\n2. Rehidratación intravenosa: Solución Fisiológica 0.9% o Hartmann 1,000 ml IV en carga rápida para 2 horas; continuar a 150 ml/h.\n3. Antiemético: Ondansetrón 8 mg IV infusión lenta o Metoclopramida 10 mg IV cada 8 horas.\n4. Antiespasmódico: Butilhioscina 20 mg IV dosis única si persiste dolor cólico intenso.\n5. Antimicrobiano empírico (si disentería o fiebre > 38.5 °C): Ciprofloxacino 500 mg VO cada 12 horas por 3 a 5 días.\n6. Antipirético: Paracetamol 500 mg a 1 g VO cada 8 horas en caso de fiebre.\n7. Dieta astringente progresiva fraccionada libre de lácteos, grasas e irritantes una vez tolerada la vía oral.',
  },
];

/**
 * 4 Emergency Diagnostic & Treatment Order Triggers
 */
export const EMERGENCY_ORDER_BUNDLES: EmergencyBundle[] = [
  {
    id: 'bundle-infarto',
    code: 'COD_INFARTO',
    title: '🚨 Código Infarto',
    subtitle: 'Síndrome Coronario Agudo / Angina Inestable / IAM',
    badgeColor: 'bg-red-600 text-white',
    icon: 'Heart',
    urgency: 'critico',
    labStudies: [
      'Biometría Hemática',
      'Química Sanguínea (6 elementos)',
      'Troponina I / T Ultrasensible',
      'CPK y CPK-MB',
      'Tiempos de Coagulación (TP, TTP, INR)',
      'Electrolitos Séricos (Na, K, Cl)',
    ],
    imagingStudies: [
      'Electrocardiograma 12 derivaciones urgente',
      'Radiografía de Tórax PA / Portátil',
    ],
    treatmentPlan:
      '🚨 PROTOCOLO CÓDIGO INFARTO ACTIVADO:\n- Monitoreo continuo de ECG y signos vitales en cama monitorizada.\n- Oxígeno suplementario a 3 L/min si SatO2 < 90%.\n- Doble antiagregación plaquetaria: AAS 300 mg VO masticado + Clopidogrel 300 mg VO.\n- Anticoagulación: Enoxaparina 60 mg SC cada 12 horas.\n- Dinitrato de isosorbida 5 mg sublingual si TAS > 100 mmHg sin sospecha de infarto de ventrículo derecho.\n- Notificación urgente al equipo de Hemodinamia / Cardiología para ICP primaria oportuna.',
    rxItems: [
      { medicamento: 'Ácido Acetilsalicílico 100 mg tab', indicacion: '3 tabletas (300 mg) VO masticadas dosis única de carga', cantidad: 3 },
      { medicamento: 'Clopidogrel 75 mg tab', indicacion: '4 tabletas (300 mg) VO dosis única de carga', cantidad: 4 },
      { medicamento: 'Enoxaparina 60 mg/0.6 ml sol iny', indicacion: '1 ampolleta SC cada 12 horas (1 mg/kg)', cantidad: 2 },
      { medicamento: 'Isosorbida 5 mg tab sublingual', indicacion: '1 tableta sublingual si dolor precordial y TAS > 100 mmHg', cantidad: 1 },
    ],
    defaultNotes: 'Urgente Código Infarto: priorizar toma de ECG en menos de 10 min y toma inmediata de Troponinas seriadas.',
  },
  {
    id: 'bundle-sepsis',
    code: 'COD_SEPSIS',
    title: '🩸 Código Sepsis / Choque',
    subtitle: 'Sepsis Grave / Choque Séptico / Falla Orgánica',
    badgeColor: 'bg-purple-600 text-white',
    icon: 'Activity',
    urgency: 'critico',
    labStudies: [
      'Gasometría Arterial',
      'Lactato Sérico',
      'Biometría Hemática con diferencial',
      'Química Sanguínea (6 elementos)',
      'Examen General de Orina (EGO)',
      'Hemocultivo x 2 (sitios diferentes)',
      'Tiempos de Coagulación (TP, TTP, INR)',
      'Pruebas de Función Hepática (PFH)',
    ],
    imagingStudies: [
      'Radiografía de Tórax Portátil',
      'Ultrasonido Abdominal / Rastreo FAST',
    ],
    treatmentPlan:
      '🩸 PROTOCOLO CÓDIGO SEPSIS ACTIVADO (Campaining Sepsis 1-Hour Bundle):\n- Carga de cristaloides: Solución Hartmann a 30 ml/kg IV en infusión rápida durante las primeras 3 horas.\n- Antibioticoterapia empírica de amplio espectro antes de 1 hora previa toma de hemocultivos: Ceftriaxona 1 g IV + Metronidazol 500 mg IV.\n- Monitoreo hemodinámico estricto: Meta PAM >= 65 mmHg y diuresis >= 0.5 ml/kg/h.\n- Si PAM < 65 mmHg refractaria a volumen, iniciar Noradrenalina en infusión central.\n- Control seriado de Lactato sérico cada 2 a 4 horas para evaluar aclaramiento.',
    rxItems: [
      { medicamento: 'Solución Hartmann 1000 ml IV', indicacion: 'Carga rápida 30 ml/kg en las primeras 3 horas, luego a 125 ml/h', cantidad: 3 },
      { medicamento: 'Ceftriaxona 1 g sol iny', indicacion: '1 g IV cada 12 horas infusión en 30 minutos', cantidad: 2 },
      { medicamento: 'Metronidazol 500 mg sol iny', indicacion: '500 mg IV cada 8 horas infusión lenta', cantidad: 3 },
      { medicamento: 'Paracetamol 1 g sol iny', indicacion: '1 g IV cada 8 horas si temperatura >= 38.0 °C', cantidad: 2 },
    ],
    defaultNotes: 'Código Sepsis: Medir lactato de inmediato. Extraer hemocultivos antes de iniciar antibióticos sin demorar la infusión.',
  },
  {
    id: 'bundle-trauma',
    code: 'COD_TRAUMA',
    title: '🧠 Código Trauma / TCE',
    subtitle: 'Politraumatismo / Traumatismo Craneoencefálico / Cinemática de Alto Impacto',
    badgeColor: 'bg-amber-600 text-white',
    icon: 'ShieldCheck',
    urgency: 'urgente',
    labStudies: [
      'Biometría Hemática',
      'Química Sanguínea (6 elementos)',
      'Tiempos de Coagulación (TP, TTP, INR)',
      'Grupo Sanguíneo y Factor Rh',
      'Examen General de Orina',
      'Prueba de Embarazo en Sangre (mujeres en edad fértil)',
    ],
    imagingStudies: [
      'TAC Simple de Cráneo con ventana ósea',
      'Serie de Columna Cervical (AP, Lat y Odontoides)',
      'Radiografía de Tórax PA',
      'Radiografía de Pelvis AP',
      'Ultrasonido FAST Abdominal',
    ],
    treatmentPlan:
      '🧠 PROTOCOLO CÓDIGO TRAUMA / TCE ACTIVADO:\n- Control de la vía aérea con inmovilización cervical estricta mediante collarín rígido.\n- Soporte hemodinámico con Solución Fisiológica 0.9% 1,000 ml IV.\n- Escala de Glasgow horaria y exploración pupilar continua.\n- Si datos de Hipertensión Intracraneal aguda (anisocoria, bradicardia, hipertensión): Manitol al 20% 0.5-1 g/kg IV o Solución Salina Hipertónica al 3%.\n- Analgesia multimodal sin depresión respiratoria (Paracetamol 1 g IV + Ketorolaco 30 mg IV).\n- Descartar lesiones intraabdominales o torácicas mediante FAST y serie radiológica.',
    rxItems: [
      { medicamento: 'Solución Fisiológica 0.9% 1000 ml', indicacion: 'Infusión IV continua a 125 ml/h', cantidad: 2 },
      { medicamento: 'Paracetamol 1 g sol iny', indicacion: '1 g IV en infusión de 15 minutos cada 8 horas', cantidad: 2 },
      { medicamento: 'Ketorolaco 30 mg/1 ml sol iny', indicacion: '30 mg IV cada 8 horas por 24 horas', cantidad: 2 },
      { medicamento: 'Omeprazol 40 mg sol iny', indicacion: '40 mg IV cada 24 horas profilaxis de úlcera por estrés', cantidad: 1 },
    ],
    defaultNotes: 'Código Trauma: Inmovilización cervical obligatoria hasta descartar lesión ósea por imagen.',
  },
  {
    id: 'bundle-bronco',
    code: 'COD_BRONCO',
    title: '🫁 Código Broncoespasmo / Asma',
    subtitle: 'Crisis Asmática Severa / EPOC Exacerbado / Broncoespasmo Agudo',
    badgeColor: 'bg-teal-600 text-white',
    icon: 'Sparkles',
    urgency: 'prioritario',
    labStudies: [
      'Gasometría Arterial (si SatO2 < 90%)',
      'Biometría Hemática',
      'Química Sanguínea',
    ],
    imagingStudies: [
      'Radiografía de Tórax PA',
    ],
    treatmentPlan:
      '🫁 PROTOCOLO BRONCOESPASMO AGUDO ACTIVADO:\n- Oxigenoterapia suplementaria por puntas nasales o mascarilla con reservorio para SatO2 >= 92% (88-92% si EPOC retenedor de CO2).\n- Micronebulizaciones continuas con Salbutamol 2.5 mg + Bromuro de Ipratropio 0.5 mg cada 20 minutos por 3 dosis consecutivas.\n- Corticosteroide sistémico temprano: Hidrocortisona 200 mg IV o Metilprednisolona 60 mg IV o Dexametasona 8 mg IV.\n- Si no hay respuesta tras 1 hora, considerar Sulfato de Magnesio 2 g IV en infusión para 20 minutos.',
    rxItems: [
      { medicamento: 'Salbutamol 0.5% sol para nebulizar', indicacion: 'Nebulizar 2.5 mg (0.5 ml) con 3 ml sol fisiológica c/20 min x 3 dosis, luego c/6h', cantidad: 1 },
      { medicamento: 'Bromuro de Ipratropio sol para neb', indicacion: 'Nebulizar 0.5 mg (20 gotas) junto con Salbutamol c/20 min x 3 dosis', cantidad: 1 },
      { medicamento: 'Hidrocortisona 100 mg sol iny', indicacion: '200 mg IV dosis inicial, continuar 100 mg IV c/8 horas', cantidad: 3 },
      { medicamento: 'Dexametasona 8 mg/2 ml sol iny', indicacion: '8 mg IV dosis única si no se cuenta con hidrocortisona', cantidad: 1 },
    ],
    defaultNotes: 'Código Broncoespasmo: Evaluar flujo espiratorio pico y respuesta auscultatoria tras cada ciclo de nebulización.',
  },
];

/**
 * 5 High-Frequency Prescription Regimens (1-Click Templates)
 */
export const HIGH_FREQUENCY_RX_REGIMENS: RxTemplate[] = [
  {
    id: 'rx-analgesia',
    title: 'Analgesia Escalonada Urgencias',
    category: 'analgesia',
    description: 'Ketorolaco + Paracetamol IV para dolor moderado a severo',
    badge: 'Analgesia',
    items: [
      { medicamento: 'Ketorolaco 30 mg/1 ml sol iny', indicacion: 'Aplicar 30 mg por vía intravenosa lenta cada 8 horas (máximo 48 horas)', cantidad: 3 },
      { medicamento: 'Paracetamol 1 g sol iny', indicacion: 'Infundir 1 g por vía intravenosa diluido en 100 ml de solución fisiológica para pasar en 15 minutos cada 8 horas', cantidad: 3 },
    ],
    plainText: '• Ketorolaco 30 mg IV cada 8 horas por 24-48 horas.\n• Paracetamol 1 g IV cada 8 horas en infusión para 15 minutos.',
  },
  {
    id: 'rx-gastro',
    title: 'Protección Gástrica Hospitalaria',
    category: 'gastro',
    description: 'Omeprazol IV en ayuno para profilaxis de úlcera por estrés',
    badge: 'Gastro',
    items: [
      { medicamento: 'Omeprazol 40 mg sol iny', indicacion: 'Reconstituir y aplicar 40 mg por vía intravenosa lenta en bolo cada 24 horas por la mañana en ayuno', cantidad: 1 },
    ],
    plainText: '• Omeprazol 40 mg IV cada 24 horas en bolo lento por la mañana.',
  },
  {
    id: 'rx-antiemetico',
    title: 'Antiemético y Procinético',
    category: 'antiemetico',
    description: 'Ondansetrón u Metoclopramida IV para náusea y vómito',
    badge: 'Antiemético',
    items: [
      { medicamento: 'Ondansetrón 8 mg/4 ml sol iny', indicacion: 'Aplicar 8 mg por vía intravenosa lenta cada 8 horas en caso de náusea o vómito', cantidad: 2 },
      { medicamento: 'Metoclopramida 10 mg/2 ml sol iny', indicacion: 'Aplicar 10 mg por vía intravenosa lenta cada 8 horas si hay sensación de plenitud gástrica', cantidad: 2 },
    ],
    plainText: '• Ondansetrón 8 mg IV cada 8 horas en caso de náusea o vómito.\n• Metoclopramida 10 mg IV cada 8 horas.',
  },
  {
    id: 'rx-antibiotico',
    title: 'Antibioticoterapia Empírica Urgencias',
    category: 'antibiotico',
    description: 'Ceftriaxona + Metronidazol IV para foco respiratorio/abdominal',
    badge: 'Antibiótico',
    items: [
      { medicamento: 'Ceftriaxona 1 g sol iny', indicacion: 'Aplicar 1 g por vía intravenosa diluido en 100 ml de solución fisiológica para pasar en 30 minutos cada 12 horas', cantidad: 2 },
      { medicamento: 'Metronidazol 500 mg/100 ml sol iny', indicacion: 'Infundir 500 mg por vía intravenosa para pasar en 45 minutos cada 8 horas', cantidad: 3 },
    ],
    plainText: '• Ceftriaxona 1 g IV cada 12 horas diluida en 100 ml de Sol. Fisiológica.\n• Metronidazol 500 mg IV cada 8 horas en infusión para 45 minutos.',
  },
  {
    id: 'rx-soluciones',
    title: 'Solución IV de Mantenimiento',
    category: 'soluciones',
    description: 'Solución Hartmann o Mixta 1,000 ml para 8 horas (125 ml/h)',
    badge: 'Soluciones',
    items: [
      { medicamento: 'Solución Hartmann 1000 ml IV', indicacion: 'Infusión intravenosa continua a razón de 125 ml por hora (1 frasco cada 8 horas)', cantidad: 3 },
      { medicamento: 'Solución Fisiológica 0.9% 1000 ml', indicacion: 'Infusión intravenosa para 8 horas a 125 ml/h', cantidad: 3 },
    ],
    plainText: '• Solución Hartmann 1,000 ml IV para pasar en 8 horas (125 ml/h) continua.',
  },
];
