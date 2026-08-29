import { useEffect, useMemo, useState } from 'react';
import type { Theme } from '../../types';
import type { FormatTemplate } from '../../types/settings';
import type { PdfFieldBinding, HcSourceKey } from '../../utils/informeHcMap';
import { HC_SOURCE_OPTIONS, defaultMapForFileName, suggestHcKey } from '../../utils/informeHcMap';
import {
  addDefaultInformeFields,
  addTextField,
  inspectPdfForm,
  removePdfField,
  resizePdfField,
  type InspectedPdfField,
} from '../../utils/pdfFormEditor';
import { Plus, Trash2, Check } from '../../constants/icons';

interface Props {
  theme: Theme;
  format: FormatTemplate;
  pdfBytes: Uint8Array;
  onChangeBytes: (bytes: Uint8Array) => void;
  fieldMap: PdfFieldBinding[];
  onChangeMap: (map: PdfFieldBinding[]) => void;
  onSave: () => Promise<void>;
  onClose: () => void;
  saving?: boolean;
}

export function PdfFormFieldEditor({
  theme,
  format,
  pdfBytes,
  onChangeBytes,
  fieldMap,
  onChangeMap,
  onSave,
  onClose,
  saving,
}: Props) {
  const [fields, setFields] = useState<InspectedPdfField[]>([]);
  const [pages, setPages] = useState<Array<{ width: number; height: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>('');
  const [add, setAdd] = useState({
    name: '',
    page: 0,
    x: 72,
    y: 400,
    width: 200,
    height: 18,
    fontSize: 9,
    multiline: false,
  });

  const reload = async (bytes: Uint8Array) => {
    const info = await inspectPdfForm(bytes);
    setFields(info.fields);
    setPages(info.pages);
    return info;
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const info = await inspectPdfForm(pdfBytes);
        if (cancelled) return;
        setFields(info.fields);
        setPages(info.pages);
        if (!fieldMap.length && info.fields.length) {
          const named = defaultMapForFileName(format.pdfFileName || format.nombre) || [];
          const byName = new Map(named.map((b) => [b.pdfField, b.hcKey]));
          onChangeMap(
            info.fields.map((f) => ({
              pdfField: f.name,
              hcKey: (byName.get(f.name) || suggestHcKey(f.name)) as HcSourceKey,
              fontSize: f.fontSize,
            })),
          );
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'No se pudo leer el PDF');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inspect once per bytes identity
  }, [pdfBytes]);

  const mapByField = useMemo(() => {
    const m = new Map<string, PdfFieldBinding>();
    for (const b of fieldMap) m.set(b.pdfField, b);
    return m;
  }, [fieldMap]);

  const patchMap = (pdfField: string, hcKey: HcSourceKey, fontSize?: number) => {
    const next = fieldMap.filter((b) => b.pdfField !== pdfField);
    next.push({ pdfField, hcKey, fontSize });
    onChangeMap(next);
  };

  const run = async (fn: () => Promise<Uint8Array>) => {
    setBusy(true);
    setError(null);
    try {
      const bytes = await fn();
      onChangeBytes(bytes);
      await reload(bytes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo modificar el PDF');
    } finally {
      setBusy(false);
    }
  };

  const selField = fields.find((f) => f.name === selected);

  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${theme.panel}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className={`text-sm font-black ${theme.text}`}>Campos rellenables · {format.nombre}</h3>
          <p className={`text-[11px] ${theme.muted}`}>
            Asigne cada recuadro del PDF a un dato de la historia clínica. Puede cambiar tamaño, letra, agregar o
            quitar campos. Solo administradora.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="his-btn-secondary text-xs" onClick={onClose} disabled={busy || saving}>
            Cerrar
          </button>
          <button
            type="button"
            className="his-btn-primary text-xs"
            disabled={busy || saving}
            onClick={() => void onSave()}
          >
            <Check className="w-3.5 h-3.5" />
            {saving ? 'Guardando…' : 'Guardar plantilla y mapa'}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <p className={`text-xs ${theme.muted}`}>
        {pages.length} página(s) · {fields.length} campo(s)
        {pages[0] ? ` · pág. 1 = ${Math.round(pages[0].width)}×${Math.round(pages[0].height)} pt` : ''}
      </p>

      {fields.length === 0 && (
        <div className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 space-y-2">
          <p className={`text-sm ${theme.text}`}>
            Esta plantilla no tiene campos de texto. Se pueden crear los recuadros de un informe médico (nombre,
            padecimiento, diagnóstico, tratamiento, médico).
          </p>
          <button
            type="button"
            className="his-btn-primary text-xs"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const bytes = await addDefaultInformeFields(pdfBytes);
                const info = await inspectPdfForm(bytes);
                onChangeMap(
                  info.fields.map((f) => ({
                    pdfField: f.name,
                    hcKey: suggestHcKey(f.name),
                    fontSize: f.fontSize,
                  })),
                );
                return bytes;
              })
            }
          >
            Añadir campos de informe médico
          </button>
        </div>
      )}

      <div className="overflow-x-auto max-h-[22rem] overflow-y-auto rounded-xl border">
        <table className="w-full text-xs">
          <thead className={theme.panelAlt}>
            <tr>
              <th className="text-left p-2">Campo PDF</th>
              <th className="text-left p-2">Dato de HC / ficha</th>
              <th className="text-left p-2">Pág</th>
              <th className="text-left p-2">Letra</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => {
              const bind = mapByField.get(f.name);
              return (
                <tr
                  key={f.name}
                  className={`border-t border-slate-200 dark:border-slate-700 ${
                    selected === f.name ? 'bg-teal-50 dark:bg-teal-950/30' : ''
                  }`}
                >
                  <td className="p-2 font-mono">
                    <button type="button" className="text-left font-semibold" onClick={() => setSelected(f.name)}>
                      {f.name}
                    </button>
                    <span className={`block ${theme.muted}`}>
                      {f.type} · {Math.round(f.width)}×{Math.round(f.height)}
                    </span>
                  </td>
                  <td className="p-2">
                    <select
                      className={`w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
                      value={bind?.hcKey || ''}
                      onChange={(e) => patchMap(f.name, e.target.value as HcSourceKey, bind?.fontSize || f.fontSize)}
                    >
                      {HC_SOURCE_OPTIONS.map((o) => (
                        <option key={o.key || 'none'} value={o.key}>
                          {o.group ? `${o.group} · ${o.label}` : o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">{f.page + 1}</td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={6}
                      max={18}
                      className={`w-16 min-h-[36px] rounded-lg border px-2 ${theme.input}`}
                      value={bind?.fontSize || f.fontSize || 9}
                      onChange={(e) =>
                        patchMap(f.name, (bind?.hcKey || '') as HcSourceKey, Number(e.target.value) || 9)
                      }
                    />
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      className="p-1 text-red-600"
                      title="Eliminar campo"
                      disabled={busy}
                      onClick={() => {
                        if (!confirm(`¿Eliminar el campo "${f.name}" del PDF?`)) return;
                        void run(async () => {
                          const bytes = await removePdfField(pdfBytes, f.name);
                          onChangeMap(fieldMap.filter((b) => b.pdfField !== f.name));
                          return bytes;
                        });
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selField && (
        <div className={`rounded-xl border p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 ${theme.panelAlt}`}>
          <p className="col-span-2 sm:col-span-5 text-[10px] font-bold uppercase tracking-wide">
            Tamaño y posición · {selField.name}
          </p>
          {(['x', 'y', 'width', 'height'] as const).map((k) => (
            <label key={k} className="text-[10px] font-bold uppercase">
              {k}
              <input
                type="number"
                className={`mt-1 w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
                defaultValue={Math.round(selField[k])}
                onBlur={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  void run(() => resizePdfField(pdfBytes, selField.name, { [k]: n }));
                }}
              />
            </label>
          ))}
        </div>
      )}

      <div className={`rounded-xl border p-3 space-y-2 ${theme.panelAlt}`}>
        <p className="text-[10px] font-bold uppercase tracking-wide">Agregar campo rellenable</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="text-[10px] font-bold uppercase col-span-2">
            Nombre
            <input
              className={`mt-1 w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
              value={add.name}
              onChange={(e) => setAdd((a) => ({ ...a, name: e.target.value }))}
              placeholder="tratamiento"
            />
          </label>
          <label className="text-[10px] font-bold uppercase">
            Página
            <input
              type="number"
              min={1}
              className={`mt-1 w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
              value={add.page + 1}
              onChange={(e) => setAdd((a) => ({ ...a, page: Math.max(0, Number(e.target.value) - 1) }))}
            />
          </label>
          <label className="text-[10px] font-bold uppercase">
            Letra
            <input
              type="number"
              className={`mt-1 w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
              value={add.fontSize}
              onChange={(e) => setAdd((a) => ({ ...a, fontSize: Number(e.target.value) || 9 }))}
            />
          </label>
          {(['x', 'y', 'width', 'height'] as const).map((k) => (
            <label key={k} className="text-[10px] font-bold uppercase">
              {k}
              <input
                type="number"
                className={`mt-1 w-full min-h-[36px] rounded-lg border px-2 ${theme.input}`}
                value={add[k]}
                onChange={(e) => setAdd((a) => ({ ...a, [k]: Number(e.target.value) }))}
              />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={add.multiline}
            onChange={(e) => setAdd((a) => ({ ...a, multiline: e.target.checked }))}
          />
          Multilínea (padecimiento, tratamiento, diagnóstico)
        </label>
        <button
          type="button"
          className="his-btn-secondary text-xs"
          disabled={busy || !add.name.trim()}
          onClick={() =>
            void run(async () => {
              const bytes = await addTextField(pdfBytes, add);
              patchMap(add.name.trim(), suggestHcKey(add.name), add.fontSize);
              return bytes;
            })
          }
        >
          <Plus className="w-3.5 h-3.5" />
          Añadir campo al PDF
        </button>
      </div>
    </div>
  );
}
