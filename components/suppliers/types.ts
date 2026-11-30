export type Supplier = {
  id: number;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  isActive: boolean;
  _count: { quotations: number; purchaseOrders: number };
};

export const usageOf = (s: Supplier) => s._count.quotations + s._count.purchaseOrders;
