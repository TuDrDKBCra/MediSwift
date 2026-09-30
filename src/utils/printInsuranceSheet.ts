import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { InsuranceTemplate } from '../types/insuranceTemplate';
import { HOSPITAL_ADDRESS, HOSPITAL_NAME, HOSPITAL_PHONE } from '../constants/hospitalBranding';
import { fillTemplateField } from './resolveMappedHcValue';
import { printViaHiddenIframe } from './printWindowHelper';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Imprime la hoja hospitalaria con los campos mapeados, un solo diálogo de impresión. */
export function printMappedInsuranceSheet(
  template: InsuranceTemplate,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): void {
  const blocks = template.fields
    .map((field) => {
      const value = fillTemplateField(field, patient, profile, nota) || '—';
      return `<section><h2>${esc(field.label)}</h2><p>${esc(value).replace(/\n/g, '<br>')}</p></section>`;
    })
    .join('');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(template.name)}</title>
<style>
  body { font-family: "Times New Roman", Times, serif; color: #111; margin: 18mm; }
  h1 { font-size: 16px; text-align: center; margin: 0 0 4px; }
  .sub { text-align: center; font-size: 11px; color: #334; margin-bottom: 16px; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #1F4E79; margin: 12px 0 2px; }
  p { font-size: 12.5px; margin: 0; white-space: pre-wrap; }
  footer { margin-top: 28px; font-size: 9px; text-align: center; color: #555; }
</style></head><body>
<h1>${esc(template.name || 'Informe médico')}</h1>
<p class="sub">${esc(HOSPITAL_NAME)}</p>
${blocks || '<p>Sin campos.</p>'}
<footer>${esc(HOSPITAL_NAME)} · ${esc(HOSPITAL_ADDRESS)} · ${esc(HOSPITAL_PHONE)}</footer>
</body></html>`;
  printViaHiddenIframe(html, true);
}
