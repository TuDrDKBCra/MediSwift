const fs = require('fs');
const file = 'src/components/layout/UrgenciasWorkspace.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace 1: Add state and effect
const searchStr = "const hcFocus = activeTab === 'nota';";
const replaceStr = `const hcFocus = activeTab === 'nota';

  const [isRailCollapsed, setIsRailCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('mediswift_tools_rail_collapsed');
      if (saved !== null) return saved === 'true';
      return true;
    } catch {
      return true;
    }
  });

  const handleToggleRail = useCallback(() => {
    setIsRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mediswift_tools_rail_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    if (activeTab === 'nota') {
      setIsSidebarOpen(false);
      setIsRailCollapsed(true);
    }
  }, [activeTab, setIsSidebarOpen]);`;

content = content.replace(searchStr, replaceStr);

// Replace 2: Pass props to PatientQuickToolsRail
const searchStr2 = `              <PatientQuickToolsRail
                patient={activePatient}
                isDark={isDark}
                profile={uiProfile}
                canEditDemographics={canEditPatientDemographics}
                canDelete={canDeletePatient}
                onEditDemographics={onEditDemographics}
                onDelete={onDeletePatient}
                showCalculators={activeTab !== 'nota'}
              />`;

const replaceStr2 = `              <PatientQuickToolsRail
                patient={activePatient}
                isDark={isDark}
                profile={uiProfile}
                canEditDemographics={canEditPatientDemographics}
                canDelete={canDeletePatient}
                onEditDemographics={onEditDemographics}
                onDelete={onDeletePatient}
                showCalculators={activeTab !== 'nota'}
                collapsed={isRailCollapsed}
                onToggleCollapsed={handleToggleRail}
              />`;

content = content.replace(searchStr2, replaceStr2);

fs.writeFileSync(file, content);
console.log("Updated UrgenciasWorkspace.tsx");
