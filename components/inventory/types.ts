export type StockRow = {
  id: number; itemId: number; locationId: number;
  onHand: string; reserved: string; available: string;
  item: { name: string; reorderPoint: string; unit: { abbreviation: string } };
  location: { name: string };
};
export type StockLookups = {
  items: { id: number; name: string; unit: { abbreviation: string } }[];
  locations: { id: number; name: string }[];
};
export type Item = {
  id: number; sku: string; name: string; description: string | null;
  categoryId: number; unitId: number; reorderPoint: string; reorderQty: string; isActive: boolean;
  category: { name: string }; unit: { name: string; abbreviation: string };
};
export type ItemLookups = {
  categories: { id: number; name: string }[];
  units: { id: number; name: string; abbreviation: string }[];
};