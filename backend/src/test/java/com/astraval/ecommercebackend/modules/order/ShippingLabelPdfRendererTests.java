package com.astraval.ecommercebackend.modules.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.junit.jupiter.api.Test;

class ShippingLabelPdfRendererTests {

    private final ShippingLabelPdfRenderer renderer = new ShippingLabelPdfRenderer();

    @Test
    void fivePerA4PageAndSevenLabelsMakeTwoPages() throws Exception {
        var sender = new ShippingLabelPdfRenderer.Sender("Villpo Electronics",
                "6G, BSNL Office Back, Selvamaruthur, Thisayanvilai, Tirunelveli - 627 657, Tamil Nadu, India.",
                "90433 68684");
        List<ShippingLabelPdfRenderer.Label> labels = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            labels.add(new ShippingLabelPdfRenderer.Label("ST Courier / Professional Courier", "VP-" + i,
                    "Customer " + i, "12, Long Street Name, Some Area, Chennai, Tamil Nadu, 600001", "+919000000" + (10 + i)));
        }
        byte[] pdf = renderer.render(sender, labels);

        try (PDDocument document = Loader.loadPDF(pdf)) {
            assertThat(document.getNumberOfPages()).isEqualTo(2);
            assertThat(document.getPage(0).getMediaBox().getWidth()).isEqualTo(PDRectangle.A4.getWidth());
            assertThat(document.getPage(0).getMediaBox().getHeight()).isEqualTo(PDRectangle.A4.getHeight());
        }
    }

    @Test
    void phoneNumbersShowTenDigitsWithIndiaPrefix() {
        assertThat(ShippingLabelPdfRenderer.formatPhone("+91 90433 68684")).isEqualTo("+91 9043368684");
        assertThat(ShippingLabelPdfRenderer.formatPhone("9043368684")).isEqualTo("+91 9043368684");
        assertThat(ShippingLabelPdfRenderer.formatPhone(null)).isEqualTo("-");
    }
}
