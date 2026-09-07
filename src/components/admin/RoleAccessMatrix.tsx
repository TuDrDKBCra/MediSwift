import type { Theme } from '../../types';
import type { UserRole } from '../../types/auth';
import { ROLE_LABELS, getAllowedSections, getAllowedTabs, canPerform, MEDICAL_ROLES } from '../../constants/permissions';
import { Shield, Check, X, Lock } from '../../constants/icons';

interface Props {
  theme: Theme;
}

const ROLES: UserRole[] = [
  'administradora',
  'director',
  'medico',
  'enfermeria',
  'cirujano',
  'especialista',
  'coordinadora_seguros',
  'farmacia',
  'recepcionista',
];

export function RoleAccessMatrix({ theme }: Props) {
  return (
    <section className={`rounded-2xl border ${theme.panel} ${theme.border} p-5 space-y-4 shadow-sm`}>
      <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-teal-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`font-bold text-base ${theme.text}`}>Matriz de Control de Acceso y Roles (RBAC)</h3>
            <p className={`text-xs ${theme.muted}`}>
              Políticas institucionales de seguridad, permisos por perfil y requerimiento de Cédula Profesional (NOM-004/NOM-024).
            </p>
          </div>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          9 Roles Activos
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className={`border-b ${theme.border} text-[10px] uppercase ${theme.muted}`}>
              <th className="py-2.5 px-3">Rol del Sistema</th>
              <th className="py-2.5 px-3">Cédula Req.</th>
              <th className="py-2.5 px-3">Módulos Permitidos</th>
              <th className="py-2.5 px-3">Pestañas Clínicas</th>
              <th className="py-2.5 px-3">Crear Paciente</th>
              <th className="py-2.5 px-3">Cambiar Estatus</th>
              <th className="py-2.5 px-3">Eliminar Paciente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {ROLES.map((r) => {
              const sections = getAllowedSections(r);
              const tabs = getAllowedTabs(r);
              const reqCedula = MEDICAL_ROLES.includes(r);
              const canCreate = canPerform(r, 'createPatient');
              const canStatus = canPerform(r, 'changeStatus');
              const canDel = canPerform(r, 'deletePatient');

              return (
                <tr key={r} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                    <div className="flex items-center gap-1.5">
                      {r === 'administradora' && <Lock className="w-3.5 h-3.5 text-amber-500" />}
                      <span>{ROLE_LABELS[r]}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    {reqCedula ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                        Sí (Obligatoria)
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">Opcional</span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {sections.length} secciones ({sections.slice(0, 3).join(', ')}{sections.length > 3 ? '…' : ''})
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {tabs.length > 0 ? `${tabs.length} pestañas` : 'Ninguna'}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {canCreate ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {canStatus ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {canDel ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-500/15 text-rose-600 border border-rose-500/30">
                        Sí
                      </span>
                    ) : (
                      <X className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
