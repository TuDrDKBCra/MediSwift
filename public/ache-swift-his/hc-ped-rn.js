/**
 * Ache-Swift · HC alternativa pediátrica y de recién nacido
 * Base: NOM-004-SSA3-2012 (contenido mínimo de historia clínica)
 * Pediatría: historia perinatal, vacunación, crecimiento/desarrollo (enfoque NOM-031 / práctica pediátrica MX)
 * RN: elementos de atención del recién nacido (NOM-007-SSA2-2016: APGAR, valoración, tamiz, lactancia, etc.)
 *
 * Inyecta paneles #doc_hc_ped y #doc_hc_rn en #print-area
 * Expone: AchePedRN.ensurePanels(), docMode ids: hc_ped | hc_rn
 */
(function (global) {
  'use strict';

  function isFlagshipClinicActive() {
    try {
      if (typeof global.getAcheClinicContext === 'function') {
        return !!global.getAcheClinicContext().isFlagship;
      }
    } catch (e) {}
    return false;
  }

  function isFlagshipId(rawId) {
    const clean = String(rawId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return !clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift';
  }

  function resolvePedActiveBrand() {
    const flagship = isFlagshipClinicActive();
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        const inst = global.AcheInstituciones.getActive();
        if (inst) {
          let tag = String(inst.tagline || '').trim();
          if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(tag)) tag = '';
          const instFlagship = isFlagshipId(inst.id);
          return {
            name: inst.name || (instFlagship ? 'MediSwift Clinical Platform' : ''),
            logoUrl: inst.logoUrl || (instFlagship ? './logo-mediswift.png' : ''),
            tagline: tag,
            address: inst.address || '',
            phone: inst.phone || '',
            isFlagship: instFlagship
          };
        }
      }
      if (typeof global.getAcheBootBranding === 'function') {
        const b = global.getAcheBootBranding() || {};
        let tagB = String(b.hospitalSubtitle || b.tagline || '').trim();
        if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(tagB)) tagB = '';
        return {
          name: b.hospitalName || b.name || (flagship ? 'MediSwift Clinical Platform' : ''),
          logoUrl: b.logoUrl || (flagship ? './logo-mediswift.png' : ''),
          tagline: tagB,
          address: b.address || '',
          phone: b.phone || '',
          isFlagship: flagship
        };
      }
    } catch (e) {}
    return { name: flagship ? 'MediSwift Clinical Platform' : '', logoUrl: flagship ? './logo-mediswift.png' : '', tagline: '', address: '', phone: '', isFlagship: flagship };
  }

  function buildDynamicFooterHtml() {
    const b = resolvePedActiveBrand();
    if (global.AcheClinicalFormat && typeof global.AcheClinicalFormat.buildFooterData === 'function') {
      const f = global.AcheClinicalFormat.buildFooterData(b);
      const esc = global.AcheClinicalFormat.esc;
      return '<div class="doc-footer-static" style="margin-top:18px;padding-top:8px;border-top:1.5px solid var(--as-accent, #1F4E79);text-align:center;">' +
        (f.hospitalName ? '<div style="font-size:10px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;">' + esc(f.hospitalName.toUpperCase()) + '</div>' : '') +
        (f.tagline ? '<div style="font-size:9px;font-weight:700;color:#0f172a;margin-top:1px;">' + esc(f.tagline) + '</div>' : '') +
        (f.contactLine ? '<div style="font-size:8px;color:#64748b;margin-top:2px;">' + esc(f.contactLine) + '</div>' : '') +
        '</div>';
    }
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const cleanAddr = String(b.address || '').replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
    const phonePart = b.phone ? (/^tel\.?\b/i.test(b.phone) ? b.phone : ('Tel. ' + b.phone)) : '';
    const addrLine = [phonePart, cleanAddr].filter(Boolean).join(' · ');
    const safeName = b.name || (b.isFlagship ? 'MediSwift Clinical Platform' : '');
    return '<div class="doc-footer-static" style="margin-top:18px;padding-top:8px;border-top:1.5px solid var(--as-accent, #1F4E79);text-align:center;">' +
      (safeName ? '<div style="font-size:10px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;">' + esc(safeName.toUpperCase()) + '</div>' : '') +
      (b.tagline ? '<div style="font-size:9px;font-weight:700;color:#0f172a;margin-top:1px;">' + esc(b.tagline) + '</div>' : '') +
      (addrLine ? '<div style="font-size:8px;color:#64748b;margin-top:2px;">' + esc(addrLine) + '</div>' : '') +
      '</div>';
  }

  function logoHtml() {
    const b = resolvePedActiveBrand();
    let src = b.logoUrl || '';
    if (!src) {
      try {
        const img = document.querySelector('#doc_hc .header img, #doc_hc .logo-box img');
        if (img) src = img.getAttribute('src') || '';
      } catch (e) {}
    }
    if (!src && isFlagshipClinicActive()) src = './logo-mediswift.png';
    const altName = String(b.name || 'Institución').replace(/"/g, '&quot;');
    return '<div class="logo-box"><img src="' + (src ? src.replace(/"/g, '&quot;') : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7') + '" alt="Logo ' + altName + '" style="max-height:54px;width:auto;background:transparent;object-fit:contain;"></div>';
  }

  function buildOfficialHeaderBlock(title) {
    const b = resolvePedActiveBrand();
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeName = b.name || (b.isFlagship ? 'MediSwift Clinical Platform' : '');
    const subLine = safeName + (b.tagline ? ((safeName ? ' — ' : '') + b.tagline) : '');
    return '<div class="header">' + logoHtml() +
      '<div class="header-center"><h2>' + esc(title) + '</h2><p class="header-sub">' + esc(subLine) + '</p></div>' +
      '<div class="header-spacer"></div></div>';
  }

  function fichaBase(prefixFecha, prefix) {
    const secId = prefix ? (' id="as_' + prefix + '_sec_ficha"') : '';
    return (
      '<div class="sec"' + secId + '>1. FICHA DE IDENTIFICACIÓN</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Apellido paterno</label><input name="apellido_paterno" type="text" autocomplete="family-name"></div>' +
      '<div class="field"><label>Apellido materno</label><input name="apellido_materno" type="text"></div>' +
      '<div class="field"><label>Nombre(s)</label><input name="nombres" type="text" autocomplete="given-name"></div>' +
      '<div class="field"><label>Expediente / Aseguradora</label>' +
      '<select name="expediente" class="sel_aseg_dyn" onchange="typeof toggleAsegFields===\'function\'&&toggleAsegFields()">' +
      '<option value="">— Seleccione —</option></select></div>' +
      '<div class="field"><label>Fecha HC</label><input name="' + prefixFecha + '" type="date"></div>' +
      '<div class="field"><label>Fecha de nacimiento</label><input name="fnac" type="date" onchange="calcularEdad()" oninput="calcularEdad()"></div>' +
      '<div class="field"><label>Edad</label><input name="edad" type="text" placeholder=""></div>' +
      '<div class="field"><label>Sexo</label><select name="genero"><option value="">—</option><option>Femenino</option><option>Masculino</option><option>Indeterminado</option><option>Otro</option></select></div>' +
      '<div class="field"><label>CURP / ID</label><input name="curp" type="text" style="text-transform:uppercase"></div>' +
      '<div class="field"><label>Alergias</label><input name="alergias_lista" type="text" placeholder=""></div>' +
      '<div class="field"><label>Grupo sanguíneo / Rh</label><input name="hemotipo" type="text" placeholder=""></div>' +
      '<div class="field"><label>Teléfono (tutor)</label><input name="tel" type="tel"></div>' +
      '<div class="field" style="grid-column:span 2;"><label>Dirección</label><input name="direccion" type="text"></div>' +
      '<div class="field"><label>Grupo étnico</label><input name="etnico" type="text"></div>' +
      '<div class="field"><label>Servicio / Cuarto</label><input name="servicio" type="text" placeholder=""></div>' +
      '<div class="field"><label>Fuente de información</label><input name="fuente" type="text" placeholder=""></div>' +
      '</div>' +
      '<input type="hidden" name="nombre" value="">'
    );
  }

  function tutorSection() {
    return (
      '<div class="sec">1b. MADRE / PADRE / TUTOR RESPONSABLE</div>' +
      '<div class="sub">Identificación del responsable legal</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Nombre del tutor</label><input name="tutor_nombre" type="text"></div>' +
      '<div class="field"><label>Parentesco</label><input name="tutor_parentesco" type="text" placeholder=""></div>' +
      '<div class="field"><label>Edad del tutor</label><input name="tutor_edad" type="text"></div>' +
      '<div class="field"><label>Ocupación</label><input name="tutor_ocupacion" type="text"></div>' +
      '<div class="field"><label>Escolaridad</label><input name="tutor_escolaridad" type="text"></div>' +
      '<div class="field"><label>Teléfono alterno</label><input name="tutor_tel" type="tel"></div>' +
      '</div>'
    );
  }

  function medicoBlock(secNum, prefix) {
    const label = (secNum ? (secNum + '. ') : '') + 'MÉDICO TRATANTE';
    const secId = prefix ? (' id="as_' + prefix + '_sec_med"') : '';
    return (
      '<div class="sec no-print"' + secId + '>' + label + '</div>' +
      '<div class="firma-box no-print">' +
      '<div><h4>DATOS DEL MÉDICO</h4>' +
      '<label style="font-size:10px;font-weight:800;color:#1e3a8a;">Médico / Médica que firma</label>' +
      '<select name="med_firmante_id" class="med-firmante-select" style="width:100%;padding:8px;border:1.5px solid #93c5fd;border-radius:8px;font-weight:700;background:#f0f9ff;margin-bottom:8px;box-sizing:border-box;">' +
      '<option value="">— Seleccione médico firmante —</option></select>' +
      '<label style="font-size:10px;font-weight:700;">Nombre completo</label><input name="med_nombre" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Cédula profesional</label><input name="med_cedula" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Universidad de egreso (opcional)</label><input name="med_universidad" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Carácter / especialidad</label><input name="med_caracter" type="text" value="">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label><input name="med_firma" type="text" placeholder="">' +
      '</div><div><h4>DATOS DEL ESTABLECIMIENTO</h4>' +
      '<label style="font-size:10px;font-weight:700;">Fecha y hora</label><input name="med_fecha" type="datetime-local">' +
      '<label style="font-size:10px;font-weight:700;">Establecimiento</label><input name="med_estab" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Domicilio</label><input name="med_dom" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Sello</label><input name="med_sello" type="text">' +
      '</div></div>' +
      '<div class="doc-signature-print"></div>'
    );
  }

  function dxPlanPronostico(startNum, prefix) {
    const nDx = startNum || 11;
    const nPron = nDx + 1;
    const nPlan = nDx + 2;
    const pfx = prefix || 'ped';
    const radioName = 'pronostico_' + pfx;
    return (
      '<div class="sec" id="as_' + pfx + '_sec_dx">' + nDx + '. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>' +
      '<div class="grid"><div class="field full">' +
      '<div class="no-print-dx no-print" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:8px;">' +
      '<label style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px;">' +
      '<span style="font-weight:700;color:#1e3a8a;font-size:12px;">DIRECTORIO Y BUSCADOR COMPLETO CIE-10 / CIE-11</span>' +
      '<span style="display:inline-flex;border:1px solid #1F4E79;border-radius:6px;overflow:hidden;margin-left:auto;">' +
      '<button type="button" id="btn_cie10_' + pfx + '" class="btn-cie10-mode" onclick="setCIEVersion(\'10\')" style="padding:4px 12px;border:none;cursor:pointer;font-weight:700;background:#1F4E79;color:#fff;">CIE-10</button>' +
      '<button type="button" id="btn_cie11_' + pfx + '" class="btn-cie11-mode" onclick="setCIEVersion(\'11\')" style="padding:4px 12px;border:none;cursor:pointer;font-weight:700;background:#eee;color:#333;">CIE-11</button>' +
      '</span>' +
      '<span id="cie_status_' + pfx + '" class="cie-status-label" style="font-weight:600;color:#64748b;text-transform:none;letter-spacing:0;font-size:11px;"></span>' +
      '</label>' +
      '<div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;">' +
      '<div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:6px;">' +
      '<input type="search" id="cie_search_' + pfx + '" class="cie-search-input" placeholder="Buscar diagnóstico o código CIE-10..." style="width:100%;background:#fff;border:1px solid #cbd5e1;padding:8px 10px;border-radius:6px;font-size:12px;box-sizing:border-box;" onfocus="if(typeof cargarCatalogoCIE10Espanol===\'function\')cargarCatalogoCIE10Espanol(false);if(typeof filtrarCIE===\'function\')filtrarCIE();" oninput="if(typeof filtrarCIE===\'function\')filtrarCIE()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();if(typeof agregarCIESeleccionado===\'function\')agregarCIESeleccionado();}">' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
      '<button type="button" onclick="if(typeof agregarCIESeleccionado===\'function\')agregarCIESeleccionado()" style="padding:6px 12px;background:#1F4E79;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;font-size:12px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Agregar seleccionado</button>' +
      '<button type="button" onclick="if(typeof cargarCatalogoCIE10Espanol===\'function\')cargarCatalogoCIE10Espanol(true).then(()=>{if(typeof depurarCIE10ListaEspanol===\'function\')depurarCIE10ListaEspanol();if(typeof filtrarCIE===\'function\')filtrarCIE(true);if(typeof toast===\'function\')toast(\'Catálogo CIE-10 en español actualizado\');});" style="padding:6px 10px;background:#0f766e;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;font-size:11px;" title="Recargar catálogo completo CIE-10 en español">Actualizar catálogo ES</button>' +
      '<button type="button" id="btn_cie11_oms_' + pfx + '" class="btn-cie11-oms" onclick="if(typeof abrirCIE11OMS===\'function\')abrirCIE11OMS()" style="padding:6px 10px;background:#1565c0;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;font-size:11px;display:none;">Buscar CIE-11 (OMS, español)</button>' +
      '</div>' +
      '<div style="font-size:10px;color:#64748b;"><i>Catálogo en <b>español</b> ordenado por diagnósticos frecuentes y contexto clínico. CIE-11 disponible en pestaña OMS.</i></div>' +
      '</div>' +
      '<select id="cie_lista_' + pfx + '" class="cie-lista-select" size="7" ondblclick="if(typeof agregarCIESeleccionado===\'function\')agregarCIESeleccionado()" title="Doble clic para agregar diagnóstico" style="flex:2;min-width:260px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;max-height:200px;font-size:12px;"></select>' +
      '</div>' +
      '<div id="cie_tags_' + pfx + '" class="cie-tags-box" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:4px;"></div>' +
      '</div>' +
      '<input type="hidden" name="cie10" value="">' +
      '<label>Diagnóstico(s) seleccionados</label>' +
      '<textarea name="dx" id="dx_textarea_' + pfx + '" rows="2" placeholder=""></textarea></div></div>' +
      '<div class="sec" id="as_' + pfx + '_sec_pron">' + nPron + '. PRONÓSTICO</div>' +
      '<div class="prognostico-box"><div class="label-title">Pronóstico</div>' +
      '<div class="prognostico-opts">' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Bueno"> Bueno</label>' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Regular"> Regular</label>' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Malo"> Malo</label>' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Reservado"> Reservado</label>' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Grave"> Grave</label>' +
      '<label><input type="radio" name="' + radioName + '" data-field-name="pronostico" value="Otro"> Otro</label>' +
      '</div>' +
      '<input name="pronostico_fund" type="text" placeholder="" style="background:#fff;border:1px solid #bcd;padding:6px 8px;width:100%;border-radius:4px;box-sizing:border-box;">' +
      '</div>' +
      '<div class="sec" id="as_' + pfx + '_sec_plan">' + nPlan + '. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>' +
      '<div class="grid"><div class="field full"><label>Plan (farmacológico, no farmacológico, interconsultas, cita)</label>' +
      '<textarea name="plan" rows="2"></textarea></div></div>'
    );
  }

  function buildPedHtml() {
    return (
      '<div id="doc_hc_ped" class="doc-panel" hidden data-doc-kind="hc_ped">' +
      buildOfficialHeaderBlock('HISTORIA CLÍNICA PEDIÁTRICA') +
      fichaBase('fecha_hc', 'ped') +
      tutorSection() +
      '<div class="sec" id="as_ped_sec_motivo">2. MOTIVO DE CONSULTA</div>' +
      '<div class="grid"><div class="field full"><label>Motivo (referido por tutor / paciente)</label><textarea name="motivo" rows="1"></textarea></div></div>' +
      '<div class="sec" id="as_ped_sec_pad">3. PADECIMIENTO ACTUAL</div>' +
      '<div class="grid"><div class="field full"><textarea name="padecimiento" rows="2"></textarea></div></div>' +
      '<div class="sec" id="as_ped_sec_perinatales">4. ANTECEDENTES PERINATALES</div>' +
      '<div class="sub">Gestación, parto y periodo neonatal</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Gesta / Para / Abortos / Cesáreas</label><input name="ped_gesta" type="text" placeholder=""></div>' +
      '<div class="field"><label>Control prenatal</label><select name="ped_cpn"><option value="">—</option><option>Adecuado</option><option>Inadecuado</option><option>Ninguno</option><option>Desconocido</option></select></div>' +
      '<div class="field"><label>Edad gestacional al nacer (sem)</label><input name="ped_eg_sem" type="text" placeholder=""></div>' +
      '<div class="field"><label>Tipo de parto</label><select name="ped_parto"><option value="">—</option><option>Vaginal</option><option>Cesárea</option><option>Instrumentado</option><option>Desconocido</option></select></div>' +
      '<div class="field"><label>Peso al nacer (g)</label><input name="ped_peso_nacer" type="text"></div>' +
      '<div class="field"><label>APGAR (1 / 5 min)</label><input name="ped_apgar" type="text" placeholder=""></div>' +
      '<div class="field full"><label>Complicaciones perinatales / UCIN</label><input name="ped_perinatal_comp" type="text"></div>' +
      '</div>' +
      '<div class="sec">5. ALIMENTACIÓN Y DESARROLLO</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Alimentación actual</label><input name="ped_alimentacion" type="text" placeholder=""></div>' +
      '<div class="field"><label>Destete / ablactación</label><input name="ped_ablactacion" type="text"></div>' +
      '<div class="field full"><label>Desarrollo psicomotor (hitos)</label><textarea name="ped_desarrollo" rows="1" placeholder=""></textarea></div>' +
      '<div class="field"><label>Escolaridad / guardería</label><input name="ped_escuela" type="text"></div>' +
      '<div class="field"><label>Sueño / conducta</label><input name="ped_sueno" type="text"></div>' +
      '</div>' +
      '<div class="sec" id="as_ped_sec_vacunas">6. ESQUEMA DE VACUNACIÓN</div>' +
      '<div class="sub">Cartilla Nacional de Salud / esquema vigente (selección estructurada)</div>' +
      '<div class="no-print" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">' +
      ['BCG', 'Hepatitis B', 'Hexavalente (1ª, 2ª, 3ª, Ref)', 'Rotavirus', 'Neumococo', 'Influenza', 'SRP (1ª, 2ª)', 'DPT'].map(function (vac) {
        return '<label style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-size:11.5px;font-weight:600;cursor:pointer;min-height:36px;">' +
          '<input type="checkbox" class="ped-vac-check" value="' + vac + '" onchange="if(window.AchePedRN&&AchePedRN.syncVacunasCheck)AchePedRN.syncVacunasCheck(this)">' +
          '<span>' + vac + '</span></label>';
      }).join('') +
      '</div>' +
      '<div class="grid">' +
      '<div class="field full"><label>Vacunas (completas / incompletas / pendientes)</label><textarea name="ped_vacunas" rows="2" placeholder=""></textarea></div>' +
      '</div>' +
      '<div class="sec" id="as_ped_sec_ahf">7. ANTECEDENTES HEREDOFAMILIARES</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Diabetes / HTA / Cardiopatías</label><input name="ahf_dm" type="text" placeholder=""></div>' +
      '<div class="field"><label>Asma / Alergias / Atopia</label><input name="ahf_asma" type="text"></div>' +
      '<div class="field"><label>Convulsiones / Neurológicos</label><input name="ahf_mental" type="text"></div>' +
      '<div class="field full"><label>Otros</label><input name="ahf_otros" type="text"></div>' +
      '</div>' +
      '<div class="sec" id="as_ped_sec_app">8. ANTECEDENTES PERSONALES PATOLÓGICOS</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Enfermedades previas / hospitalizaciones</label><input name="app_hosp" type="text"></div>' +
      '<div class="field"><label>Cirugías / traumatismos</label><input name="app_qx" type="text"></div>' +
      '<div class="field"><label>Medicamentos actuales</label><input name="app_meds" type="text"></div>' +
      '<div class="field"><label>Transfusiones</label><input name="app_tx" type="text"></div>' +
      '</div>' +
      '<div class="sec" id="as_ped_sec_ef">9. EXPLORACIÓN FÍSICA PEDIÁTRICA</div>' +
      '<div class="sub" id="as_ped_sec_signos">Signos vitales y somatometría</div>' +
      '<div class="grid g4">' +
      '<div class="field"><label>Peso (kg)</label><input name="peso" type="text" inputmode="decimal" oninput="calcularIMC()" onchange="calcularIMC()"></div>' +
      '<div class="field"><label>Talla / Longitud (cm)</label><input name="talla" type="text" inputmode="decimal" oninput="calcularIMC()" onchange="calcularIMC()"></div>' +
      '<div class="field"><label>Perímetro cefálico (cm)</label><input name="ped_pc" type="text" inputmode="decimal"></div>' +
      '<div class="field"><label>IMC / estado nutrición</label><input name="imc" type="text" readonly style="background:#eef2f7;"></div>' +
      '<div class="field"><label>FC (lpm)</label><input name="fc" type="text"></div>' +
      '<div class="field"><label>FR (rpm)</label><input name="fr" type="text"></div>' +
      '<div class="field"><label>Temp (°C)</label><input name="temp" type="text"></div>' +
      '<div class="field"><label>SatO₂ (%)</label><input name="sato2" type="text"></div>' +
      '<div class="field"><label>PA (si aplica)</label><input name="pa" type="text" placeholder=""></div>' +
      '<div class="field"><label>Percentil peso / talla / PC</label><input name="ped_percentiles" type="text" placeholder=""></div>' +
      '</div>' +
      '<div class="grid">' +
      '<div class="field full"><label>Habitus / estado general</label><textarea name="habitus" rows="1"></textarea></div>' +
      '<div class="field full"><label>Cabeza / fontanelas / cuello</label><textarea name="ef_cabeza" rows="1"></textarea></div>' +
      '<div class="field full"><label>Tórax / pulmones</label><textarea name="ef_torax" rows="1"></textarea></div>' +
      '<div class="field full"><label>Cardiovascular</label><textarea name="ef_cv" rows="1"></textarea></div>' +
      '<div class="field full"><label>Abdomen</label><textarea name="ef_abd" rows="1"></textarea></div>' +
      '<div class="field full"><label>Genitales / tanner (si aplica)</label><textarea name="ef_gen" rows="1"></textarea></div>' +
      '<div class="field full"><label>Extremidades / caderas / columna</label><textarea name="ef_ext" rows="1"></textarea></div>' +
      '<div class="field full"><label>Neurológico / reflejos</label><textarea name="ef_neuro" rows="1"></textarea></div>' +
      '<div class="field full"><label>Piel y anexos</label><textarea name="ef_piel" rows="1"></textarea></div>' +
      '</div>' +
      '<div class="sec" id="as_ped_sec_estudios">10. ESTUDIOS DE LABORATORIO Y GABINETE</div>' +
      '<div class="grid"><div class="field full"><textarea name="estudios" rows="1"></textarea></div></div>' +
      dxPlanPronostico(11, 'ped') +
      medicoBlock(14, 'ped') +
      '<div class="actions no-print" style="margin-top:20px;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '<span class="doc-confirm-footer-hint" style="font-size:12px;font-weight:600;color:#475569;">Confirme para registrar la Historia Clínica Pediátrica en el expediente.</span>' +
      '<button type="button" class="btn-ui primary" onclick="if(window.confirmarCreacionDocumentoActual)window.confirmarCreacionDocumentoActual({panelMode:\'hc_ped\'});" style="font-weight:800;padding:8px 20px;font-size:13px;">Confirmar creación de HC Pediátrica</button>' +
      '</div>' +
      buildDynamicFooterHtml() +
      '</div>'
    );
  }

  function buildRnHtml() {
    return (
      '<div id="doc_hc_rn" class="doc-panel" hidden data-doc-kind="hc_rn">' +
      buildOfficialHeaderBlock('HISTORIA CLÍNICA · RECIÉN NACIDO') +
      fichaBase('fecha_hc', 'rn') +
      '<div class="sec">1b. DATOS DE LA MADRE</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Nombre de la madre</label><input name="rn_madre_nombre" type="text"></div>' +
      '<div class="field"><label>Edad materna</label><input name="rn_madre_edad" type="text"></div>' +
      '<div class="field"><label>Gesta / Para / Abortos / Cesáreas</label><input name="rn_gesta" type="text" placeholder=""></div>' +
      '<div class="field"><label>Grupo y Rh materno</label><input name="rn_madre_grupo" type="text"></div>' +
      '<div class="field"><label>Control prenatal</label><select name="rn_cpn"><option value="">—</option><option>Adecuado</option><option>Inadecuado</option><option>Ninguno</option></select></div>' +
      '<div class="field"><label>Patologías maternas</label><input name="rn_madre_pat" type="text" placeholder=""></div>' +
      '<div class="field full"><label>Medicamentos / exposiciones en el embarazo</label><input name="rn_madre_meds" type="text"></div>' +
      '</div>' +
      '<div class="sec" id="as_rn_sec_parto">2. DATOS DEL PARTO Y NACIMIENTO</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Fecha y hora de nacimiento</label><input name="rn_fecha_nac" type="datetime-local"></div>' +
      '<div class="field"><label>Lugar del nacimiento</label><input name="rn_lugar" type="text" placeholder=""></div>' +
      '<div class="field"><label>Tipo de parto</label><select name="rn_parto"><option value="">—</option><option>Vaginal eutócico</option><option>Vaginal distócico</option><option>Cesárea</option><option>Fórceps / vacuum</option></select></div>' +
      '<div class="field"><label>Presentación</label><input name="rn_presentacion" type="text" placeholder=""></div>' +
      '<div class="field"><label>Líquido amniótico</label><input name="rn_la" type="text" placeholder=""></div>' +
      '<div class="field"><label>Edad gestacional (sem + días)</label><input name="rn_eg" type="text" placeholder=""></div>' +
      '<div class="field"><label>Peso al nacer (g)</label><input name="rn_peso" type="text"></div>' +
      '<div class="field"><label>Longitud (cm)</label><input name="rn_talla" type="text"></div>' +
      '<div class="field"><label>Perímetro cefálico (cm)</label><input name="rn_pc" type="text"></div>' +
      '<div class="field"><label>Clasificación peso/EG</label><select name="rn_clasif"><option value="">—</option><option>Adecuado para EG (AEG)</option><option>Pequeño para EG (PEG)</option><option>Grande para EG (GEG)</option><option>Prematuro</option><option>Postérmino</option></select></div>' +
      '</div>' +
      '<div class="sec" id="as_rn_sec_apgar">3. VALORACIÓN INMEDIATA DEL RN</div>' +
      '<div class="sub">APGAR y calculadora semaforizada Silverman-Andersen</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>APGAR 1 min</label><input name="rn_apgar1" type="text" placeholder=""></div>' +
      '<div class="field"><label>APGAR 5 min</label><input name="rn_apgar5" type="text" placeholder=""></div>' +
      '<div class="field"><label>APGAR 10 min (si aplica)</label><input name="rn_apgar10" type="text"></div>' +
      '<div class="field"><label>Silverman-Andersen (total)</label><input name="rn_silverman" type="text" placeholder=""></div>' +
      '<div class="field"><label>Reanimación</label><select name="rn_reanim"><option value="">No</option><option>Estímulos</option><option>VPP</option><option>Intubación</option><option>Masaje / fármacos</option></select></div>' +
      '<div class="field"><label>Método EG clínica</label><select name="rn_metodo_eg"><option value="">—</option><option>Capurro</option><option>Ballard</option><option>USG obstétrico</option><option>FUM</option></select></div>' +
      '</div>' +
      '<div class="no-print" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin:8px 0;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
      '<span style="font-size:11px;font-weight:800;color:#1e3a8a;text-transform:uppercase;">Calculadora Silverman-Andersen (0-10 pts)</span>' +
      '<span id="rn_silverman_badge" style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;">0 pts · Sin dificultad</span>' +
      '</div>' +
      '<div class="grid g3" style="gap:6px;">' +
      '<div class="field"><label>Mov. toracoabdominal</label><select class="rn-silv-sel" onchange="AchePedRN.calcSilverman()"><option value="0">0 · Rítmicos</option><option value="1">1 · Tórax inmóvil</option><option value="2">2 · Disociación</option></select></div>' +
      '<div class="field"><label>Tiraje intercostal</label><select class="rn-silv-sel" onchange="AchePedRN.calcSilverman()"><option value="0">0 · Ausente</option><option value="1">1 · Leve</option><option value="2">2 · Intenso</option></select></div>' +
      '<div class="field"><label>Retracción xifoidea</label><select class="rn-silv-sel" onchange="AchePedRN.calcSilverman()"><option value="0">0 · Ausente</option><option value="1">1 · Discreta</option><option value="2">2 · Intensa</option></select></div>' +
      '<div class="field"><label>Aleteo nasal</label><select class="rn-silv-sel" onchange="AchePedRN.calcSilverman()"><option value="0">0 · Ausente</option><option value="1">1 · Discreto</option><option value="2">2 · Intenso</option></select></div>' +
      '<div class="field"><label>Quejido espiratorio</label><select class="rn-silv-sel" onchange="AchePedRN.calcSilverman()"><option value="0">0 · Ausente</option><option value="1">1 · Audible c/estetoscopio</option><option value="2">2 · Audible a distancia</option></select></div>' +
      '</div></div>' +
      '<div class="grid"><div class="field full"><label>Observaciones de la reanimación / transición</label><textarea name="rn_reanim_obs" rows="1"></textarea></div></div>' +
      '<div class="sec" id="as_rn_sec_tamiz">4. TAMIZAJES Y PROFILAXIS</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Vitamina K</label><select name="rn_vitk"><option value="">—</option><option>Aplicada</option><option>No</option><option>Pendiente</option></select></div>' +
      '<div class="field"><label>Profilaxis oftálmica</label><select name="rn_oftal"><option value="">—</option><option>Aplicada</option><option>No</option></select></div>' +
      '<div class="field"><label>BCG / Hep B (si aplica)</label><input name="rn_vacunas_nac" type="text"></div>' +
      '<div class="field"><label>Tamiz metabólico</label><select name="rn_tamiz_met"><option value="">—</option><option>Tomado</option><option>Pendiente</option><option>Resultado normal</option><option>Anormal / seguimiento</option></select></div>' +
      '<div class="field"><label>Tamiz auditivo</label><select name="rn_tamiz_aud"><option value="">—</option><option>Pasa</option><option>No pasa / retest</option><option>Pendiente</option></select></div>' +
      '<div class="field"><label>Tamiz cardiaco (SpO₂)</label><select name="rn_tamiz_card"><option value="">—</option><option>Normal</option><option>Sospechoso</option><option>Pendiente</option></select></div>' +
      '<div class="field full"><label>Resultados / observaciones de tamiz</label><textarea name="rn_tamiz_obs" rows="1"></textarea></div>' +
      '</div>' +
      '<div class="sec">5. ALIMENTACIÓN Y CUIDADOS</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Lactancia / alimentación</label><select name="rn_lactancia"><option value="">—</option><option>Seno materno exclusivo</option><option>Mixta</option><option>Fórmula</option><option>Ayuno / NP</option></select></div>' +
      '<div class="field"><label>Primera orina / meconio</label><input name="rn_orina_mec" type="text" placeholder=""></div>' +
      '<div class="field full"><label>Cuidados / alojamiento conjunto / incubadora</label><textarea name="rn_cuidados" rows="1"></textarea></div>' +
      '</div>' +
      '<div class="sec" id="as_rn_sec_pad">6. MOTIVO DE ATENCIÓN / PADECIMIENTO ACTUAL</div>' +
      '<div class="grid"><div class="field full"><textarea name="padecimiento" rows="2" placeholder=""></textarea></div></div>' +
      '<div class="sec" id="as_rn_sec_ef">7. EXPLORACIÓN FÍSICA DEL RECIÉN NACIDO</div>' +
      '<div class="sub" id="as_rn_sec_signos">Signos vitales y somatometría neonatal</div>' +
      '<div class="grid g4">' +
      '<div class="field"><label>Peso actual (g o kg)</label><input name="peso" type="text"></div>' +
      '<div class="field"><label>Longitud (cm)</label><input name="talla" type="text"></div>' +
      '<div class="field"><label>PC (cm)</label><input name="rn_pc_act" type="text"></div>' +
      '<div class="field"><label>Temp (°C)</label><input name="temp" type="text"></div>' +
      '<div class="field"><label>FC (lpm)</label><input name="fc" type="text"></div>' +
      '<div class="field"><label>FR (rpm)</label><input name="fr" type="text"></div>' +
      '<div class="field"><label>SatO₂ (%)</label><input name="sato2" type="text"></div>' +
      '<div class="field"><label>Color / ictericia</label><input name="rn_ictericia" type="text" placeholder=""></div>' +
      '</div>' +
      '<div class="grid">' +
      '<div class="field full"><label>Aspecto general / tono / actividad</label><textarea name="habitus" rows="1"></textarea></div>' +
      '<div class="field full"><label>Cabeza, fontanelas, suturas, ojos, oídos, boca</label><textarea name="ef_cabeza" rows="1"></textarea></div>' +
      '<div class="field full"><label>Tórax / ruidos respiratorios / cardiaco</label><textarea name="ef_torax" rows="1"></textarea></div>' +
      '<div class="field full"><label>Abdomen / cordón / hernia</label><textarea name="ef_abd" rows="1"></textarea></div>' +
      '<div class="field full"><label>Genitales / ano</label><textarea name="ef_gen" rows="1"></textarea></div>' +
      '<div class="field full"><label>Caderas (Ortolani/Barlow) / extremidades</label><textarea name="ef_ext" rows="1"></textarea></div>' +
      '<div class="field full"><label>Piel (eritema tóxico, mancha mongólica…)</label><textarea name="ef_piel" rows="1"></textarea></div>' +
      '<div class="field full"><label>Neurológico / reflejos primitivos</label><textarea name="ef_neuro" rows="1" placeholder=""></textarea></div>' +
      '</div>' +
      '<div class="sec" id="as_rn_sec_estudios">8. ESTUDIOS</div>' +
      '<div class="grid"><div class="field full"><textarea name="estudios" rows="1" placeholder=""></textarea></div></div>' +
      dxPlanPronostico(9, 'rn') +
      medicoBlock(12, 'rn') +
      '<div class="actions no-print" style="margin-top:20px;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '<span class="doc-confirm-footer-hint" style="font-size:12px;font-weight:600;color:#475569;">Confirme para registrar la Historia Clínica de Recién Nacido en el expediente.</span>' +
      '<button type="button" class="btn-ui primary" onclick="if(window.confirmarCreacionDocumentoActual)window.confirmarCreacionDocumentoActual({panelMode:\'hc_rn\'});" style="font-weight:800;padding:8px 20px;font-size:13px;">Confirmar creación de HC Recién Nacido</button>' +
      '</div>' +
      buildDynamicFooterHtml() +
      '</div>'
    );
  }

  function syncAsegSelects() {
    try {
      if (typeof global.getAseguradorasList !== 'function') return;
      const list = global.getAseguradorasList() || [];
      document.querySelectorAll('#doc_hc_ped .sel_aseg_dyn, #doc_hc_rn .sel_aseg_dyn').forEach(function (sel) {
        const cur = sel.value;
        let html = '<option value="">— Seleccione tipo de atención —</option>';
        list.forEach(function (a) {
          html += '<option value="' + String(a.id).replace(/"/g, '') + '">' +
            String(a.alias || a.nombre || a.id).replace(/</g, '') + '</option>';
        });
        sel.innerHTML = html;
        if (cur) {
          if (typeof global.setInsurerSelectValue === 'function') global.setInsurerSelectValue(sel, cur);
          else sel.value = cur;
        }
      });
    } catch (e) {}
  }

  function syncVacunasCheck(chk) {
    try {
      const panel = chk ? chk.closest('#doc_hc_ped') : document.getElementById('doc_hc_ped');
      if (!panel) return;
      const ta = panel.querySelector('[name="ped_vacunas"]');
      if (!ta) return;
      const checked = Array.from(panel.querySelectorAll('.ped-vac-check:checked')).map(function (c) { return c.value; });
      const prevManual = String(ta.value || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) {
        return s && !panel.querySelector('.ped-vac-check[value="' + s.replace(/"/g, '\\"') + '"]');
      });
      ta.value = checked.concat(prevManual).join(', ');
    } catch (e) {}
  }

  function calcSilverman() {
    try {
      const panel = document.getElementById('doc_hc_rn');
      if (!panel) return;
      const sels = panel.querySelectorAll('.rn-silv-sel');
      let total = 0;
      sels.forEach(function (s) { total += parseInt(s.value || '0', 10) || 0; });
      let label = 'Sin dificultad';
      let bg = '#dcfce7';
      let fg = '#166534';
      if (total >= 7) { label = 'Dificultad severa'; bg = '#fee2e2'; fg = '#991b1b'; }
      else if (total >= 4) { label = 'Dificultad moderada'; bg = '#ffedd5'; fg = '#9a3412'; }
      else if (total >= 1) { label = 'Dificultad leve'; bg = '#fef9c3'; fg = '#854d0e'; }
      const inp = panel.querySelector('[name="rn_silverman"]');
      if (inp) inp.value = total + ' pts (' + label + ')';
      const badge = document.getElementById('rn_silverman_badge');
      if (badge) {
        badge.textContent = total + ' pts · ' + label;
        badge.style.background = bg;
        badge.style.color = fg;
      }
    } catch (e) {}
  }

  function ensurePanels(targetMode) {
    const area = document.getElementById('print-area');
    if (!area) return false;
    const needPed = !targetMode || targetMode === 'hc_ped' || targetMode === 'all';
    const needRn = !targetMode || targetMode === 'hc_rn' || targetMode === 'all';
    if (!needPed && !needRn) return true;
    const addedPanels = [];
    if (needPed && !document.getElementById('doc_hc_ped')) {
      area.insertAdjacentHTML('beforeend', buildPedHtml());
      const pPed = document.getElementById('doc_hc_ped');
      if (pPed) addedPanels.push(pPed);
    }
    if (needRn && !document.getElementById('doc_hc_rn')) {
      area.insertAdjacentHTML('beforeend', buildRnHtml());
      const pRn = document.getElementById('doc_hc_rn');
      if (pRn) addedPanels.push(pRn);
    }
    if (!addedPanels.length) return true;
    syncAsegSelects();
    try {
      addedPanels.forEach(function (panel) {
        panel.querySelectorAll('textarea').forEach(function (ta) {
          ta.classList.add('auto-grow');
          if (!ta.getAttribute('rows') || Number(ta.getAttribute('rows')) > 1) {
            ta.setAttribute('rows', '1');
          }
          if (typeof global.autoGrowTextarea === 'function') {
            global.autoGrowTextarea(ta, true);
          }
          if (ta.dataset.autoGrowBound !== '1') {
            ta.dataset.autoGrowBound = '1';
            ta.addEventListener('input', function () {
              if (typeof global.autoGrowTextarea === 'function') global.autoGrowTextarea(ta, false);
            });
          }
        });
      });
    } catch (e) {}
    try {
      if (global.AcheMedicos && typeof global.AcheMedicos.ensureInjected === 'function') {
        global.AcheMedicos.ensureInjected({ preferSession: true, panels: addedPanels });
      }
    } catch (e) {}
    // Wire selects of newly added ped/RN panels
    addedPanels.forEach(function (panel) {
      panel.querySelectorAll('[name="med_firmante_id"]').forEach(function (sel) {
        if (sel._medWired) return;
        sel._medWired = true;
        sel.addEventListener('change', function () {
          if (!sel.value || !global.AcheMedicos) return;
          global.AcheMedicos.applyMedicoById(sel.value, sel.closest('.doc-panel'));
        });
      });
    });
    return true;
  }

  function isPedMode(m) {
    return m === 'hc_ped' || m === 'hc_rn';
  }

  function panelIdForMode(mode) {
    if (mode === 'evol') return 'doc_evol';
    if (mode === 'interconsulta') return 'doc_interconsulta';
    if (mode === 'hc_ped') return 'doc_hc_ped';
    if (mode === 'hc_rn') return 'doc_hc_rn';
    if (mode === 'receta') return 'doc_receta';
    if (mode === 'lab') return 'doc_lab';
    if (mode === 'imagen') return 'doc_imagen';
    if (mode === 'consent') return 'doc_consent';
    return 'doc_hc';
  }

  function labelForMode(mode) {
    const map = {
      hc: 'Historia clínica',
      hc_ped: 'Historia clínica pediátrica',
      hc_rn: 'Historia clínica · recién nacido',
      evol: 'Nota de evolución',
      interconsulta: 'Interconsulta médica',
      receta: 'Receta médica',
      lab: 'Solicitud de laboratorio',
      imagen: 'Solicitud de imagenología',
      consent: 'Consentimiento informado'
    };
    return map[mode] || 'Documento';
  }

  function tipoHistorialForMode(mode) {
    if (mode === 'evol') return 'Nota evol.';
    if (mode === 'interconsulta') return 'Interconsulta';
    if (mode === 'hc_ped') return 'HC Ped.';
    if (mode === 'hc_rn') return 'HC RN';
    if (mode === 'receta') return 'Receta';
    if (mode === 'lab') return 'Laboratorio';
    if (mode === 'imagen') return 'Imagenología';
    if (mode === 'consent') return 'Consentimiento';
    if (mode === 'resumen_medico' || mode === 'resumen') return 'Resumen';
    if (mode === 'nota_egreso') return 'Nota de egreso / alta';
    if (mode === 'nota_ingreso') return 'Nota de ingreso';
    if (mode === 'nota_quirurgica') return 'Nota quirúrgica';
    if (mode === 'nota_triage') return 'Evaluación de Triage';
    if (mode === 'sol_indicaciones') return 'Indicaciones médicas';
    if (mode === 'sol_enfermeria') return 'Hoja de enfermería';
    return 'HC';
  }

  function docTipoFromMode(mode) {
    if (mode === 'evol') return 'nota_evolucion';
    if (mode === 'interconsulta') return 'interconsulta_medica';
    if (mode === 'hc_ped') return 'historia_clinica_pediatrica';
    if (mode === 'hc_rn') return 'historia_clinica_rn';
    if (mode === 'receta') return 'receta_medica';
    if (mode === 'lab') return 'solicitud_laboratorio';
    if (mode === 'imagen') return 'solicitud_imagenologia';
    if (mode === 'consent') return 'consentimiento_informado';
    if (mode === 'resumen') return 'resumen_medico';
    if (
      mode === 'nota_egreso' ||
      mode === 'nota_ingreso' ||
      mode === 'nota_quirurgica' ||
      mode === 'nota_triage' ||
      mode === 'sol_indicaciones' ||
      mode === 'sol_enfermeria'
    ) {
      return mode;
    }
    return 'historia_clinica';
  }

  function modeFromDocTipo(t) {
    if (t === 'nota_evolucion') return 'evol';
    if (t === 'interconsulta_medica') return 'interconsulta';
    if (t === 'historia_clinica_pediatrica') return 'hc_ped';
    if (t === 'historia_clinica_rn') return 'hc_rn';
    if (t === 'receta_medica') return 'receta';
    if (t === 'solicitud_laboratorio') return 'lab';
    if (t === 'solicitud_imagenologia') return 'imagen';
    if (t === 'consentimiento_informado') return 'consent';
    if (t === 'resumen_medico' || t === 'historia_clinica') return 'hc';
    return 'hc';
  }

  global.AchePedRN = {
    ensurePanels: ensurePanels,
    syncVacunasCheck: syncVacunasCheck,
    calcSilverman: calcSilverman,
    syncAsegSelects: syncAsegSelects,
    isPedMode: isPedMode,
    panelIdForMode: panelIdForMode,
    labelForMode: labelForMode,
    tipoHistorialForMode: tipoHistorialForMode,
    docTipoFromMode: docTipoFromMode,
    modeFromDocTipo: modeFromDocTipo
  };
})(typeof window !== 'undefined' ? window : globalThis);
