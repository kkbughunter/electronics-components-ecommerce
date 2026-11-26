import { downloadBill } from "../shared/api";
import { Button, Feedback } from "../shared/ui";
import { useAction } from "../shared/hooks";
export default function BillDownloadButton({ orderId }) {
  const action = useAction();
  return <div><Button disabled={!orderId || action.busy} onClick={() => action.run(() => downloadBill(orderId), "Bill downloaded")}>Download bill PDF</Button><Feedback {...action} /></div>;
}
