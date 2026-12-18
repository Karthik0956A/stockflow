CREATE TYPE "Status" AS ENUM ('PENDING', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'REJECTED', 'CANCELLED');

CREATE TABLE "Warehouse" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Product" (
  "id" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "reorderLevel" INTEGER NOT NULL DEFAULT 10,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Stock" (
  "warehouseId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 0,
  "reserved" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "Stock_pkey" PRIMARY KEY ("warehouseId", "productId"),
  CONSTRAINT "stock_valid" CHECK ("quantity" >= 0 AND "reserved" >= 0 AND "reserved" <= "quantity")
);

CREATE TABLE "Transfer" (
  "id" TEXT NOT NULL,
  "number" SERIAL NOT NULL,
  "sourceId" TEXT NOT NULL,
  "destinationId" TEXT NOT NULL,
  "status" "Status" NOT NULL DEFAULT 'PENDING',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Transfer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "different_warehouses" CHECK ("sourceId" <> "destinationId")
);

CREATE TABLE "TransferItem" (
  "transferId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  CONSTRAINT "TransferItem_pkey" PRIMARY KEY ("transferId", "productId"),
  CONSTRAINT "qty_positive" CHECK ("quantity" > 0)
);

CREATE TABLE "StatusHistory" (
  "id" TEXT NOT NULL,
  "transferId" TEXT NOT NULL,
  "fromStatus" "Status",
  "toStatus" "Status" NOT NULL,
  "note" TEXT,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InventoryMovement" (
  "id" TEXT NOT NULL,
  "warehouseId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "change" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "transferId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Warehouse_code_key" ON "Warehouse"("code");
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
CREATE UNIQUE INDEX "Transfer_number_key" ON "Transfer"("number");
CREATE INDEX "Stock_productId_idx" ON "Stock"("productId");
CREATE INDEX "Transfer_status_createdAt_idx" ON "Transfer"("status", "createdAt");
CREATE INDEX "Transfer_sourceId_createdAt_idx" ON "Transfer"("sourceId", "createdAt");
CREATE INDEX "Transfer_destinationId_createdAt_idx" ON "Transfer"("destinationId", "createdAt");
CREATE INDEX "TransferItem_productId_idx" ON "TransferItem"("productId");
CREATE INDEX "StatusHistory_transferId_changedAt_idx" ON "StatusHistory"("transferId", "changedAt");
CREATE INDEX "InventoryMovement_warehouseId_productId_createdAt_idx" ON "InventoryMovement"("warehouseId", "productId", "createdAt");
CREATE INDEX "InventoryMovement_transferId_idx" ON "InventoryMovement"("transferId");

ALTER TABLE "Stock" ADD CONSTRAINT "Stock_warehouseId_fkey"
  FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Stock" ADD CONSTRAINT "Stock_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_sourceId_fkey"
  FOREIGN KEY ("sourceId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_destinationId_fkey"
  FOREIGN KEY ("destinationId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferItem" ADD CONSTRAINT "TransferItem_transferId_fkey"
  FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TransferItem" ADD CONSTRAINT "TransferItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StatusHistory" ADD CONSTRAINT "StatusHistory_transferId_fkey"
  FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_warehouseId_fkey"
  FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_transferId_fkey"
  FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
