import test from "node:test";import assert from "node:assert/strict";import { calculateProfit } from "./profitCalculator.js";
test("profit always includes configured collection fee even when customer collection is disabled",()=>{
 const value=calculateProfit({purchaseCost:80,sellingPrice:100,feePercentage:2});
 assert.deepEqual(value,{purchaseCost:80,collectionFee:2,profit:18});
});
test("profit calculator rounds money to two decimals",()=>assert.equal(calculateProfit({purchaseCost:10.111,sellingPrice:12.345,feePercentage:2}).profit,1.99));
