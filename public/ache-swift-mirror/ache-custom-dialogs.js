/**
 * Ache-Swift · Modales Interactivos y Motor Universal de Llenado PDF para Aseguradoras
 */
(function (global) {
  'use strict';

  function ensureDialogStyles() {
    if (document.getElementById('ache_custom_dialog_styles')) return;
    var st = document.createElement('style');
    st.id = 'ache_custom_dialog_styles';
    st.textContent = [
      '.ache-dlg-backdrop{position:fixed;inset:0;background:rgba(15,23,42,0.58);backdrop-filter:blur(3px);z-index:100050;display:flex;align-items:center;justify-content:center;padding:16px;}',
      '.ache-dlg-card{background:#ffffff;color:#0f172a;border-radius:14px;max-width:440px;width:100%;box-shadow:0 20px 50px rgba(15,23,42,0.28);border:1px solid #cbd5e1;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '.ache-dlg-head{padding:14px 18px;background:#0f172a;color:#ffffff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:space-between;}',
      '.ache-dlg-body{padding:18px;font-size:13px;line-height:1.5;color:#334155;white-space:pre-wrap;}',
      '.ache-dlg-input{width:100%;margin-top:12px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;box-sizing:border-box;}',
      '.ache-dlg-foot{padding:12px 18px;background:#f8fafc;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;}',
      '.ache-dlg-btn{padding:8px 16px;border-radius:8px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid transparent;transition:all .15s ease;}',
      '.ache-dlg-btn.cancel{background:#ffffff;color:#475569;border-color:#cbd5e1;}',
      '.ache-dlg-btn.cancel:hover{background:#f1f5f9;}',
      '.ache-dlg-btn.confirm{background:#1F4E79;color:#ffffff;}',
      '.ache-dlg-btn.confirm:hover{background:#163a5c;}',
      '.ache-dlg-btn.danger{background:#dc2626;color:#ffffff;}',
      '.ache-dlg-btn.danger:hover{background:#b91c1c;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function showCustomDialog(opts) {
    opts = opts || {};
    ensureDialogStyles();
    return new Promise(function (resolve) {
      var bd = document.createElement('div');
      bd.className = 'ache-dlg-backdrop';
      bd.setAttribute('role', 'dialog');
      bd.setAttribute('aria-modal', 'true');

      var card = document.createElement('div');
      card.className = 'ache-dlg-card';

      var head = document.createElement('div');
      head.className = 'ache-dlg-head';
      head.textContent = opts.title || 'Confirmación';

      var body = document.createElement('div');
      body.className = 'ache-dlg-body';
      body.textContent = String(opts.message || '');

      var inputEl = null;
      if (opts.type === 'prompt') {
        inputEl = document.createElement('input');
        inputEl.type = 'text';
        inputEl.className = 'ache-dlg-input';
        inputEl.value = opts.defaultValue != null ? String(opts.defaultValue) : '';
        inputEl.placeholder = '';
        body.appendChild(inputEl);
      }

      var foot = document.createElement('div');
      foot.className = 'ache-dlg-foot';

      function cleanup(val) {
        document.removeEventListener('keydown', onKey);
        if (bd.parentNode) bd.parentNode.removeChild(bd);
        resolve(val);
      }

      function onKey(ev) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          cleanup(opts.type === 'prompt' ? null : false);
        } else if (ev.key === 'Enter' && opts.type !== 'alert') {
          ev.preventDefault();
          cleanup(opts.type === 'prompt' ? (inputEl ? inputEl.value : '') : true);
        }
      }

      if (opts.type !== 'alert') {
        var btnCancel = document.createElement('button');
        btnCancel.type = 'button';
        btnCancel.className = 'ache-dlg-btn cancel';
        btnCancel.textContent = opts.cancelText || 'Cancelar';
        btnCancel.onclick = function () { cleanup(opts.type === 'prompt' ? null : false); };
        foot.appendChild(btnCancel);
      }

      var btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = 'ache-dlg-btn ' + (opts.danger ? 'danger' : 'confirm');
      btnOk.textContent = opts.confirmText || 'Aceptar';
      btnOk.onclick = function () {
        cleanup(opts.type === 'prompt' ? (inputEl ? inputEl.value : '') : true);
      };
      foot.appendChild(btnOk);

      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(foot);
      bd.appendChild(card);
      document.body.appendChild(bd);
      document.addEventListener('keydown', onKey);

      setTimeout(function () {
        if (inputEl) inputEl.focus();
        else btnOk.focus();
      }, 20);
    });
  }

  global.acheAlert = function (message, title) {
    return showCustomDialog({ type: 'alert', title: title || 'Aviso', message: message });
  };

  global.acheConfirm = function (message, opts) {
    opts = opts || {};
    return showCustomDialog({
      type: 'confirm',
      title: opts.title || 'Confirmar acción',
      message: message,
      confirmText: opts.confirmText || 'Confirmar',
      cancelText: opts.cancelText || 'Cancelar',
      danger: !!opts.danger
    });
  };

  global.achePrompt = function (message, defaultValue, title) {
    return showCustomDialog({
      type: 'prompt',
      title: title || 'Capturar dato',
      message: message,
      defaultValue: defaultValue
    });
  };

  function normFieldKey(name) {
    return String(name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  /**
   * Rellena cualquier plantilla PDF de aseguradora (AcroForm inteligente o página anexa oficial)
   */
  async function fillUniversalInsurerPdf(data, tplBytes, asegObj) {
    if (typeof PDFLib === 'undefined') {
      throw new Error('Librería PDFLib no cargada');
    }
    var PDFDocument = PDFLib.PDFDocument;
    var StandardFonts = PDFLib.StandardFonts;
    var rgb = PDFLib.rgb;

    var pdfDoc = await PDFDocument.load(tplBytes);
    var form = null;
    var fields = [];
    try {
      form = pdfDoc.getForm();
      fields = form.getFields() || [];
    } catch (e) {
      fields = [];
    }

    var pac = (data && data.paciente) || {};
    var med = (data && data.medico) || {};
    var aseg = (data && data.aseguradora) || {};
    var clin = (data && data.clinica) || {};
    var sv = clin.signos_vitales || {};

    var nombreCompleto = String(pac.nombre || '').trim();
    var apPat = String(pac.apellido_paterno || '').trim();
    var apMat = String(pac.apellido_materno || '').trim();
    var nombres = String(pac.nombres || '').trim();
    if (!apPat && nombreCompleto && typeof global.splitNameJS === 'function') {
      var sp = global.splitNameJS(nombreCompleto);
      apPat = sp[0] || '';
      apMat = sp[1] || '';
      nombres = sp[2] || nombreCompleto;
    }
    var apellidos = [apPat, apMat].filter(Boolean).join(' ').trim();
    var edad = String(pac.edad || '').trim();
    var sexo = String(pac.genero || pac.sexo || '').trim();
    var tel = String(pac.telefono || '').trim();
    var dir = String(pac.direccion || '').trim();
    var correo = String(pac.correo || '').trim();

    var dx = String(clin.diagnosticos || clin.dx || '').trim();
    var cie = String(aseg.cie10 || '').trim();
    if (!cie && dx) {
      var mCie = dx.match(/([A-Z]\d{2}(?:\.\d+)?)/i);
      if (mCie) cie = mCie[1].toUpperCase();
    }
    var motivo = String(clin.motivo || aseg.causa_atencion || '').trim();
    var padecimiento = String(clin.padecimiento || motivo || '').trim();
    var plan = String(clin.plan || '').trim();
    var estudios = String(clin.estudios || '').trim();
    var ef = String(clin.exploracion || clin.habitus || '').trim();
    var app = String(clin.app || 'Negados').trim();
    var apnp = String(clin.apnp || 'Negados').trim();
    var ahf = String(clin.ahf || 'Negados').trim();

    var hospitalName = (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function' && global.AcheInstituciones.getActive()?.name) || 'MediSwift Clinical Platform';
    var hospitalAddr = (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function' && global.AcheInstituciones.getActive()?.address) || '';
    var medNombre = String(med.nombre || 'Médico Tratante').trim();
    var medCedula = String(med.cedula || '').trim();
    var medEsp = String(med.especialidad || 'Médico General').trim();
    var fechaHoy = new Date().toLocaleDateString('es-MX');

    var filledCount = 0;

    if (fields.length > 0 && form) {
      for (var i = 0; i < fields.length; i++) {
        var f = fields[i];
        var rawName = f.getName ? f.getName() : '';
        var k = normFieldKey(rawName);
        if (!k) continue;

        var valToSet = null;
        if (k.indexOf('apellidopaterno') >= 0) valToSet = apPat;
        else if (k.indexOf('apellidomaterno') >= 0) valToSet = apMat;
        else if (k.indexOf('apellidos') >= 0 && k.indexOf('medico') < 0) valToSet = apellidos || apPat;
        else if ((k.indexOf('nombre') >= 0 && k.indexOf('paciente') >= 0) || k === 'paciente' || k === 'asegurado' || k === 'nombreasegurado') {
          valToSet = apellidos && fields.some(function (x) { return normFieldKey(x.getName()).indexOf('apellido') >= 0; }) ? (nombres || nombreCompleto) : nombreCompleto;
        } else if (k.indexOf('nombre') >= 0 && k.indexOf('medico') >= 0 || k.indexOf('medicotratante') >= 0 || k === 'medico') {
          valToSet = medNombre;
        } else if (k.indexOf('hospital') >= 0 || k.indexOf('institucion') >= 0 || k.indexOf('clinica') >= 0) {
          valToSet = hospitalName;
        } else if (k === 'edad' || k.indexOf('edad') >= 0) {
          valToSet = edad;
        } else if (k === 'sexo' || k === 'genero') {
          valToSet = sexo ? sexo.charAt(0).toUpperCase() : '';
        } else if (k.indexOf('poliza') >= 0) {
          valToSet = String(aseg.poliza || '');
        } else if (k.indexOf('siniestro') >= 0) {
          valToSet = String(aseg.siniestro || '');
        } else if (k.indexOf('reporte') >= 0 || k.indexOf('folio') >= 0) {
          valToSet = String(aseg.reporte || '');
        } else if (k.indexOf('cie10') >= 0 || k === 'cie') {
          valToSet = cie;
        } else if (k.indexOf('diagnostico') >= 0 || k === 'dx') {
          valToSet = dx;
        } else if (k.indexOf('padecimiento') >= 0 || k.indexOf('sintoma') >= 0 || k.indexOf('cuadroclinico') >= 0) {
          valToSet = padecimiento;
        } else if (k.indexOf('motivo') >= 0 || k.indexOf('causa') >= 0) {
          valToSet = motivo || padecimiento;
        } else if (k.indexOf('tratamiento') >= 0 || k.indexOf('plan') >= 0 || k.indexOf('manejo') >= 0) {
          valToSet = plan;
        } else if (k.indexOf('estudio') >= 0 || k.indexOf('laboratorio') >= 0 || k.indexOf('gabinete') >= 0) {
          valToSet = estudios;
        } else if (k.indexOf('exploracion') >= 0 || k.indexOf('hallazgo') >= 0) {
          valToSet = ef;
        } else if (k.indexOf('patologico') >= 0 && k.indexOf('no') < 0) {
          valToSet = app;
        } else if (k.indexOf('nopatologico') >= 0) {
          valToSet = apnp;
        } else if (k.indexOf('heredo') >= 0 || k === 'ahf') {
          valToSet = ahf;
        } else if (k.indexOf('cedula') >= 0 || k.indexOf('codigoprofesional') >= 0) {
          valToSet = medCedula;
        } else if (k.indexOf('especialidad') >= 0) {
          valToSet = medEsp;
        } else if (k.indexOf('telefono') >= 0 || k === 'tel') {
          valToSet = tel || String(med.telefono || '');
        } else if (k.indexOf('direccion') >= 0 || k.indexOf('domicilio') >= 0) {
          valToSet = dir || hospitalAddr;
        } else if (k.indexOf('correo') >= 0 || k.indexOf('email') >= 0) {
          valToSet = correo || String(med.email || '');
        } else if (k === 'ta' || k === 'pa' || k.indexOf('presionarterial') >= 0) {
          valToSet = String(sv.pa || '');
        } else if (k === 'fc' || k.indexOf('frecuenciacardiaca') >= 0) {
          valToSet = String(sv.fc || '');
        } else if (k === 'fr' || k.indexOf('frecuenciarespiratoria') >= 0) {
          valToSet = String(sv.fr || '');
        } else if (k === 'temp' || k.indexOf('temperatura') >= 0) {
          valToSet = String(sv.temp || '');
        } else if (k === 'peso') {
          valToSet = String(sv.peso || '');
        } else if (k === 'talla' || k === 'estatura') {
          valToSet = String(sv.talla || '');
        } else if (k.indexOf('fecha') >= 0 || k.indexOf('lugaryfecha') >= 0) {
          valToSet = fechaHoy;
        } else if (k.indexOf('firma') >= 0) {
          valToSet = medNombre;
        }

        if (valToSet != null && String(valToSet).trim() !== '') {
          try {
            if (typeof f.setText === 'function') {
              f.setText(String(valToSet));
              filledCount++;
            } else if (typeof global.setField === 'function') {
              await global.setField(form, rawName, String(valToSet));
              filledCount++;
            }
          } catch (eField) {}
        }
      }

      try {
        if (typeof form.updateFieldAppearances === 'function') form.updateFieldAppearances();
      } catch (eApp) {}
    }

    // Si la plantilla PDF es plana (0 campos AcroForm rellenados), anexar hoja oficial de Informe Médico
    if (filledCount === 0) {
      var page = pdfDoc.addPage([612, 792]);
      var fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      var fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
      var brandBlue = rgb(31 / 255, 78 / 255, 121 / 255);
      var dark = rgb(15 / 255, 23 / 255, 42 / 255);
      var muted = rgb(100 / 255, 116 / 255, 139 / 255);

      var asegTitle = (asegObj && (asegObj.nombre || asegObj.alias)) || aseg.nombre || 'ASEGURADORA';
      page.drawRectangle({ x: 36, y: 726, width: 540, height: 34, color: brandBlue });
      page.drawText(('INFORME MÉDICO · ' + String(asegTitle).toUpperCase()).slice(0, 62), {
        x: 48, y: 738, size: 12, font: fontBold, color: rgb(1, 1, 1)
      });
      page.drawText(String(hospitalName).slice(0, 70), {
        x: 36, y: 710, size: 9.5, font: fontBold, color: brandBlue
      });
      page.drawText('Fecha de emisión: ' + fechaHoy, {
        x: 420, y: 710, size: 9, font: fontReg, color: muted
      });

      var y = 684;
      function drawRow(label, value) {
        if (y < 70) return;
        page.drawText(String(label) + ':', { x: 36, y: y, size: 9.5, font: fontBold, color: brandBlue });
        var cleanVal = String(value || '—').replace(/\s+/g, ' ').trim();
        var chunks = cleanVal.match(/.{1,82}(\s|$)/g) || [cleanVal];
        for (var c = 0; c < Math.min(chunks.length, 4); c++) {
          page.drawText(chunks[c].trim(), { x: 165, y: y - (c * 13), size: 9.5, font: fontReg, color: dark });
        }
        y -= Math.max(18, Math.min(chunks.length, 4) * 13 + 6);
      }

      drawRow('Paciente', nombreCompleto || '—');
      drawRow('Edad / Sexo', [edad, sexo].filter(Boolean).join(' · ') || '—');
      drawRow('Póliza / Siniestro', [aseg.poliza ? ('Póliza: ' + aseg.poliza) : '', aseg.siniestro ? ('Siniestro: ' + aseg.siniestro) : ''].filter(Boolean).join(' · ') || '—');
      drawRow('Signos Vitales', [
        sv.pa ? ('TA ' + sv.pa) : '',
        sv.fc ? ('FC ' + sv.fc) : '',
        sv.temp ? ('Temp ' + sv.temp) : '',
        sv.peso ? ('Peso ' + sv.peso) : '',
        sv.talla ? ('Talla ' + sv.talla) : ''
      ].filter(Boolean).join(' · ') || '—');
      drawRow('Motivo de Atención', motivo || '—');
      drawRow('Padecimiento Actual', padecimiento || '—');
      drawRow('Antecedentes Relevantes', app || 'Negados');
      drawRow('Exploración Física', ef || 'Sin alteraciones');
      drawRow('Diagnóstico y CIE-10', [dx, cie ? ('(' + cie + ')') : ''].filter(Boolean).join(' ') || '—');
      drawRow('Estudios Realizados', estudios || '—');
      drawRow('Plan y Tratamiento', plan || '—');
      drawRow('Médico Tratante', [medNombre, medEsp, medCedula ? ('Céd. ' + medCedula) : ''].filter(Boolean).join(' · '));
    }

    return await pdfDoc.save({ updateFieldAppearances: true });
  }

  global.fillUniversalInsurerPdf = fillUniversalInsurerPdf;
})(typeof window !== 'undefined' ? window : globalThis);
