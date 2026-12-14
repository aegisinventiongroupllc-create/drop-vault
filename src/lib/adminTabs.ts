/** Admin portal sections; every existing tool stays mounted and is only shown or hidden by tab. */
export const ADMIN_TABS = {
  overview: "Overview & Earnings",
  queue: "ID & Content Queue",
  payouts: "Payouts & Requests",
  logs: "Legal & Activity Logs",
  space: "Space Galaxy Reports",
} as const;
export type AdminTab = keyof typeof ADMIN_TABS;

export function adminTabFrom(value: string | null): AdminTab {
  return value && Object.prototype.hasOwnProperty.call(ADMIN_TABS, value) ? (value as AdminTab) : "overview";
}
