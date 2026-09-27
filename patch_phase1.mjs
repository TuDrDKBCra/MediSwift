import fs from 'fs';

// 1. AppSidebar.tsx
let sidebar = fs.readFileSync('src/components/layout/AppSidebar.tsx', 'utf-8');
sidebar = sidebar.replace(
  "id: 'censo-camas',\r\n            label: 'Censo Activo de Camas',\r\n            icon: Building2,\r\n            action: () => onSectionChange('urgencias'),",
  "id: 'censo-camas',\r\n            label: 'Censo Activo de Camas',\r\n            icon: Building2,\r\n            action: () => {\r\n              onSectionChange('pacientes');\r\n              setTimeout(() => window.dispatchEvent(new CustomEvent('mediswift:open-bed-census')), 50);\r\n            },"
);
// fallback for LF
sidebar = sidebar.replace(
  "id: 'censo-camas',\n            label: 'Censo Activo de Camas',\n            icon: Building2,\n            action: () => onSectionChange('urgencias'),",
  "id: 'censo-camas',\n            label: 'Censo Activo de Camas',\n            icon: Building2,\n            action: () => {\n              onSectionChange('pacientes');\n              setTimeout(() => window.dispatchEvent(new CustomEvent('mediswift:open-bed-census')), 50);\n            },"
);
fs.writeFileSync('src/components/layout/AppSidebar.tsx', sidebar, 'utf-8');

// 2. PatientsView.tsx
let patientsView = fs.readFileSync('src/views/PatientsView.tsx', 'utf-8');
if (!patientsView.includes('mediswift:open-bed-census')) {
  const effectCode = `
  useEffect(() => {
    const handleOpenCensus = () => setViewMode('camas');
    window.addEventListener('mediswift:open-bed-census', handleOpenCensus);
    return () => window.removeEventListener('mediswift:open-bed-census', handleOpenCensus);
  }, []);
  `;
  patientsView = patientsView.replace(
    "const [viewMode, setViewMode] = useState<'directorio' | 'camas' | 'papelera'>('directorio');",
    "const [viewMode, setViewMode] = useState<'directorio' | 'camas' | 'papelera'>('directorio');\n" + effectCode
  );
  fs.writeFileSync('src/views/PatientsView.tsx', patientsView, 'utf-8');
}

console.log('Phase 1.1 Complete');
