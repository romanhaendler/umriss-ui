import { useState } from "react";
import type { MouseEvent } from "react";
import { Stack, Text } from "@umriss-ui/core";
import { useTable } from "../../../src";

export const title = "A row with a page of its own";
export const lead = "`rowHref` makes the row header a link, and the whole row follows it: a click, Ctrl or Cmd with a click and the middle button. A row without an address stays plain. The second table hands the link to a router with `renderRowLink`.";

interface Order {
  id: string;
  customer: string;
  state: string;
}

const ORDERS: Order[] = [
  { id: "A-1041", customer: "Northfold", state: "Open" },
  { id: "A-1042", customer: "Ferrow", state: "Shipped" },
  { id: "A-1043", customer: "Quillon", state: "Draft" },
];

/* A draft has no page yet. */
const address = (order: Order) => (order.state === "Draft" ? undefined : `#order-${order.id}`);

export default function ARowWithAPage() {
  const [page, setPage] = useState<string | null>(null);
  const plain = useTable(ORDERS, { rowKey: (o) => o.id });
  const routed = useTable(ORDERS, { rowKey: (o) => o.id });

  /* What a router's own link does: a plain click stays in the application, one
     with a modifier key is the browser's. */
  const route = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPage(href);
  };

  return (
    <Stack gap={4}>
      <plain.Table aria-label="Orders" rowHref={address}>
        <plain.Column value="id" label="Order" rowHeader />
        <plain.Column value="customer" label="Customer" />
        <plain.Column value="state" label="State" />
      </plain.Table>
      <routed.Table
        aria-label="Orders, routed"
        rowHref={address}
        renderRowLink={(props) => <a {...props} onClick={(event) => route(event, props.href)} />}
      >
        <routed.Column value="id" label="Order" rowHeader />
        <routed.Column value="customer" label="Customer" />
        <routed.Column value="state" label="State" />
      </routed.Table>
      <Text size="xs" tone="muted">
        {page ? `The router shows ${page}.` : "The router has not moved."}
      </Text>
    </Stack>
  );
}
