const fs = require('fs');

function replaceInFile(filePath, replacements) {
  if (!fs.existsSync(filePath)) { console.log(`  ⚠️  No encontrado: ${filePath}`); return; }
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  for (const [from, to] of replacements) {
    if (content.includes(from)) { content = content.split(from).join(to); changed = true; }
  }
  if (changed) { fs.writeFileSync(filePath, content); console.log(`✅ ${filePath}`); }
  else console.log(`  ℹ️  sin cambios: ${filePath}`);
}

// 6. aria-label en filtros de búsqueda de Pacientes
replaceInFile('src/views/PatientsView.tsx', [
  ['<input\n            type="text"\n            placeholder="Buscar paciente por nombre, folio, diagnóstico..."',
   '<input\n            aria-label="Buscar paciente"\n            type="text"\n            placeholder="Buscar paciente por nombre, folio, diagnóstico..."'],
  ['<select\n            value={filters.status}',
   '<select\n            aria-label="Filtrar por estado"\n            value={filters.status}'],
  ['<select\n            value={filters.insurer}',
   '<select\n            aria-label="Filtrar por aseguradora"\n            value={filters.insurer}']
]);

// 7. aria-label en botones toggle del Sidebar
replaceInFile('src/components/layout/AppSidebar.tsx', [
  ['<button\n          onClick={() => setIsPinned(!isPinned)}',
   '<button\n          aria-label={isPinned ? "Desanclar menú" : "Anclar menú"}\n          onClick={() => setIsPinned(!isPinned)}'],
  ['<button\n          onClick={toggleMobileMenu}',
   '<button\n          aria-label="Cerrar menú de navegación"\n          onClick={toggleMobileMenu}']
]);

// 8. Padding de Enfoque Clínico en móvil: revisar pb-16
replaceInFile('src/components/layout/UrgenciasWorkspace.tsx', [
  ['className={`flex-1 overflow-y-auto ${hcFocus ? \'p-0 pb-16 md:pb-0\' : \'p-4 sm:p-6\'} scroll-smooth`}',
   'className={`flex-1 overflow-y-auto ${hcFocus ? \'p-0 pb-6 md:pb-0\' : \'p-4 sm:p-6\'} scroll-smooth`}']
]);

console.log('✅ Correcciones del Sprint C (Baja Prioridad) completadas.');
