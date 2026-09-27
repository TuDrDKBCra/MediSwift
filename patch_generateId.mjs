import fs from 'fs';
let code = fs.readFileSync('src/utils/patientFolio.ts', 'utf-8');
code += `
export const generatePatientId = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const time = now.toTimeString().slice(0, 5).replace(':', '');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return \`PAC-\${date}-\${time}-\${random}\`;
};
`;
fs.writeFileSync('src/utils/patientFolio.ts', code, 'utf-8');
