import React, { useState, useEffect } from 'react';
import type { Theme } from '../../types';
import { tenantService } from '../../services/tenantService';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';
import {
  getHospitalPrintConfig,
  saveHospitalPrintConfig,
  getDefaultPrintConfigForTenant,
  subscribeHospitalPrintConfig,
  buildConfigurableHeaderHtml,
  buildConfigurableFooterHtml,
  resolveActivePrintBranding,
  type HospitalPrintConfig,
  type PrintHeaderLayout,
  type PrintPaperMargin,
} from '../../types/printConfig';
import {
  Printer,
  Sparkles,
  Building2,
  Palette,
  Upload,
  Download,
  Check,
  RotateCcw,
  FileText,
  FlaskConical,
  Activity,
  Pill,
  Shield,
} from '../../constants/icons';
import { Clipboard, HelpCircle } from 'lucide-react';
import { cleanImageSource, pasteImageOrUrlFromClipboard } from '../../utils/imageInputHelper';

interface Props {
  theme: Theme;
  onNotify?: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

type PreviewDocType = 'receta' | 'laboratorio' | 'imagenologia' | 'nota_evolucion';

const PRESET_ACCENT_COLORS = [
  { name: 'Navy MediSwift', hex: '#0B2F64' },
  { name: 'Azul Zafiro', hex: '#0284c7' },
  { name: 'Lima Corporativo', hex: '#8AC30E' },
  { name: 'Océano Quirúrgico', hex: '#0f4c81' },
  { name: 'Esmeralda Vital', hex: '#064e3b' },
  { name: 'Borgoña Ejecutivo', hex: '#541220' },
  { name: 'Pizarra Oscura', hex: '#1e293b' },
  { name: 'Violeta Clínico', hex: '#4c1d95' },
];

export function HospitalPrintFormatDesigner({ theme, onNotify }: Props) {
  const [activeTenantId, setActiveTenantId] = useState(() => tenantService.getActiveTenant().id);
  const [config, setConfig] = useState<HospitalPrintConfig>(() => getHospitalPrintConfig(activeTenantId));
  const [previewDoc, setPreviewDoc] = useState<PreviewDocType>('receta');
  const [designerTab, setDesignerTab] = useState<'membrete' | 'digitalizador' | 'avanzado'>('membrete');
  const [clientSampleImage, setClientSampleImage] = useState<string | null>(null);

  useEffect(() => {
    const loaded = getHospitalPrintConfig(activeTenantId);
    setConfig(loaded);
    const unsub = subscribeHospitalPrintConfig(activeTenantId, (remoteCfg) => {
      setConfig(remoteCfg);
    });
    return () => unsub();
  }, [activeTenantId]);

  useEffect(() => {
    const onTenantChange = () => {
      const nextId = tenantService.getActiveTenant().id;
      setActiveTenantId(nextId);
    };
    window.addEventListener('mediswift_tenant_changed', onTenantChange);
    return () => window.removeEventListener('mediswift_tenant_changed', onTenantChange);
  }, []);

  const patch = (partial: Partial<HospitalPrintConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  };

  const handleSave = () => {
    saveHospitalPrintConfig(activeTenantId, config);

    // Sincronizar congruencia con la ficha de la institución / tenant correspondiente
    try {
      const targetTenant = tenantService.getRegistry().find((t) => t.id === activeTenantId);
      if (targetTenant) {
        tenantService.saveTenant({
          ...targetTenant,
          name: config.institutionName?.trim() || targetTenant.name,
          tagline: config.subtitle?.trim() ?? targetTenant.tagline,
          address: config.address?.trim() ?? targetTenant.address,
          phone: config.phone?.trim() ?? targetTenant.phone,
          clues: config.clues?.trim() ?? targetTenant.clues,
          logoUrl: config.logoUrl || targetTenant.logoUrl,
        });
      }
      clinicalInstitutionService.saveInstitution({
        id: activeTenantId === 'mediswift-flagship' ? 'mediswift-general' : activeTenantId,
        name: config.institutionName?.trim() || 'Institución Médica',
        logoUrl: config.logoUrl || '',
        address: config.address?.trim() ?? '',
        phone: config.phone?.trim() ?? '',
        tagline: config.subtitle?.trim() ?? '',
        primaryColor: config.accentColor,
      });
      clinicalInstitutionService.saveFormatSettings(
        { logoHeight: config.logoHeightPx || 64 },
        activeTenantId,
      );
    } catch (err) {
      console.warn('Error sincronizando institución desde Diseñador de Impresión:', err);
    }

    onNotify?.('Diseño de formatos de impresión guardado en caché local y en la nube para esta clínica.', 'success');
  };

  const handlePrintTestSheet = () => {
    saveHospitalPrintConfig(activeTenantId, config);
    const b = {
      ...resolveActivePrintBranding(activeTenantId),
      cfg: config,
      name: config.institutionName || 'MediSwift Clinical Platform',
      subtitle: config.subtitle || '',
      address: config.address || '',
      phone: config.phone || '',
      clues: config.clues || '',
      sanitaryRegistry: config.sanitaryRegistry || '',
      logoUrl: config.logoUrl || '',
      logoHeightPx: config.logoHeightPx || 64,
      showLogo: config.showLogo !== false,
      accentColor: config.accentColor || '#0B2F64',
      headerLayout: config.headerLayout || 'modern',
      paperMargin: config.paperMargin || 'normal',
      isPreprinted: config.paperMargin === 'preprinted',
      isCompact: config.paperMargin === 'compact',
      topMarginMm: Number(config.topMarginMm) || 0,
      footerLegalText: config.footerLegalText || '',
      showDigitalSeal: Boolean(config.showDigitalSeal),
      showValidationQr: Boolean(config.showValidationQr),
      showWatermark: Boolean(config.showWatermark),
      watermarkText: config.watermarkText || config.institutionName || 'CONFIDENCIAL',
    };

    const docTitles: Record<PreviewDocType, { title: string; sub: string; body: string }> = {
      receta: {
        title: 'Receta Médica Institucional',
        sub: 'Prescripción Farmacológica Ambulatoria',
        body: `
          <div style="border-left:4px solid ${b.accentColor};background:#f8fafc;padding:10px 14px;border-radius:6px;margin-bottom:10px;">
            <div style="font-weight:800;font-size:10.5pt;color:#0f172a;">1. Paracetamol 500 mg Tabletas</div>
            <div style="font-size:9.5pt;color:#334155;margin-top:2px;">Tomar 1 tableta vía oral cada 8 horas por 5 días en caso de dolor o fiebre.</div>
          </div>
          <div style="border-left:4px solid ${b.accentColor};background:#f8fafc;padding:10px 14px;border-radius:6px;">
            <div style="font-weight:800;font-size:10.5pt;color:#0f172a;">2. Amoxicilina / Ácido Clavulánico 875/125 mg</div>
            <div style="font-size:9.5pt;color:#334155;margin-top:2px;">Tomar 1 tableta vía oral cada 12 horas por 7 días junto con los alimentos.</div>
          </div>
        `,
      },
      laboratorio: {
        title: 'Reporte de Laboratorio Clínico',
        sub: 'Química Sanguínea y Biometría Hemática',
        body: `
          <table style="width:100%;border-collapse:collapse;font-size:9.5pt;">
            <thead>
              <tr style="background:${b.accentColor};color:#fff;">
                <th style="padding:6px 8px;text-align:left;">Parámetro Analítico</th>
                <th style="padding:6px 8px;text-align:right;">Resultado</th>
                <th style="padding:6px 8px;text-align:left;">Referencia</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:6px 8px;">Glucosa sérica en ayuno</td><td style="padding:6px 8px;text-align:right;font-weight:700;">96 mg/dL</td><td style="padding:6px 8px;color:#64748b;">70 - 100 mg/dL</td></tr>
              <tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:6px 8px;">Hemoglobina</td><td style="padding:6px 8px;text-align:right;font-weight:700;">14.8 g/dL</td><td style="padding:6px 8px;color:#64748b;">13.5 - 17.5 g/dL</td></tr>
              <tr><td style="padding:6px 8px;">Leucocitos totales</td><td style="padding:6px 8px;text-align:right;font-weight:700;color:#dc2626;">12,400 /mcL</td><td style="padding:6px 8px;color:#64748b;">4,500 - 11,000 /mcL</td></tr>
            </tbody>
          </table>
        `,
      },
      imagenologia: {
        title: 'Interpretación de Imagenología',
        sub: 'Telerradiografía de Tórax PA',
        body: `
          <div style="font-size:9.5pt;line-height:1.5;color:#1e293b;">
            <p style="margin:0 0 8px;"><strong>Técnica:</strong> Proyección posteroanterior en bipedestación con técnica digital de alto kilovoltaje.</p>
            <p style="margin:0 0 10px;"><strong>Hallazgos Radiológicos:</strong> Campos pulmonares adecuadamente expandidos, sin evidencia de lesiones pleuropulmonares activas. Ángulos costofrénicos y cardiofrénicos libres. Índice cardiotorácico conservado.</p>
            <div style="padding:8px 12px;border-radius:6px;background:#f8fafc;border:1px solid ${b.accentColor};font-weight:800;color:${b.accentColor};">
              CONCLUSIÓN DIAGNÓSTICA: Estudio radiológico de tórax dentro de límites normales.
            </div>
          </div>
        `,
      },
      nota_evolucion: {
        title: 'Nota de Evolución Médica',
        sub: 'Seguimiento Clínico Hospitalario',
        body: `
          <div style="font-size:9.5pt;line-height:1.55;color:#1e293b;">
            <p style="margin:0 0 8px;"><strong>Subjetivo:</strong> Paciente masculino de 45 años en su 2.º día de estancia. Refiere mejoría clínica, tolerando la vía oral adecuadamente, sin dolor ni disnea.</p>
            <p style="margin:0 0 8px;"><strong>Objetivo:</strong> TA 120/80 mmHg · FC 74 lpm · FR 16 rpm · Temp 36.6 °C · SpO2 98%. Consciente, orientado, hidratado, cardiopulmonar sin compromiso.</p>
            <p style="margin:0;"><strong>Análisis y Plan:</strong> Evolución favorable. Se continúa manejo médico establecido y vigilancia por turno.</p>
          </div>
        `,
      },
    };

    const currentDoc = docTitles[previewDoc];
    const headerHtml = buildConfigurableHeaderHtml({
      title: currentDoc.title,
      subtitle: currentDoc.sub,
      folio: 'PRUEBA-001',
      dateStr: new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }),
      branding: b,
    });
    const footerHtml = buildConfigurableFooterHtml({
      stampSeed: `TEST-${activeTenantId.toUpperCase()}`,
      branding: b,
    });

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Hoja de Prueba - ${b.name}</title>
  <style>
    @page { size: letter portrait; margin: ${b.isCompact ? '8mm 10mm' : '12mm 14mm'}; }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #fff; }
    .patient-box { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; font-size: 8.5pt; }
    .patient-box span.lbl { display: block; font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #64748b; }
    .patient-box span.val { font-weight: 700; color: #0f172a; }
    .sig-area { margin-top: 36px; text-align: center; }
    .sig-line { width: 240px; margin: 0 auto 4px; border-top: 1.5px solid #0f172a; padding-top: 4px; font-size: 9pt; font-weight: 800; }
    .sig-sub { font-size: 7.5pt; color: #64748b; }
  </style>
</head>
<body>
  ${headerHtml}
  <div class="patient-box">
    <div><span class="lbl">Paciente</span><span class="val">JUAN PÉREZ HERNÁNDEZ (PRUEBA)</span></div>
    <div><span class="lbl">Edad / Sexo</span><span class="val">45 Años · Masculino</span></div>
    <div><span class="lbl">Expediente</span><span class="val">EXP-2026-089</span></div>
    <div><span class="lbl">Servicio</span><span class="val">Medicina Interna</span></div>
  </div>
  <div style="min-height: 220px;">
    ${currentDoc.body}
  </div>
  <div class="sig-area">
    <div class="sig-line">Nombre del Médico</div>
    <div class="sig-sub">Céd. Prof. 8493021 · Firma Autógrafa / Electrónica</div>
  </div>
  ${footerHtml}
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=780');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      onNotify?.('Permita las ventanas emergentes para visualizar la hoja de prueba.', 'warning');
    }
  };

  const handleReset = () => {
    const def = getDefaultPrintConfigForTenant(activeTenantId);
    setConfig(def);
    saveHospitalPrintConfig(activeTenantId, def);
    onNotify?.('Configuración de impresión restaurada a los valores predeterminados.', 'warning');
  };

  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(config, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `formato_impresion_${activeTenantId}.json`);
    dlAnchor.click();
    dlAnchor.remove();
    onNotify?.('Plantilla de diseño exportada en formato JSON.', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (imported && typeof imported === 'object') {
          const merged: HospitalPrintConfig = {
            ...config,
            ...imported,
            tenantId: activeTenantId,
          };
          setConfig(merged);
          saveHospitalPrintConfig(activeTenantId, merged);
          onNotify?.('Diseño importado y aplicado correctamente al hospital.', 'success');
        }
      } catch (err) {
        onNotify?.('El archivo seleccionado no tiene un formato JSON válido de impresión.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handlePasteLogo = async () => {
    const res = await pasteImageOrUrlFromClipboard();
    if (res && res.value) {
      patch({ logoUrl: res.value });
      onNotify?.('Logotipo pegado desde el portapapeles.', 'success');
    } else {
      onNotify?.('No se detectó ninguna imagen en el portapapeles.', 'warning');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const b64 = event.target?.result as string;
      patch({ logoUrl: b64 });
      onNotify?.('Logotipo cargado exitosamente.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleClientSampleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const b64 = event.target?.result as string;
      setClientSampleImage(b64);
      onNotify?.('Formato físico del cliente cargado para digitalización comparativa.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const tenants = tenantService.getRegistry();
  const originLocked = isOriginLockedToSingleTenant();
  const activeTenantObj = tenants.find((t) => t.id === activeTenantId) || tenantService.getActiveTenant();

  return (
    <div className="space-y-6">
      {/* Cabecera del Diseñador */}
      <div className={`p-4 md:p-5 rounded-3xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${theme.panel}`}>
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#0B2F64] text-white">
            <Printer className="w-6 h-6 text-cyan-300" />
          </div>
          <div>
            <h2 className={`text-lg font-black tracking-tight ${theme.text}`}>
              Diseñador de Formatos de Impresión
            </h2>
            <p className={`text-xs ${theme.muted}`}>
              Personalice membretes, colores y adapte formatos físicos de clientes para cada hospital.
            </p>
          </div>
        </div>

        {/* Selector de Hospital / Tenant (bloqueado en URLs exclusivas) */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <Building2 className="w-4 h-4 text-slate-500 ml-1.5" />
            {originLocked ? (
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 pr-2">
                {activeTenantObj.name || activeTenantId}
              </span>
            ) : (
              <select
                value={activeTenantId}
                onChange={(e) => setActiveTenantId(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer pr-2"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="dark:bg-slate-800">
                    {t.name || 'MediSwift Clinical Platform'}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            onClick={handlePrintTestSheet}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#0B2F64] dark:text-cyan-400" />
            <span>Imprimir Prueba</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-[#0B2F64] dark:bg-sky-600 hover:bg-blue-800 dark:hover:bg-sky-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Guardar Formato</span>
          </button>
        </div>
      </div>

      {/* Grid Principal: Panel de Herramientas (Izquierda) + Simulador de Hoja Blanca (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA: Herramientas de Edición y Digitalización (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Navegación de Subpestañas del Diseñador */}
          <div className={`p-1.5 rounded-2xl border flex gap-1 ${theme.panelAlt} ${theme.border}`}>
            <button
              type="button"
              onClick={() => setDesignerTab('membrete')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                designerTab === 'membrete'
                  ? 'bg-[#0B2F64] dark:bg-sky-600 text-white shadow-xs'
                  : `${theme.muted} hover:${theme.text} hover:bg-slate-200 dark:hover:bg-slate-700`
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Membrete & Estilo</span>
            </button>

            <button
              type="button"
              onClick={() => setDesignerTab('digitalizador')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                designerTab === 'digitalizador'
                  ? 'bg-[#0B2F64] dark:bg-sky-600 text-white shadow-xs'
                  : `${theme.muted} hover:${theme.text} hover:bg-slate-200 dark:hover:bg-slate-700`
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-300" />
              <span>Digitalizador de Clientes</span>
            </button>

            <button
              type="button"
              onClick={() => setDesignerTab('avanzado')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                designerTab === 'avanzado'
                  ? 'bg-[#0B2F64] dark:bg-sky-600 text-white shadow-xs'
                  : `${theme.muted} hover:${theme.text} hover:bg-slate-200 dark:hover:bg-slate-700`
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Pie de Página</span>
            </button>
          </div>

          {/* TAB 1: MEMBRETE Y ESTILO */}
          {designerTab === 'membrete' && (
            <div className={`p-5 rounded-3xl border shadow-sm space-y-4 ${theme.panel}`}>
              <h3 className={`text-sm font-black uppercase text-[#0B2F64] dark:text-cyan-400 flex items-center gap-2`}>
                <Palette className="w-4 h-4" />
                Estilo Visual del Membrete
              </h3>

              {/* Selector de Disposición del Encabezado */}
              <div>
                <label className={`block text-xs font-bold mb-2 ${theme.text}`}>
                  Disposición del Encabezado
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {[
                    { id: 'modern', label: 'Moderno Clínico', desc: 'Logo izq. + datos a la der.' },
                    { id: 'centered', label: 'Centrado Formal', desc: 'Logo superior centrado' },
                    { id: 'classic', label: 'Ejecutivo 2 Columnas', desc: 'Simétrico con datos fiscales' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => patch({ headerLayout: item.id as PrintHeaderLayout })}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        config.headerLayout === item.id
                          ? 'border-[#0B2F64] dark:border-cyan-400 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-black ring-2 ring-[#0B2F64]/20'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                      }`}
                    >
                      <div className="font-bold">{item.label}</div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selector de Color de Acento Institucional */}
              <div>
                <label className={`block text-xs font-bold mb-2 ${theme.text}`}>
                  Color de Acento para Impresión
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_ACCENT_COLORS.map((col) => (
                    <button
                      key={col.hex}
                      type="button"
                      onClick={() => patch({ accentColor: col.hex })}
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center transition cursor-pointer shadow-xs ${
                        config.accentColor.toLowerCase() === col.hex.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-[#0B2F64] scale-110'
                          : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.hex }}
                      title={col.name}
                    >
                      {config.accentColor.toLowerCase() === col.hex.toLowerCase() && (
                        <Check className="w-4 h-4 text-white drop-shadow-md" />
                      )}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 ml-2">
                    <input
                      type="color"
                      value={config.accentColor}
                      onChange={(e) => patch({ accentColor: e.target.value })}
                      className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300"
                    />
                    <input
                      type="text"
                      value={config.accentColor}
                      onChange={(e) => patch({ accentColor: e.target.value })}
                      className="w-20 p-1.5 text-xs font-mono font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Datos del Hospital en Membrete */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2">
                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Nombre / Razón Social</label>
                  <input
                    type="text"
                    value={config.institutionName}
                    onChange={(e) => patch({ institutionName: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Subtítulo / Especialidades</label>
                  <input
                    type="text"
                    value={config.subtitle}
                    onChange={(e) => patch({ subtitle: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Dirección Física Completa</label>
                  <input
                    type="text"
                    value={config.address}
                    onChange={(e) => patch({ address: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Teléfono y Conmutador</label>
                  <input
                    type="text"
                    value={config.phone}
                    onChange={(e) => patch({ phone: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Código CLUES Oficial</label>
                  <input
                    type="text"
                    value={config.clues}
                    onChange={(e) => patch({ clues: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                  />
                </div>

                <div>
                  <label className={`block font-bold mb-1 ${theme.text}`}>Registro Sanitario / OID</label>
                  <input
                    type="text"
                    value={config.sanitaryRegistry || ''}
                    onChange={(e) => patch({ sanitaryRegistry: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  />
                </div>
              </div>

              {/* Logotipo de Impresión */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <label className={`text-xs font-bold ${theme.text}`}>
                    Logotipo Institucional para Membrete
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showLogo}
                      onChange={(e) => patch({ showLogo: e.target.checked })}
                      className="rounded"
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Mostrar Logo en Hoja</span>
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  {config.logoUrl ? (
                    <div className="w-20 h-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
                      <img src={cleanImageSource(config.logoUrl)} alt="Logo" className="max-h-full max-w-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-20 h-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                      Sin logo
                    </div>
                  )}

                  <div className="flex-1 space-y-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handlePasteLogo}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clipboard className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                        <span>Pegar Logo</span>
                      </button>

                      <label className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>Subir Archivo</span>
                        <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                      </label>
                    </div>
                    <p className="text-[10px] text-slate-600 dark:text-slate-300">
                      Se integra directamente en el encabezado del documento respetando la transparencia de la imagen.
                    </p>
                  </div>
                </div>

                {/* Control de tamaño del logotipo institucional en documentos finales */}
                <div className="mt-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold ${theme.text}`}>
                      Tamaño del logotipo en documentos al imprimir
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-blue-700 dark:text-cyan-400 bg-blue-100 dark:bg-blue-950 px-2 py-0.5 rounded">
                        {config.logoHeightPx || 64} px
                      </span>
                      <button
                        type="button"
                        onClick={() => patch({ logoHeightPx: 64 })}
                        className="px-2 py-0.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        Restablecer
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={28}
                    max={160}
                    step={2}
                    value={config.logoHeightPx || 64}
                    onChange={(e) => patch({ logoHeightPx: parseInt(e.target.value, 10) })}
                    className="w-full accent-[var(--ms-primary-ink)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                    <span>28 px (Compacto)</span>
                    <span>64 px (Estándar)</span>
                    <span>160 px (Destacado)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PAPELERÍA PREIMPRESA Y PLANTILLA */}
          {designerTab === 'digitalizador' && (
            <div className={`p-5 rounded-3xl border shadow-sm space-y-5 ${theme.panel}`}>
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className={`text-sm font-black uppercase ${theme.text}`}>
                    Papelería preimpresa y respaldo de plantilla
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Configuración de margen superior para hojas preimpresas y exportación JSON.
                  </p>
                </div>
              </div>

              {/* Selector de Modalidad de Papel */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <label className={`block text-xs font-bold ${theme.text}`}>
                  Modalidad de Impresión en Papel
                </label>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => patch({ paperMargin: 'normal', topMarginMm: 0 })}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      config.paperMargin === 'normal'
                        ? 'border-[#0B2F64] dark:border-cyan-400 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-bold ring-2 ring-[#0B2F64]/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <div className="font-bold">Formato Estructurado Completo</div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">MediSwift imprime membrete, logo y texto completo.</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => patch({ paperMargin: 'preprinted', topMarginMm: Math.max(config.topMarginMm, 35) })}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      config.paperMargin === 'preprinted'
                        ? 'border-[#0B2F64] dark:border-cyan-400 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-bold ring-2 ring-[#0B2F64]/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <div className="font-bold">Papel Pre-impreso Físico</div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">Respeta el membrete físico del hospital sin duplicarlo.</div>
                  </button>
                </div>

                {config.paperMargin === 'preprinted' && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Margen superior reservado para el membrete físico:
                      </span>
                      <span className="font-mono font-black text-blue-700 dark:text-cyan-400 bg-blue-100 dark:bg-blue-950 px-2 py-0.5 rounded">
                        {config.topMarginMm} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={80}
                      step={1}
                      value={config.topMarginMm}
                      onChange={(e) => patch({ topMarginMm: Number(e.target.value) })}
                      className="w-full accent-[var(--ms-primary-ink)] cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-600 dark:text-slate-300">
                      Altura reservada del membrete físico (30–45 mm habituales).
                    </p>
                  </div>
                )}
              </div>

              {/* Carga de Imagen de Referencia de Formato del Cliente */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Referencia Visual del Formato Físico (Opcional)
                  </span>
                  {clientSampleImage && (
                    <button
                      type="button"
                      onClick={() => setClientSampleImage(null)}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      Quitar Imagen
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <label className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold border border-slate-300 dark:border-slate-600 flex items-center gap-1.5 cursor-pointer shadow-xs">
                    <Upload className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span>Cargar formato de referencia</span>
                    <input type="file" accept="image/*" onChange={handleClientSampleUpload} className="hidden" />
                  </label>
                </div>
                {clientSampleImage && (
                  <div className="mt-2 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 max-h-48 overflow-hidden flex items-center justify-center">
                    <img src={clientSampleImage} alt="Referencia cliente" className="max-h-44 object-contain rounded" />
                  </div>
                )}
              </div>

              {/* Botones de Importar / Exportar JSON de Diseño */}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Descargar Plantilla JSON</span>
                </button>

                <label className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Cargar Plantilla JSON</span>
                  <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: NORMATIVA Y PIE DE PÁGINA */}
          {designerTab === 'avanzado' && (
            <div className={`p-5 rounded-3xl border shadow-sm space-y-4 ${theme.panel}`}>
              <h3 className={`text-sm font-black uppercase text-[#0B2F64] dark:text-cyan-400 flex items-center gap-2`}>
                <Shield className="w-4 h-4" />
                Pie de Página y Firmas
              </h3>

              <div>
                <label className={`block text-xs font-bold mb-1 ${theme.text}`}>
                  Cláusula Legal y Confidencialidad al Calce
                </label>
                <textarea
                  rows={3}
                  value={config.footerLegalText}
                  onChange={(e) => patch({ footerLegalText: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showDigitalSeal}
                    onChange={(e) => patch({ showDigitalSeal: e.target.checked })}
                    className="rounded"
                  />
                  <div>
                    <span className="font-bold block text-slate-800 dark:text-slate-200">Sello Digital Hospitalario</span>
                    <span className="text-[10px] text-slate-600 dark:text-slate-300">Muestra la firma electrónica y cédula al pie</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showValidationQr}
                    onChange={(e) => patch({ showValidationQr: e.target.checked })}
                    className="rounded"
                  />
                  <div>
                    <span className="font-bold block text-slate-800 dark:text-slate-200">Código QR de Validación</span>
                    <span className="text-[10px] text-slate-600 dark:text-slate-300">Permite verificar autenticidad en línea</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showWatermark}
                    onChange={(e) => patch({ showWatermark: e.target.checked })}
                    className="rounded"
                  />
                  <div>
                    <span className="font-bold block text-slate-800 dark:text-slate-200">Marca de Agua de Seguridad</span>
                    <span className="text-[10px] text-slate-500">Texto tenue en el fondo de la hoja</span>
                  </div>
                </label>

                {config.showWatermark && (
                  <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <label className="block text-[11px] font-bold mb-1 text-slate-700 dark:text-slate-300">
                      Texto de Marca de Agua
                    </label>
                    <input
                      type="text"
                      value={config.watermarkText || ''}
                      onChange={(e) => patch({ watermarkText: e.target.value })}
                      placeholder=""
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar Valores por Defecto</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA: Simulador de Hoja Blanca en Vivo (5 cols) */}
        <div className="lg:col-span-5 space-y-3 sticky top-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Printer className="w-4 h-4 text-[#0B2F64] dark:text-cyan-400" />
              Vista Previa en Vivo (Hoja de Impresión)
            </span>

            {/* Selector de Documento de Prueba */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewDoc('receta')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                  previewDoc === 'receta' ? 'bg-[#0B2F64] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                }`}
                title="Receta Médica"
              >
                Receta
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc('laboratorio')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                  previewDoc === 'laboratorio' ? 'bg-[#0B2F64] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                }`}
                title="Reporte de Laboratorio"
              >
                Lab
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc('imagenologia')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                  previewDoc === 'imagenologia' ? 'bg-[#0B2F64] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                }`}
                title="Reporte Radiológico"
              >
                Imagen
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc('nota_evolucion')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                  previewDoc === 'nota_evolucion' ? 'bg-[#0B2F64] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                }`}
                title="Nota de Evolución"
              >
                Nota
              </button>
            </div>
          </div>

          {/* Canvas de Hoja Blanca */}
          <div className="w-full bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-300 p-5 font-sans min-h-[520px] text-xs flex flex-col justify-between select-none relative overflow-hidden">
            {/* Marca de agua si está activa */}
            {config.showWatermark && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5 rotate-[-30deg] font-black text-4xl text-slate-900 uppercase">
                {config.watermarkText || config.institutionName}
              </div>
            )}

            {/* Espaciador de margen superior si es papel pre-impreso */}
            {config.paperMargin === 'preprinted' && config.topMarginMm > 0 && (
              <div
                style={{ height: `${Math.round(config.topMarginMm * 1.5)}px` }}
                className="w-full bg-amber-50/70 border border-dashed border-amber-300 rounded mb-2 flex items-center justify-center text-[10px] font-bold text-amber-800"
              >
                ↑ Margen reservado para membrete físico de imprenta ({config.topMarginMm} mm) ↑
              </div>
            )}

            {/* ENCABEZADO SIMULADO */}
            {config.paperMargin !== 'preprinted' && (
              <div
                className="pb-3 mb-3 border-b-2"
                style={{ borderColor: config.accentColor }}
              >
                {config.headerLayout === 'centered' ? (
                  <div className="text-center space-y-1">
                    {config.showLogo && config.logoUrl && (
                      <img
                        src={cleanImageSource(config.logoUrl)}
                        alt="Logo"
                        style={{ height: `${Math.round((config.logoHeightPx || 64) * 0.72)}px`, maxWidth: '240px' }}
                        className="w-auto mx-auto object-contain mb-1"
                      />
                    )}
                    <div className="font-black text-sm uppercase leading-tight" style={{ color: config.accentColor }}>
                      {config.institutionName}
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold">{config.subtitle}</div>
                    <div className="text-[9px] text-slate-400">
                      {config.address} · {config.phone} · CLUES: {config.clues}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {config.showLogo && config.logoUrl && (
                        <img
                          src={cleanImageSource(config.logoUrl)}
                          alt="Logo"
                          style={{ height: `${Math.round((config.logoHeightPx || 64) * 0.72)}px`, maxWidth: '240px' }}
                          className="w-auto object-contain"
                        />
                      )}
                      <div>
                        <div className="font-black text-sm uppercase leading-tight" style={{ color: config.accentColor }}>
                          {config.institutionName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold">{config.subtitle}</div>
                        <div className="text-[9px] text-slate-400">
                          {config.address} · {config.phone}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-[10px] text-slate-600 border-l pl-2 border-slate-200">
                      <span className="font-bold block" style={{ color: config.accentColor }}>
                        {previewDoc === 'receta'
                          ? 'RECETA MÉDICA'
                          : previewDoc === 'laboratorio'
                            ? 'ANÁLISIS CLÍNICOS'
                            : previewDoc === 'imagenologia'
                              ? 'REPORTE RADIOLÓGICO'
                              : 'NOTA DE EVOLUCIÓN'}
                      </span>
                      <span>CLUES: {config.clues}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BLOQUE DE DATOS DEL PACIENTE */}
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[10.5px] grid grid-cols-3 gap-2 mb-3">
              <div>
                <span className="text-slate-400 text-[9px] uppercase block">Paciente:</span>
                <strong>Juan Pérez Hernández</strong>
              </div>
              <div>
                <span className="text-slate-400 text-[9px] uppercase block">Edad / Sexo:</span>
                <strong>45 años · Masculino</strong>
              </div>
              <div>
                <span className="text-slate-400 text-[9px] uppercase block">Folio / Cama:</span>
                <strong>EXP-00482 · Cama 104</strong>
              </div>
            </div>

            {/* CUERPO SEGÚN EL TIPO DE DOCUMENTO */}
            <div className="flex-1 space-y-2 text-[11px]">
              {previewDoc === 'receta' && (
                <div className="space-y-2">
                  <div
                    className="p-1.5 px-2 rounded font-bold text-white uppercase text-[10px]"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    Prescripción Farmacológica
                  </div>
                  <div className="p-2 border rounded border-slate-200 bg-slate-50/50 space-y-1 leading-relaxed">
                    <p><strong>1. Paracetamol 500 mg tabletas</strong> — Tomar 1 tableta cada 8 horas por 3 días si hay dolor o fiebre.</p>
                    <p><strong>2. Amoxicilina / Clavulanato 875/125 mg</strong> — Tomar 1 tableta cada 12 horas con alimentos por 7 días.</p>
                  </div>
                </div>
              )}

              {previewDoc === 'laboratorio' && (
                <div className="space-y-1.5">
                  <div
                    className="p-1.5 px-2 rounded font-bold text-white uppercase text-[10px] flex justify-between"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    <span>Biometría Hemática Completa</span>
                    <span className="font-normal opacity-90 text-[9px]">Automatizado</span>
                  </div>
                  <table className="w-full text-left border text-[10px]">
                    <thead className="bg-slate-100 font-bold border-b text-[9px]">
                      <tr>
                        <th className="p-1">Parámetro</th>
                        <th className="p-1 text-right">Resultado</th>
                        <th className="p-1">Ref.</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="p-1">Glucosa en ayuno</td>
                        <td className="p-1 text-right font-bold">96 mg/dL</td>
                        <td className="p-1 text-slate-500">70 - 100</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-1">Hemoglobina</td>
                        <td className="p-1 text-right font-bold">14.8 g/dL</td>
                        <td className="p-1 text-slate-500">13.5 - 17.5</td>
                      </tr>
                      <tr>
                        <td className="p-1">Leucocitos</td>
                        <td className="p-1 text-right font-bold text-red-600">12,400 /mcL</td>
                        <td className="p-1 text-slate-500">4,500 - 11,000</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {previewDoc === 'imagenologia' && (
                <div className="space-y-2">
                  <div
                    className="p-1.5 px-2 rounded font-bold text-white uppercase text-[10px]"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    Estudio: Telerradiografía de Tórax PA
                  </div>
                  <p className="text-[10px] text-slate-600">
                    <strong>Técnica:</strong> Proyección posteroanterior en bipedestación con técnica de alto kilovoltaje.
                  </p>
                  <p className="text-[10px] text-slate-700 leading-relaxed">
                    <strong>Hallazgos:</strong> Campos pulmonares bien expandidos, sin consolidaciones ni derrames. Silueta cardiaca dentro de límites normales.
                  </p>
                  <div className="p-1.5 rounded border border-blue-200 bg-blue-50/50 text-[10px] font-bold text-blue-950">
                    Conclusión: Sin alteraciones pleuropulmonares activas.
                  </div>
                </div>
              )}

              {previewDoc === 'nota_evolucion' && (
                <div className="space-y-2">
                  <div
                    className="p-1.5 px-2 rounded font-bold text-white uppercase text-[10px]"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    Evolución Clínica
                  </div>
                  <p className="text-[10px] text-slate-700 leading-relaxed">
                    Paciente masculino de 45 años en su 2do día de estancia hospitalaria. Refiere mejoría clínica, tolerando vía oral, afebril, signos vitales estables. Se continúa plan establecido.
                  </p>
                </div>
              )}
            </div>

            {/* SELLO Y FIRMA SIMULADA */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-[9.5px]">
              <div>
                <strong className="block text-slate-800">Nombre del Médico</strong>
                <span className="text-slate-500">Céd. Prof. 849302 · Especialidad</span>
                {config.showDigitalSeal && (
                  <div
                    className="mt-1 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 font-mono text-[7px] text-slate-500 truncate max-w-[210px]"
                    title="Folio de Verificación"
                  >
                    <strong style={{ color: config.accentColor }}>FOLIO DE VERIFICACIÓN:</strong> ||2.0|{config.clues || 'MSW'}|SHA256||
                  </div>
                )}
              </div>
              {config.showValidationQr && (
                <div className="w-10 h-10 border border-slate-300 rounded bg-slate-100 flex items-center justify-center text-[8px] font-bold text-slate-500 shrink-0">
                  QR
                </div>
              )}
            </div>

            {/* PIE DE PÁGINA LEGAL */}
            <div className="mt-2 pt-1 border-t border-slate-100 text-[8px] text-slate-400 flex justify-between">
              <span className="truncate max-w-[280px]">{config.footerLegalText}</span>
              <span>Expediente Oficial</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
