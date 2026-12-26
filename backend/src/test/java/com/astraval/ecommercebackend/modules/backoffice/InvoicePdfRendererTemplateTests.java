package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.billing.Invoice;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoicePdfRenderer;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;

import static org.assertj.core.api.Assertions.assertThat;
import java.math.BigDecimal;
import java.util.List;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

class InvoicePdfRendererTemplateTests {
    @Test void generatedInvoiceContainsReferenceTemplateSections() throws Exception {
        var line=new TaxService.Line(1L,"ESP32 Development Board","8517","Nos",2,new BigDecimal("600"),new BigDecimal("600"),BigDecimal.ZERO,
            new BigDecimal("1200"),new BigDecimal("18"),new BigDecimal("108"),new BigDecimal("108"),BigDecimal.ZERO,BigDecimal.ZERO,new BigDecimal("216"),new BigDecimal("1416"));
        var quote=new TaxService.Quote(List.of(line),new BigDecimal("1200"),BigDecimal.ZERO,new BigDecimal("1200"),new BigDecimal("108"),new BigDecimal("108"),BigDecimal.ZERO,BigDecimal.ZERO,new BigDecimal("216"),new BigDecimal("1416"),"CGST_SGST");
        var bill=new InvoiceService.Snapshot("VP/2627/000001","2026-11-21","ORD-0001",new InvoiceService.Seller("Villpo Electronics","Chennai, Tamil Nadu","33","33ABCDE1234F1Z5","9000000000","billing@example.com","We declare that this invoice shows the actual price of the goods described."),
            "Customer Name","Coimbatore, Tamil Nadu","", "33",quote,new BigDecimal("50"),new BigDecimal("1466"),false,"PAID","Coimbatore, Tamil Nadu",
            "9876543210","customer@example.com","Receiver Name","9123456780");

        try(var pdf=Loader.loadPDF(new InvoicePdfRenderer().render(bill,new InvoicePdfRenderer.PrintDetails("ST Courier","AWB12345","Razorpay","pay_ABC123")))){
            String text=new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Tax Invoice","Invoice No.","Buyer's Order No.","Description of goods","Amount Chargeable (in words)",
                "HSN/SAC","Central Tax","State/UT Tax","Declaration","Authorised Signatory","This is a Computer Generated Invoice");
            assertThat(text).contains("9% 108.00 9% 108.00").doesNotContain("Standard Delivery","India delivery policy");
            // Shop and customer contact details, and the shipment from the order.
            assertThat(text).contains("Phone: 9000000000","billing@example.com","Buyer (Bill to)","Phone: 9876543210","customer@example.com",
                "Consignee (Ship to)","Receiver Name","Phone: 9123456780","ST Courier","AWB12345","21-Nov-2026",
                "Online · Razorpay","Payment ID","pay_ABC123");
            // An intra-state bill has no Integrated Tax columns.
            assertThat(text).doesNotContain("Integrated Tax");
        }
    }

    @Test void declarationKeepsTheLinesTypedInSettingsAndOfflineBillsShowNoPaymentId() throws Exception {
        var quote=new TaxService().calculate(List.of(new TaxService.Input(1L,"Sensor","9031","Nos",1,new BigDecimal("100"),new BigDecimal("100"),new BigDecimal("18"),BigDecimal.ONE)),
            BigDecimal.ZERO,"33","33");
        String declaration="Goods once sold will not be taken back.\n\nWarranty: 6 months from the invoice date.\nSubject to Chennai jurisdiction.";
        var bill=new InvoiceService.Snapshot("VP/2627/000003","2026-11-21","ORD-0003",new InvoiceService.Seller("Villpo Electronics","Chennai","33","33ABCDE1234F1Z5",null,null,declaration),
            "Buyer","Chennai",null,"33",quote,BigDecimal.ZERO,quote.total(),false,"PAID","Chennai",null,null,null,null);
        try(var pdf=Loader.loadPDF(new InvoicePdfRenderer().render(bill))){
            String text=new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Goods once sold will not be taken back.","Warranty: 6 months from the invoice date.","Subject to Chennai jurisdiction.")
                .doesNotContain("taken back. Warranty","invoice date. Subject","Payment ID","Online ·");
        }
    }

    @Test void interStateSummaryShowsOnlyIntegratedTax() throws Exception {
        var quote=new TaxService().calculate(List.of(new TaxService.Input(1L,"Sensor","9031","Nos",1,new BigDecimal("100"),new BigDecimal("100"),new BigDecimal("18"),BigDecimal.ONE)),
            BigDecimal.ZERO,"33","29");
        var bill=new InvoiceService.Snapshot("VP/2627/000002","2026-11-21","ORD-0002",new InvoiceService.Seller("Villpo Electronics","Chennai","33","33ABCDE1234F1Z5",null,null,"Declaration"),
            "Buyer","Bengaluru, Karnataka",null,"29",quote,BigDecimal.ZERO,quote.total(),false,"PAID","Bengaluru, Karnataka",null,null,null,null);
        try(var pdf=Loader.loadPDF(new InvoicePdfRenderer().render(bill))){
            String text=new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Integrated Tax","18% 18.00 18.00").doesNotContain("Central Tax","State/UT Tax");
        }
    }
}
