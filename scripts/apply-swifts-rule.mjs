import fs from 'fs';

// 1. Update AGENTS.md
let agents = fs.readFileSync('AGENTS.md', 'utf8');
const ruleText = `## Regla Maestra: "Swifts" / "Los Swifts" / "Swift" y Prioridad AcheSwift-First
- **Término Unificado**: Cuando José mencione "swifts", "los swifts" o "swift", se refiere estrictamente a **ambos programas de manera unificada (MediSwift y AcheSwift)** para cualquier edición en lo que compartan o tengan en común.
- **Prioridad AcheSwift-First**: Todo cambio en diseño, estructura, plantillas o funciones de la historia clínica se prioriza y ejecuta **inicialmente en AcheSwift** (directorio principal \`c:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift\\\` y réplica \`public/ache-swift/\`).
- **Adaptación a MediSwift**: Una vez validado en AcheSwift, el cambio se adapta e integra fielmente en MediSwift (\`src/components/clinical/\`, etc.), manteniendo paridad absoluta.
- **AcheSwift como Interfaz Principal**: AcheSwift es la interfaz maestra para el diseño, estructura, maquetación y funciones del expediente clínico.

`;

if (!agents.includes('Regla Maestra: "Swifts"')) {
  agents = agents.replace('## Cómo leer una orden', ruleText + '## Cómo leer una orden');
  fs.writeFileSync('AGENTS.md', agents, 'utf8');
  console.log('AGENTS.md updated');
}

// 2. Update GEMINI.md
let gemini = fs.readFileSync('GEMINI.md', 'utf8');
const geminiRule = `
## 0. Término Unificado "Swifts" y Prioridad AcheSwift-First
- **Término "Swifts" / "Los Swifts" / "Swift"**: Hace referencia unificada a **ambos programas (MediSwift y AcheSwift)** para todas las ediciones sobre elementos, lógicas o componentes compartidos.
- **AcheSwift-First**: AcheSwift es la interfaz principal para el diseño, estructura y funciones de la historia clínica. Todo cambio se prioriza e implementa primero en AcheSwift y después se adapta a MediSwift.
`;

if (!gemini.includes('Término Unificado "Swifts"')) {
  gemini = gemini.replace('## 1. Diseño de Interfaz', geminiRule + '\n## 1. Diseño de Interfaz');
  fs.writeFileSync('GEMINI.md', gemini, 'utf8');
  console.log('GEMINI.md updated');
}

// 3. Create .agents/rules/swifts-unificados.md
const unifiedRuleContent = `---
description: Regla de término unificado Swifts y prioridad AcheSwift-First
trigger: always
---

# Regla Swifts (MediSwift + AcheSwift) y Prioridad AcheSwift-First

1. **Definición**: Cuando el usuario mencione "swifts", "los swifts" o "swift", se refiere a ambos programas de forma unificada para cualquier edición en lo que compartan o tengan en común.
2. **Prioridad AcheSwift-First**: Todo requerimiento que involucre diseño, maquetación, formato, estructura o lógica de historia clínica debe planearse, implementarse y verificarse **primero en AcheSwift** (\`c:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift\\\` y \`public/ache-swift/\`).
3. **Adaptación a MediSwift**: Posterior a su validación en AcheSwift, se traslada y replica a MediSwift conservando paridad total y sin romper la hoja blanca ni las reglas NOM.
4. **AcheSwift como Referente Principal**: AcheSwift es la interfaz maestra para el expediente y documentos clínicos.
`;

fs.writeFileSync('.agents/rules/swifts-unificados.md', unifiedRuleContent, 'utf8');
console.log('.agents/rules/swifts-unificados.md created');

// 4. Update ache-swift README.md or AGENTS.md in ache-swift repo
const acheDir = 'C:/Users/Jose/OneDrive/Desktop/ache-swift';
if (fs.existsSync(acheDir)) {
  const acheRulePath = acheDir + '/AGENTS.md';
  const acheRuleContent = `# Ache-Swift (Reglas del Proyecto)

## Regla Maestra: "Swifts" / "Los Swifts" / "Swift" y Prioridad AcheSwift-First
- **Término Unificado**: Cuando José mencione "swifts", "los swifts" o "swift", se refiere a **ambos programas (MediSwift y AcheSwift)** de forma unificada.
- **Interfaz Principal**: Ache-Swift es la interfaz maestra y prioritaria para el diseño, estructura y funciones de la historia clínica y formatos médicos.
- Los cambios se desarrollan y prueban primero aquí en Ache-Swift, y luego se adaptan y replican a MediSwift.
`;
  fs.writeFileSync(acheRulePath, acheRuleContent, 'utf8');
  console.log('Ache-Swift AGENTS.md created');
}
