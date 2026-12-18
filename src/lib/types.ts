export type Status =
  | "PENDING"
  | "APPROVED"
  | "IN_TRANSIT"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type Warehouse = {
  id: string;
  code: string;
  name: string;
  location: string;
  productCount?: number;
  totalUnits?: number;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  reorderLevel: number;
};

export type StockRow = {
  warehouseId: string;
  productId: string;
  quantity: number;
  reserved: number;
  available: number;
  warehouse?: Warehouse;
  product: Product;
};

export type TransferRow = {
  id: string;
  number: number;
  reference: string;
  status: Status;
  note?: string | null;
  createdAt: string;
  source: Warehouse;
  destination: Warehouse;
  _count?: { items: number };
};
