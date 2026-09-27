import fs from 'fs';

let code = fs.readFileSync('src/views/PurchasesView.tsx', 'utf-8');

// 1. Add order items state
if (!code.includes('const [orderItems, setOrderItems]')) {
  code = code.replace(
    'const [showOrderModal, setShowOrderModal] = useState(false);',
    'const [showOrderModal, setShowOrderModal] = useState(false);\n  const [orderItems, setOrderItems] = useState<{medId: string; cantidad: number; sugerido: number}[]>([]);\n  const { deleteSupplier } = useSuppliers();'
  );
  
  // Update openNewOrder to pre-fill if meds are passed
  code = code.replace(
    'const openNewOrder = () => { setEditingOrder(null); setShowOrderModal(true); };',
    `const openNewOrder = (fromAlerts = false) => { 
    setEditingOrder(null); 
    if (fromAlerts) {
      setOrderItems(medsToOrder.map(m => ({ medId: m.id, cantidad: m.stockMaximo - m.stock > 0 ? m.stockMaximo - m.stock : 10, sugerido: m.stockMaximo - m.stock })));
    } else {
      setOrderItems([]);
    }
    setShowOrderModal(true); 
  };`
  );
  
  // Fix the button that opens alerts
  code = code.replace(
    '<button onClick={openNewOrder} className="his-btn-primary',
    '<button onClick={() => openNewOrder(true)} className="his-btn-primary'
  );

  // Supplier Card Edit/Delete
  code = code.replace(
    '<div className="mt-2 text-sm text-slate-600 dark:text-slate-400 space-y-1">',
    `<div className="mt-2 text-sm text-slate-600 dark:text-slate-400 space-y-1 flex-1">`
  );
  
  const supplierCardButtons = `
    </div>
    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
      <button onClick={() => { setEditingSupplier(sup); setShowSupplierModal(true); }} className="p-1.5 text-mdc-blue hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg">
        Editar
      </button>
      <button onClick={() => { if(confirm('¿Eliminar proveedor?')) deleteSupplier?.(sup.id); }} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
        Eliminar
      </button>
    </div>
  `;
  code = code.replace(
    /<\/div>\s*<\/div>\s*\)\)\}/g,
    `${supplierCardButtons}</div>\n                  ))} }`
  );

  // I will just rewrite the order modal form
  const orderModalForm = `
            <form onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const supId = fd.get('supplierId') as string;
              const sup = suppliers.find(s => s.id === supId);
              
              const items = orderItems.map(it => {
                 const med = medStock.find(m => m.id === it.medId);
                 return {
                   medId: it.medId,
                   nombre: med?.nombre || 'Desconocido',
                   cantidad: it.cantidad,
                   costoEstimado: med?.costo || 0
                 };
              });

              await saveOrder({
                supplierId: supId,
                supplierNombre: sup ? sup.nombre : 'Desconocido',
                items,
                status: 'Borrador',
                requestedBy: user?.displayName || 'Sistema',
                requestedByUid: user?.uid || '',
              });
              setShowOrderModal(false);
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Seleccionar Proveedor</label>
                <select name="supplierId" required className="w-full border rounded-lg p-2 dark:bg-slate-900 dark:border-slate-700 dark:text-white">
                  <option value="">-- Elige un proveedor --</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-500">Medicamentos a pedir</label>
                  <button type="button" onClick={() => setOrderItems([...orderItems, {medId:'', cantidad:1, sugerido:0}])} className="text-xs text-mdc-blue font-bold">+ Agregar Inserto</button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto p-1">
                  {orderItems.map((item, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <select required value={item.medId} onChange={e => {
                        const n = [...orderItems]; n[idx].medId = e.target.value; setOrderItems(n);
                      }} className="flex-1 border rounded-lg p-1.5 text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-white">
                        <option value="">-- Seleccionar --</option>
                        {medStock.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                      </select>
                      <input type="number" min="1" required value={item.cantidad} onChange={e => {
                         const n = [...orderItems]; n[idx].cantidad = parseInt(e.target.value)||1; setOrderItems(n);
                      }} className="w-20 border rounded-lg p-1.5 text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-white" />
                      <button type="button" onClick={() => {
                        setOrderItems(orderItems.filter((_, i) => i !== idx));
                      }} className="text-red-500">
                         <X className="w-4 h-4"/>
                      </button>
                    </div>
                  ))}
                  {orderItems.length === 0 && <p className="text-xs text-slate-400">Sin items. Agrega uno.</p>}
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setShowOrderModal(false)} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 font-bold">Cancelar</button>
                <button type="submit" disabled={orderItems.length===0} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50">Crear Borrador</button>
              </div>
            </form>
`;

  code = code.replace(
    /<form onSubmit=\{async \(e\) => \{[\s\S]*?<\/form>/,
    orderModalForm
  );

  fs.writeFileSync('src/views/PurchasesView.tsx', code, 'utf-8');
}
console.log('Phase 3 partially done');
