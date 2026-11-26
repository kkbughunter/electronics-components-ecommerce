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
            "Customer Name","Coimbatore, Tamil Nadu","", "33",quote,new BigDecimal("50"),new BigDecimal("1466"),false,"PAID","Coimbatore, Tamil Nadu");

        try(var pdf=Loader.loadPDF(new InvoicePdfRenderer().render(bill))){
            String text=new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Tax Invoice","Invoice No.","Buyer's Order No.","Description of goods","Amount Chargeable (in words)",
                "HSN/SAC","Central Tax","State/UT Tax","Declaration","Authorised Signatory","This is a Computer Generated Invoice");
            assertThat(text).contains("9% 108.00 9% 108.00").doesNotContain("Standard Delivery","India delivery policy");
        }
    }
}
