import fs from 'fs';

let pView = fs.readFileSync('src/views/PurchasesView.tsx', 'utf-8');

// 1. Fix updateStock -> updateMed
pView = pView.replace(
  "const { medStock, loading: loadingStock, updateStock } = useMedStock(user);",
  "const { medStock, loading: loadingStock, updateMed } = useMedStock(user);"
);
pView = pView.replace(
  "await updateStock(item.medId, med.stock + item.cantidad, `Recepción de orden de compra ${order.id}`);",
  "await updateMed({ ...med, stock: med.stock + item.cantidad });"
);

// 2. Fix onClick={openNewOrder} -> onClick={() => openNewOrder()}
pView = pView.replace(
  /<button onClick=\{openNewOrder\} className="his-btn-primary flex items-center gap-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition shadow-sm font-bold">([\s\S]*?)<Plus className="w-4 h-4" \/>([\s\S]*?)Nueva Orden([\s\S]*?)<\/button>/,
  '<button onClick={() => openNewOrder()} className="his-btn-primary flex items-center gap-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition shadow-sm font-bold">$1<Plus className="w-4 h-4" />$2Nueva Orden$3</button>'
);

// 3. Fix item mapping
pView = pView.replace(
  /nombre: med\?\.nombre \|\| 'Desconocido',\s*cantidad: it\.cantidad,\s*costoEstimado: med\?\.costo \|\| 0/g,
  "medicamento: med?.nombre || 'Desconocido',\n                   cantidad: it.cantidad,\n                   precioUnitarioEstimado: med?.costo || 0"
);

fs.writeFileSync('src/views/PurchasesView.tsx', pView, 'utf-8');
console.log('Build fixes applied');
