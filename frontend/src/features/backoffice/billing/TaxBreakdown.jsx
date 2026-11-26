import { money } from "../shared/hooks";
export default function TaxBreakdown({ quote }) {
  if (!quote) return null;
  return <dl className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><dt className="mb-2 font-semibold">GST breakdown</dt>
    {(quote.jurisdiction === "ESTIMATED" ? [["GST estimate", quote.tax]] : [["CGST", quote.cgst], ["SGST", quote.sgst], ["UTGST", quote.utgst], ["IGST", quote.igst]]).filter(([, value]) => Number(value) > 0).map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd>{money(value)}</dd></div>)}
    {Number(quote.tax) === 0 && <dd>No GST charged.</dd>}
  </dl>;
}
