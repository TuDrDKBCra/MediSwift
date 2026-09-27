import fs from 'fs';
let pView = fs.readFileSync('src/views/PurchasesView.tsx', 'utf-8');
pView = pView.replace(
  "precioUnitarioEstimado: med?.costo || 0",
  "precioUnitarioEstimado: (med as any)?.costo ? Number((med as any).costo) : 0"
);
fs.writeFileSync('src/views/PurchasesView.tsx', pView, 'utf-8');
