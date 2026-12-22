// VIP pass sales belong entirely to DTT Media LLC: no creator share is owed on them.
// Only receipts whose pass was actually granted (applied_at set) count as a sale.
export interface VipReceipt { pass_type: string; amount_usd: number | string | null; applied_at: string | null }
export interface VipSales { total: number; pro_count: number; elite_count: number; pro_total: number; elite_total: number }

export function summarizeVipSales(receipts: VipReceipt[]): VipSales {
  const sales: VipSales = { total: 0, pro_count: 0, elite_count: 0, pro_total: 0, elite_total: 0 };
  for (const receipt of receipts) {
    if (!receipt.applied_at) continue;
    const amount = Number(receipt.amount_usd) || 0;
    if (receipt.pass_type === "PRO_PASS") { sales.pro_count += 1; sales.pro_total += amount; }
    else if (receipt.pass_type === "ELITE_PASS") { sales.elite_count += 1; sales.elite_total += amount; }
    else continue;
    sales.total += amount;
  }
  return sales;
}
