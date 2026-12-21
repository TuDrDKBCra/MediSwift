import React, { useState, useEffect } from 'react';
import { collection, doc, setDoc } from 'firebase/firestore';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { useAuth } from '../hooks/useAuth';
import { useMedStock } from '../hooks/useMedStock';
import { useSuppliers } from '../hooks/useSuppliers';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { Truck, ShoppingCart, AlertCircle, Plus, FileText, CheckCircle, X } from 'lucide-react';

type SubTab = 'alertas' | 'proveedores' | 'ordenes';

export const PurchasesView: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<SubTab>('alertas');
  
  useEffect(() => {
    const handleSetTab = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setActiveTab(customEvent.detail as SubTab);
      }
    };
    window.addEventListener('mediswift:set-purchases-tab', handleSetTab);
    return () => window.removeEventListener('mediswift:set-purchases-tab', handleSetTab);
  }, []);

  const { medStock, loading: loadingStock, updateMed } = useMedStock(user);
  const { suppliers, loading: loadingSuppliers, saveSupplier, deleteSupplier } = useSuppliers();
  const { orders, loading: loadingOrders, saveOrder, updateOrderStatus } = usePurchaseOrders();

  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<any>(null);
  const [deletingSupplierId, setDeletingSupplierId] = useState<string | null>(null);
  
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [, setEditingOrder] = useState<any>(null);
  const [orderItems, setOrderItems] = useState<{medId: string; cantidad: number}[]>([]);

  const [receivingOrder, setReceivingOrder] = useState<any>(null);
  const [receiveLote, setReceiveLote] = useState('');
  const [receiveCaducidad, setReceiveCaducidad] = useState('');
  const [receivingBusy, setReceivingBusy] = useState(false);

  const openNewSupplier = () => { setEditingSupplier(null); setShowSupplierModal(true); };
  const openNewOrder = (fromAlerts = false) => { 
    setEditingOrder(null); 
    if (fromAlerts) {
      const items = medStock.filter(m => m.stock <= (m.stockMinimo || 0)).map(m => ({
        medId: m.id,
        cantidad: Math.max((m.stockMinimo || 0) - m.stock, 10)
      }));
      setOrderItems(items);
    } else {
      setOrderItems([]);
    }
    setShowOrderModal(true); 
  };

  const handleConfirmReceiveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingOrder || receivingBusy) return;
    setReceivingBusy(true);
    try {
      for (const item of receivingOrder.items) {
        const med = medStock.find(m => m.id === item.medId);
        if (med) {
          const prevStock = Number(med.stock) || 0;
          const nextStock = prevStock + (Number(item.cantidad) || 0);
          const updatedMed: any = { ...med, stock: nextStock };
          if (receiveLote.trim()) updatedMed.lote = receiveLote.trim();
          if (receiveCaducidad.trim()) updatedMed.caducidad = receiveCaducidad.trim();
          await updateMed(updatedMed);

          try {
            const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
            const movCol = tenantDatabaseBridge.getCollectionNamespace('med_stock_movements');
            const movRef = doc(collection(targetDb, movCol));
            await setDoc(movRef, {
              medId: med.id,
              medicamento: med.nombre || item.medicamento || '',
              tipo: 'recepcion_compra',
              cantidad: Number(item.cantidad) || 0,
              stockPrevio: prevStock,
              stockNuevo: nextStock,
              lote: receiveLote.trim() || undefined,
              fechaCaducidad: receiveCaducidad.trim() || undefined,
              orderId: receivingOrder.id,
              supplierNombre: receivingOrder.supplierNombre || '',
              usuario: user?.displayName || user?.email || 'Almacén',
              timestamp: new Date().toISOString(),
            });
          } catch (movErr) {
            console.warn('[PurchasesView] No se pudo registrar movimiento de recepción:', movErr);
          }
        }
      }
      await updateOrderStatus(receivingOrder.id, 'Completada');
      setReceivingOrder(null);
      setReceiveLote('');
      setReceiveCaducidad('');
    } finally {
      setReceivingBusy(false);
    }
  };

  const medsToOrder = medStock.filter(m => m.stock <= (m.stockMinimo || 0));

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 overflow-hidden">
      {/* Navbar/Header */}
      <div className="flex-none bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-4 flex flex-wrap items-center justify-between gap-4 z-10">
        <div>
          <h1 className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-emerald-600" />
            Compras y Proveedores
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gestión de abastecimiento e inventario.
          </p>
        </div>
      </div>

      <div className="flex-none bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4">
        <div className="flex space-x-1 overflow-x-auto">
          {[
            { id: 'alertas', label: 'Alertas de Stock', icon: AlertCircle },
            { id: 'ordenes', label: 'Órdenes de Compra', icon: ShoppingCart },
            { id: 'proveedores', label: 'Proveedores', icon: Truck },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as SubTab)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.id === 'alertas' && medsToOrder.length > 0 && (
                <span className="ml-1.5 bg-red-100 text-red-700 text-[10px] px-1.5 py-0.5 rounded-full">
                  {medsToOrder.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          
          {activeTab === 'alertas' && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Medicamentos por debajo del stock mínimo</h2>
                <button onClick={() => openNewOrder(true)} className="his-btn-primary flex items-center gap-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition shadow-sm font-bold">
                  <ShoppingCart className="w-4 h-4" />
                  Crear Orden a partir de Alertas
                </button>
              </div>

              {loadingStock ? (
                <div className="py-8 text-center text-slate-500">Cargando inventario...</div>
              ) : medsToOrder.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  <CheckCircle className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">El inventario está en niveles óptimos.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700">
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Medicamento</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Stock Actual</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Mínimo Permitido</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Faltante Sugerido</th>
                      </tr>
                    </thead>
                    <tbody>
                      {medsToOrder.map(m => (
                        <tr key={m.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800 dark:text-slate-200">{m.nombre}</div>
                            <div className="text-xs text-slate-500">{m.presentacion}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {m.stock} {m.unidad}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-slate-600 dark:text-slate-400">{m.stockMinimo || 0} {m.unidad}</td>
                          <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                            +{Math.max((m.stockMinimo || 0) - m.stock, 0)} {m.unidad}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'ordenes' && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Órdenes de Compra</h2>
                <button onClick={() => openNewOrder()} className="his-btn-primary flex items-center gap-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition shadow-sm font-bold">
                  <Plus className="w-4 h-4" />
                  Nueva Orden
                </button>
              </div>

              {loadingOrders ? (
                <div className="py-8 text-center text-slate-500">Cargando órdenes...</div>
              ) : orders.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  <FileText className="w-12 h-12 text-slate-500 dark:text-slate-400 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">No hay órdenes de compra registradas.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map(order => (
                    <div key={order.id} className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:shadow-md transition bg-slate-50 dark:bg-slate-800/50">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 rounded-full inline-block mb-2">
                            {order.status}
                          </span>
                          <h3 className="font-bold text-slate-800 dark:text-slate-100">{order.supplierNombre}</h3>
                          <p className="text-sm text-slate-500 mt-1">{order.items.length} artículos solicitados</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Creada por {order.requestedBy}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</p>
                          
                          {order.status !== 'Completada' && (
                            <button onClick={() => {
                              setReceivingOrder(order);
                              setReceiveLote('');
                              setReceiveCaducidad('');
                            }} className="mt-2 text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-3 py-1.5 rounded-lg font-bold transition">
                              Recibir Mercancía
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'proveedores' && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Directorio de Proveedores</h2>
                <button onClick={openNewSupplier} className="his-btn-primary flex items-center gap-2 text-sm bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl transition shadow-sm font-bold">
                  <Plus className="w-4 h-4" />
                  Agregar Proveedor
                </button>
              </div>

              {loadingSuppliers ? (
                <div className="py-8 text-center text-slate-500">Cargando proveedores...</div>
              ) : suppliers.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  <Truck className="w-12 h-12 text-slate-500 dark:text-slate-400 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">No hay proveedores registrados.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {suppliers.map(sup => (
                    <div key={sup.id} className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-emerald-300 transition bg-white dark:bg-slate-800">
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">{sup.nombre}</h3>
                      <div className="mt-2 text-sm text-slate-600 dark:text-slate-400 space-y-1 flex-1">
                        <p><span className="font-semibold">Contacto:</span> {sup.contacto}</p>
                        <p><span className="font-semibold">Tel:</span> {sup.telefono}</p>
                        <p><span className="font-semibold">Email:</span> {sup.email}</p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2 items-center">
                        <button onClick={() => { setEditingSupplier(sup); setShowSupplierModal(true); }} className="p-1.5 text-mdc-blue hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg text-xs font-bold">
                          Editar
                        </button>
                        {deletingSupplierId === sup.id ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => { deleteSupplier?.(sup.id); setDeletingSupplierId(null); }} className="px-2 py-1 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">
                              Confirmar
                            </button>
                            <button onClick={() => setDeletingSupplierId(null)} className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200">
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => setDeletingSupplierId(sup.id)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg text-xs font-bold">
                            Eliminar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {receivingOrder && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Recibir Mercancía en Almacén</h3>
              <button type="button" aria-label="Cerrar" onClick={() => setReceivingOrder(null)}><X className="w-5 h-5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200" /></button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Se sumarán <strong>{receivingOrder.items?.length || 0}</strong> partidas del proveedor <strong>{receivingOrder.supplierNombre}</strong> al inventario y se registrará la entrada en bitácora.
            </p>
            <form onSubmit={handleConfirmReceiveOrder} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Número de Lote (opcional)</label>
                  <input
                    value={receiveLote}
                    onChange={(e) => setReceiveLote(e.target.value)}
                    placeholder=""
                    className="w-full border rounded-lg p-2 text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Fecha de Caducidad (opcional)</label>
                  <input
                    type="date"
                    value={receiveCaducidad}
                    onChange={(e) => setReceiveCaducidad(e.target.value)}
                    placeholder=""
                    className="w-full border rounded-lg p-2 text-sm dark:bg-slate-900 dark:border-slate-700 dark:text-white"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setReceivingOrder(null)} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 font-bold text-sm">
                  Cancelar
                </button>
                <button type="submit" disabled={receivingBusy} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 text-sm disabled:opacity-50">
                  {receivingBusy ? 'Procesando…' : 'Confirmar Entrada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSupplierModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">{editingSupplier ? 'Editar Proveedor' : 'Nuevo Proveedor'}</h3>
              <button type="button" aria-label="Cerrar" onClick={() => { setShowSupplierModal(false); setEditingSupplier(null); }}><X className="w-5 h-5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200" /></button>
            </div>
            <form key={editingSupplier?.id || 'new'} onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await saveSupplier({
                nombre: fd.get('nombre') as string,
                contacto: fd.get('contacto') as string,
                telefono: fd.get('telefono') as string,
                email: fd.get('email') as string,
              }, editingSupplier?.id);
              setShowSupplierModal(false);
              setEditingSupplier(null);
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Nombre de la Empresa</label>
                <input name="nombre" defaultValue={editingSupplier?.nombre || ''} placeholder="" required className="w-full border rounded-lg p-2 dark:bg-slate-900 dark:border-slate-700 dark:text-white" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Contacto</label>
                <input name="contacto" defaultValue={editingSupplier?.contacto || ''} placeholder="" required className="w-full border rounded-lg p-2 dark:bg-slate-900 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Teléfono</label>
                  <input name="telefono" defaultValue={editingSupplier?.telefono || ''} placeholder="" required className="w-full border rounded-lg p-2 dark:bg-slate-900 dark:border-slate-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Email</label>
                  <input name="email" type="email" defaultValue={editingSupplier?.email || ''} placeholder="" required className="w-full border rounded-lg p-2 dark:bg-slate-900 dark:border-slate-700 dark:text-white" />
                </div>
              </div>
              <div className="pt-4 flex justify-end gap-2">
                <button type="button" onClick={() => { setShowSupplierModal(false); setEditingSupplier(null); }} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showOrderModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Nueva Orden de Compra</h3>
              <button type="button" aria-label="Cerrar" onClick={() => setShowOrderModal(false)}><X className="w-5 h-5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200" /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const supId = fd.get('supplierId') as string;
              const sup = suppliers.find(s => s.id === supId);
              
              const items = orderItems.map(it => {
                 const med = medStock.find(m => m.id === it.medId);
                 return {
                   medId: it.medId,
                   medicamento: med?.nombre || 'Desconocido',
                   cantidad: it.cantidad,
                   precioUnitarioEstimado: (med as any)?.costo ? Number((med as any).costo) : 0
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
                  <button type="button" onClick={() => setOrderItems([...orderItems, {medId:'', cantidad:1}])} className="text-xs text-mdc-blue font-bold">+ Agregar Inserto</button>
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
                      <button type="button" aria-label="Quitar medicamento" onClick={() => {
                        setOrderItems(orderItems.filter((_, i) => i !== idx));
                      }} className="text-red-600 dark:text-red-400">
                         <X className="w-4 h-4"/>
                      </button>
                    </div>
                  ))}
                  {orderItems.length === 0 && <p className="text-xs text-slate-600 dark:text-slate-400">Sin items. Agrega uno.</p>}
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setShowOrderModal(false)} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 font-bold">Cancelar</button>
                <button type="submit" disabled={orderItems.length===0} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50">Crear Borrador</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
