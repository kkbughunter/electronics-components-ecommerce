import { useParams } from "react-router-dom";
import ProductDetailView from "../../product/views/ProductDetailView";
import { useData } from "../../backoffice/shared/hooks";
import { calculateProfit } from "../utils/profitCalculator";
export default function AdminUpdateProductView(){
 const {productId}=useParams(),policy=useData(`/admin/products/${productId}/profit-policy`),value=policy.data?calculateProfit({purchaseCost:policy.data.purchaseCost,sellingPrice:policy.data.sellingPrice,feePercentage:policy.data.feePercentage}):null;
 return <><div className="border-b border-blue-200 bg-blue-50 px-5 py-3 text-sm"><strong>Profit calculator</strong>{value?<span className="ml-4">{policy.data.costPolicy} policy cost ₹{value.purchaseCost.toFixed(2)} + fee ₹{value.collectionFee.toFixed(2)} ({Number(policy.data.feePercentage)}%) → estimated profit ₹{value.profit.toFixed(2)}</span>:<span className="ml-4">Loading policy cost…</span>}</div><ProductDetailView initialEditMode /></>;
}
