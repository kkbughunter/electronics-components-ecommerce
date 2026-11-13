import { downloadBill } from "./api";
import { Button, Feedback } from "./ui";
import { useAction } from "./hooks";
export default function BillDownloadButton({ orderId }) {
  const action = useAction();
  return <div><Button disabled={!orderId || action.busy} onClick={() => action.run(() => downloadBill(orderId), "Bill downloaded")}>Download bill PDF</Button><Feedback {...action} /></div>;
}
