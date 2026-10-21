import fs from 'fs';

const filePath = 'c:/Users/Jose/OneDrive/Desktop/ache-swift/instituciones-manager.js';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Reemplazar sección de Tab 2 y Tab 4
const targetTab2Start = "// TAB 2: TIPOGRAFÍA Y LETRAS";
const targetTab4End = "// Fin tab modules";

const startIdx = content.indexOf(targetTab2Start);
const endIdx = content.indexOf(targetTab4End);

if (startIdx === -1 || endIdx === -1) {
  console.error("Targets not found for Tab 2 / Tab 4 in instituciones-manager.js!");
  process.exit(1);
}

const tab4ClosingTag = "'</div>' + // Fin tab modules";
const actualEndIdx = content.indexOf(tab4ClosingTag, endIdx - 20) + tab4ClosingTag.length;

const replacementTabs = `// TAB 2: TIPOGRAFÍA Y LETRAS
        '<div id="ache_tab_typo" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;">Familia Tipográfica Institucional</label>' +
        '<span id="ache_hub_active_font_badge" style="font-size:11px;font-weight:700;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">Inter</span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;max-height:220px;overflow-y:auto;padding-right:4px;" id="ache_hub_font_options">' +
        
        // Sans-Serif Modernas
        '<button type="button" class="btn-ui muted font-opt-btn active" data-font="Inter" style="font-family:\'Inter\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:2px solid #0284c7;background:#e0f2fe;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0369a1;display:block;">Inter</strong><span style="font-size:9.5px;color:#0284c7;">Moderna y Neutra</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Outfit" style="font-family:\'Outfit\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Outfit</strong><span style="font-size:9.5px;color:#64748b;">Médica y Geométrica</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Roboto" style="font-family:\'Roboto\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Roboto</strong><span style="font-size:9.5px;color:#64748b;">Clínica Universal</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Montserrat" style="font-family:\'Montserrat\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Montserrat</strong><span style="font-size:9.5px;color:#64748b;">Elegante y Limpia</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Open Sans" style="font-family:\'Open Sans\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Open Sans</strong><span style="font-size:9.5px;color:#64748b;">Humanista y Equilibrada</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Lato" style="font-family:\'Lato\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Lato</strong><span style="font-size:9.5px;color:#64748b;">Cálida y Corporativa</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Poppins" style="font-family:\'Poppins\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Poppins</strong><span style="font-size:9.5px;color:#64748b;">Contemporánea y Clara</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Arial" style="font-family:Arial,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Arial</strong><span style="font-size:9.5px;color:#64748b;">Universal del Sistema</span></button>' +

        // Serif Clásicas
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Times New Roman" style="font-family:\'Times New Roman\',serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Times New Roman</strong><span style="font-size:9.5px;color:#64748b;">Notarial y Clásica</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Merriweather" style="font-family:\'Merriweather\',serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Merriweather</strong><span style="font-size:9.5px;color:#64748b;">Serif de Impresión</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Playfair Display" style="font-family:\'Playfair Display\',serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Playfair Display</strong><span style="font-size:9.5px;color:#64748b;">Distinción y Diplomas</span></button>' +

        // Monospace / Técnicas
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Courier Prime" style="font-family:\'Courier Prime\',monospace;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Courier Prime</strong><span style="font-size:9.5px;color:#64748b;">Receta y Máquina</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Roboto Mono" style="font-family:\'Roboto Mono\',monospace;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Roboto Mono</strong><span style="font-size:9.5px;color:#64748b;">Técnica y Telemetría</span></button>' +

        '</div>' +
        '</div>' +

        // VISTA PREVIA SIMULADA DE TEXTO Y CARACTERES
        '<div id="ache_hub_sample_box" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#ffffff;margin-bottom:14px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:5px;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Demostración Tipográfica en Tiempo Real</div>' +
        '<div id="ache_hub_font_indicator" style="font-size:10.5px;font-weight:700;color:#0284c7;font-family:monospace;">Fuente: Inter</div>' +
        '</div>' +

        '<div id="ache_hub_sample_sec" style="background:#1F4E79;color:#fff;font-weight:700;font-size:12px;padding:4px 8px;border-radius:3px 3px 0 0;letter-spacing:0.3px;transition:font-size 0.1s ease;">EXPLORACIÓN FÍSICA Y EVOLUCIÓN CLÍNICA</div>' +
        '<div style="border:1px solid #1F4E79;border-top:none;padding:8px;background:#fff;border-radius:0 0 3px 3px;">' +
        '<div id="ache_hub_sample_lbl" style="background:#e0f2fe;color:#1a3a5c;font-weight:700;font-size:9px;padding:2px 6px;text-transform:uppercase;margin-bottom:4px;border-radius:2px;display:inline-block;transition:font-size 0.1s ease;">SIGNOS VITALES Y SÍNTOMAS PRINCIPALES</div>' +
        '<div id="ache_hub_sample_val" style="font-size:12.5px;color:#0f172a;line-height:1.45;transition:font-size 0.1s ease;margin-bottom:8px;">Paciente femenino de 42 años, consciente, orientada en tiempo, espacio y persona. Funciones vitales dentro de parámetros normales. Presión arterial: 120/80 mmHg, Frecuencia cardíaca: 72 lpm, Temperatura: 36.5 °C.</div>' +

        // Muestra de caracteres y pangrama
        '<div id="ache_hub_sample_chars" style="font-size:11px;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:4px;padding:6px 8px;line-height:1.35;">' +
        '<div style="font-weight:600;margin-bottom:2px;">Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Ññ Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz</div>' +
        '<div>0 1 2 3 4 5 6 7 8 9 · (ÁÉÍÓÚ áéíóú ü ¿ ? ¡ ! @ # $ % & /)</div>' +
        '<div style="font-style:italic;margin-top:2px;color:#64748b;">"El rápido murciélago hindú comía feliz cardillo y kiwi. NOM-004-SSA3-2012."</div>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // SLIDERS DE TAMAÑOS DE LETRA
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:14px;display:flex;flex-direction:column;gap:12px;">' +
        
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">1. Tamaño de Títulos de Sección (.sec)</label>' +
        '<span id="ache_hub_sec_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_sec_slider" min="10" max="16" step="0.5" value="12" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">2. Tamaño de Etiquetas de Campo (label)</label>' +
        '<span id="ache_hub_lbl_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">9 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_lbl_slider" min="8" max="13" step="0.5" value="9" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">3. Tamaño de Textos / Notas Clínicas (input / textarea)</label>' +
        '<span id="ache_hub_val_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_val_slider" min="10" max="16" step="0.5" value="12.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '</div>' +
        '</div>' + // Fin tab typo

        // TAB 3: RECUADROS Y CUADRÍCULA
        '<div id="ache_tab_boxes" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;display:block;margin-bottom:6px;">Densidad de Recuadros y Cuadrícula Clínica</label>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">' +
        
        '<div class="density-card" data-density="compact" onclick="window.AcheFormatManager.setDensityPreset(\\'compact\\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Compacto</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Máximo contenido en 1 página de impresión. Espacio quirúrgico mínimo.</span>' +
        '</div>' +

        '<div class="density-card active" data-density="standard" onclick="window.AcheFormatManager.setDensityPreset(\\'standard\\')" style="border:2px solid #0284c7;border-radius:8px;padding:10px;cursor:pointer;background:#e0f2fe;text-align:center;">' +
        '<strong style="font-size:12px;color:#0369a1;display:block;margin-bottom:4px;">Estándar (Recomendado)</strong>' +
        '<span style="font-size:10.5px;color:#0369a1;">Balance clínico oficial NOM-004. Cómodo para lectura y captura.</span>' +
        '</div>' +

        '<div class="density-card" data-density="spacious" onclick="window.AcheFormatManager.setDensityPreset(\\'spacious\\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Amplio / Cómodo</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Mayor relleno interior en cajas y separación generosa de renglones.</span>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // SLIDERS FINOS DE RECUADROS
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:14px;display:flex;flex-direction:column;gap:12px;">' +
        
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">Relleno Interior de Recuadros (Padding vertical)</label>' +
        '<span id="ache_hub_pad_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">3.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_pad_slider" min="2" max="10" step="0.5" value="3.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">Altura Mínima de Cajas de Texto (Textarea / Notas)</label>' +
        '<span id="ache_hub_minh_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">28 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_minh_slider" min="22" max="48" step="2" value="28" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '</div>' +
        '</div>' + // Fin tab boxes

        // TAB 4: MÓDULOS Y SISTEMA (NAVEGACIÓN DIRECTA Y SUB-SISTEMAS)
        '<div id="ache_tab_modules" class="ache-hub-panel" style="display:none;">' +
        '<div style="font-size:12px;color:#64748b;margin-bottom:12px;">Acceso y navegación directa a todos los módulos, vistas y subsistemas hospitalarios:</div>' +

        // Vistas principales
        '<div style="margin-bottom:14px;">' +
        '<div style="font-size:11px;font-weight:800;color:#0284c7;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">📱 Vistas del Sistema (Redirección Inmediata)</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">📋 Hoja Clínica / Expediente</strong><span style="font-size:10.5px;color:#64748b;">Editor en lienzo blanco oficial de historia clínica y notas.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-doc" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Abrir Hoja Clínica →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">👥 Censo y Pacientes</strong><span style="font-size:10.5px;color:#64748b;">Listado general de pacientes, expedientes previos y filtros.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-patients" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ver Censo de Pacientes →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">🏥 Cola de Recepción y Espera</strong><span style="font-size:10.5px;color:#64748b;">Turnos de triage, sala de espera y consultorios.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-queue" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ir a Recepción / Espera →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">📁 Historial del Paciente Activo</strong><span style="font-size:10.5px;color:#64748b;">Ficha, notas previas y solicitudes clínicas del paciente en curso.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="act-patient-hub" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ver Expediente Activo →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">🗑️ Papelera de Expedientes</strong><span style="font-size:10.5px;color:#64748b;">Recuperación de notas y pacientes eliminados (30 días).</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-trash" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Abrir Papelera →</button>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // Herramientas y Módulos de configuración
        '<div>' +
        '<div style="font-size:11px;font-weight:800;color:#0284c7;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">⚙️ Herramientas y Sub-Sistemas</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">🏥 Gestor de Aseguradoras</strong><span style="font-size:10.5px;color:#64748b;">Plantillas Quálitas, CHUBB, AXA y tarifarios hospitalarios.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-insurers" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Abrir Aseguradoras →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">☁️ Sincronización en la Nube</strong><span style="font-size:10.5px;color:#64748b;">Conexión Firestore, multi-PC y estado en línea.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-cloud" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Configurar Nube →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">🎨 Paletas de Colores de la App</strong><span style="font-size:10.5px;color:#64748b;">Simulador de temas: Azul Clínico, Verde Teal o Slate.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-themes" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Simular Paleta →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">⌨️ Atajos y Paleta de Comandos</strong><span style="font-size:10.5px;color:#64748b;">Navegación por teclado (Alt+1 a Alt+9, Ctrl+K, Ctrl+P).</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-shortcuts" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Ver Atajos →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">🛡️ Suite de Calidad NOM-004</strong><span style="font-size:10.5px;color:#64748b;">Auditoría de campos clínicos obligatorios y bitácora.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-quality" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Auditar Documento →</button>' +
        '</div>' +

        '</div>' +
        '</div>' +
        '</div>' + // Fin tab modules`;

content = content.substring(0, startIdx) + replacementTabs + content.substring(actualEndIdx);

fs.writeFileSync(filePath, content, 'utf8');
console.log("Successfully replaced Tab 2 and Tab 4 in instituciones-manager.js!");
