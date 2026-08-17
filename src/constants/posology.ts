export interface PosologyOption {
  id: string;
  label: string;
}

export const POSOLOGY_OPTIONS: PosologyOption[] = [
  { id: '8h-5d', label: '1 tableta vía oral cada 8 horas por 5 días' },
  { id: '12h-7d', label: '1 tableta vía oral cada 12 horas por 7 días' },
  { id: '24h-10d', label: '1 tableta vía oral cada 24 horas por 10 días' },
  { id: 'du-tableta', label: '2 tabletas vía oral dosis única' },
  { id: 'du-capsula', label: '1 cápsula vía oral dosis única' },
  { id: 'im-du', label: '1 ampolla intramuscular dosis única' },
  { id: 'iv-8h', label: '1 ampolla intravenosa cada 8 horas' },
  { id: 'topico-8h', label: 'Aplicar tópico cada 8 horas por 7 días' },
  { id: 'gotas-8h', label: '10 gotas vía oral cada 8 horas por 5 días' },
  { id: 'sos', label: '1 tableta vía oral cada 8 horas si dolor (SOS)' },
  { id: 'custom', label: 'Otra indicación (especificar)' },
];

export function resolvePosologyLabel(optionId: string, customText?: string): string {
  if (optionId === 'custom') {
    return customText?.trim() || 'Según indicación médica';
  }
  return POSOLOGY_OPTIONS.find((o) => o.id === optionId)?.label ?? 'Según indicación médica';
}