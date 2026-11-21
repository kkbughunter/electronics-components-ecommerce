const money=value=>Math.round((Number(value)+Number.EPSILON)*100)/100;
export function calculateProfit({purchaseCost,sellingPrice,feePercentage=2}){
 const cost=money(purchaseCost||0),selling=money(sellingPrice||0),fee=money(selling*Number(feePercentage||0)/100);
 return {purchaseCost:cost,collectionFee:fee,profit:money(selling-cost-fee)};
}
