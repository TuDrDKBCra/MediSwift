import fs from 'fs';
let code = fs.readFileSync('src/theme/hospitalTheme.ts', 'utf-8');
code = code.replace(
  "export const prioridadStyles = {\n  Rojo: 'bg-red-600 text-white font-black shadow-sm rounded-full px-3 py-1 border border-red-400/40 dark:border-red-300/40',\n  Amarillo: 'bg-amber-400 text-slate-950 font-black shadow-sm rounded-full px-3 py-1 border border-amber-300 dark:border-amber-200/50',\n  Verde: 'bg-emerald-600 dark:bg-emerald-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-emerald-400/40',\n} as const;",
  `export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white font-black shadow-sm rounded-full px-3 py-1 border border-red-400/40 dark:border-red-300/40',
  Naranja: 'bg-orange-500 text-white font-black shadow-sm rounded-full px-3 py-1 border border-orange-400/40 dark:border-orange-300/40',
  Amarillo: 'bg-amber-400 text-slate-950 font-black shadow-sm rounded-full px-3 py-1 border border-amber-300 dark:border-amber-200/50',
  Verde: 'bg-emerald-600 dark:bg-emerald-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-emerald-400/40',
  Azul: 'bg-blue-600 dark:bg-blue-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-blue-400/40',
} as const;`
);
fs.writeFileSync('src/theme/hospitalTheme.ts', code, 'utf-8');
