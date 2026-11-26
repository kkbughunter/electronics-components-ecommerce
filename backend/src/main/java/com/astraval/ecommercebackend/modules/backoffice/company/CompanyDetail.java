package com.astraval.ecommercebackend.modules.backoffice.company;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="company_detail") @Data
public class CompanyDetail {
@Id private Long id = 1L;
@Version private Long version;
private String businessName = "Development store";
@Column(length=1000) private String address;
private String stateCode;
private String gstin;
private String phone;
private String email;
private boolean billingEnabled;
private boolean gstRegistered = true;
private String costPolicy = "HIGHEST";
private String invoicePrefix = "VP";
@Column(name="collect_payment_fee",columnDefinition="boolean default true")
private Boolean collectPaymentFee = true;
@Column(name="payment_fee_percentage",precision=5,scale=2,columnDefinition="numeric(5,2) default 2.00")
private BigDecimal paymentFeePercentage = new BigDecimal("2.00");
public boolean isCollectPaymentFee() { return collectPaymentFee == null || collectPaymentFee; }
private long invoiceSequence;
private String financialYear;
@Column(length=1000) private String declaration = "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.";
}
