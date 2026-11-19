export interface Supplier {
  id: string;
  nombre: string;
  contacto: string;
  telefono: string;
  email: string;
  rfc?: string;
  direccion?: string;
  tiempoEntregaDias?: number;
  notas?: string;
  createdAt: string;
  updatedAt: string;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}

export interface PurchaseOrderItem {
  medId: string;
  medicamento: string;
  cantidad: number;
  precioUnitarioEstimado?: number;
}

export type PurchaseOrderStatus = 'Borrador' | 'Enviada' | 'Recibida Parcial' | 'Completada' | 'Cancelada';

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierNombre: string;
  items: PurchaseOrderItem[];
  status: PurchaseOrderStatus;
  requestedBy: string; // Nombre de quien la crea
  requestedByUid: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  receivedAt?: string;
  receivedBy?: string;
  notes?: string;
  totalEstimado?: number;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}
