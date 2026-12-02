package com.astraval.ecommercebackend.modules.backoffice.finance;

/** Cash direction and profit effect are independent: purchasing inventory is not an operating expense. */
public enum FinanceCategory {
    OTHER_INCOME("Other income",1,1),
    SHIPPING("Customer delivery expense",-1,-1),
    PURCHASE_FREIGHT("Purchase delivery expense",-1,-1),
    PACKAGING("Packaging",-1,-1), RENT("Rent",-1,-1), SALARY("Salary",-1,-1),
    MARKETING("Marketing",-1,-1), UTILITIES("Utilities",-1,-1),
    GATEWAY_FEE("Additional gateway fee / tax",-1,-1), OTHER_EXPENSE("Other expense",-1,-1),
    PURCHASE_PAYMENT("Supplier payment (cash only)",-1,0), WALLET_TOPUP("Courier wallet top-up (cash only)",-1,0),
    CAPITAL_IN("Owner capital (cash only)",1,0), DRAWING("Owner withdrawal (cash only)",-1,0),
    SUPPLIER_REFUND("Supplier refund (cash only)",1,0);

    public final String label;
    public final int cashDirection,profitEffect;
    FinanceCategory(String label,int cashDirection,int profitEffect){this.label=label;this.cashDirection=cashDirection;this.profitEffect=profitEffect;}
}
