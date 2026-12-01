import type { CustomRequestRow } from "@/hooks/useCustomRequests";

/** Display existing paid deadlines only; the customer's calendar never assigns or changes them. */
export function scheduledCustomerRequests(requests: CustomRequestRow[]) {
  return requests.filter(request => request.status === "paid" && request.fulfillment_deadline && Number.isFinite(Date.parse(request.fulfillment_deadline)))
    .sort((a, b) => Date.parse(a.fulfillment_deadline ?? "") - Date.parse(b.fulfillment_deadline ?? ""));
}