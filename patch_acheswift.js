const fs = require('fs');
let c = fs.readFileSync('src/components/clinical/HistoriaClinicaAcheSwift.tsx', 'utf8');

c = c.replace(
  /const debounceTimer = useRef<any>\(null\);\s*const isTyping = useRef\(false\);/,
  \const debounceTimer = useRef<any>(null);\n  const isTyping = useRef(false);\n  const pendingChanges = useRef<Record<string, any>>({});\
);

c = c.replace(
  /const handleLocalChange = \(key: string, val: any\) => \{\s*isTyping\.current = true;\s*setLocalData\(prev => \(\{ \.\.\.prev, \[key\]: val \}\)\);\s*if \(debounceTimer\.current\) clearTimeout\(debounceTimer\.current\);\s*debounceTimer\.current = setTimeout\(\(\) => \{\s*isTyping\.current = false;\s*onChange\(key, val\);\s*\}, 400\);\s*\};/,
  \const handleLocalChange = (key: string, val: any) => {
    isTyping.current = true;
    setLocalData(prev => ({ ...prev, [key]: val }));
    pendingChanges.current[key] = val;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      isTyping.current = false;
      const changes = { ...pendingChanges.current };
      pendingChanges.current = {};
      Object.entries(changes).forEach(([k, v]) => onChange(k, v));
    }, 400);
  };\
);

fs.writeFileSync('src/components/clinical/HistoriaClinicaAcheSwift.tsx', c);

