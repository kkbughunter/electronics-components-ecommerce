package com.astraval.ecommercebackend.modules.order;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.stereotype.Component;

/** Renders A4 courier labels, five per page, in the sheet layout used for dispatch. */
@Component
public class ShippingLabelPdfRenderer {

    public record Sender(String name, String address, String phone) {}

    public record Label(String courier, String orderNumber, String toName, String toAddress, String toPhone) {}

    private static final int LABELS_PER_PAGE = 5;
    private static final float MARGIN = 18f;
    private static final float GAP = 6f;
    private static final float HEADER_HEIGHT = 22f;
    private static final float PAD = 6f;
    private static final float BODY_SIZE = 10.5f;
    private static final float HEADING_SIZE = 11.5f;
    private static final float LEADING = 13.5f;

    public byte[] render(Sender sender, List<Label> labels) {
        try (var document = new PDDocument();
                var fontStream = getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf");
                var bytes = new ByteArrayOutputStream()) {
            if (fontStream == null) {
                throw new IllegalStateException("Label font is missing from the application resources");
            }
            var font = PDType0Font.load(document, fontStream);
            PDRectangle page = PDRectangle.A4;
            float labelHeight = (page.getHeight() - 2 * MARGIN - (LABELS_PER_PAGE - 1) * GAP) / LABELS_PER_PAGE;
            float width = page.getWidth() - 2 * MARGIN;
            for (int start = 0; start < labels.size(); start += LABELS_PER_PAGE) {
                var pdfPage = new PDPage(page);
                document.addPage(pdfPage);
                try (var content = new PDPageContentStream(document, pdfPage)) {
                    for (int i = 0; i < LABELS_PER_PAGE && start + i < labels.size(); i++) {
                        float bottom = page.getHeight() - MARGIN - (i + 1) * labelHeight - i * GAP;
                        drawLabel(content, font, labels.get(start + i), sender, MARGIN, bottom, width, labelHeight);
                    }
                }
            }
            document.save(bytes);
            return bytes.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to render shipping labels", ex);
        }
    }

    private void drawLabel(PDPageContentStream content, PDType0Font font, Label label, Sender sender,
            float x, float bottom, float width, float height) throws IOException {
        float top = bottom + height;
        float half = width / 2;
        float headerBottom = top - HEADER_HEIGHT;

        content.setLineWidth(0.8f);
        content.addRect(x, bottom, width, height);
        content.moveTo(x, headerBottom);
        content.lineTo(x + width, headerBottom);
        content.moveTo(x + half, bottom);
        content.lineTo(x + half, headerBottom);
        content.stroke();

        writeLine(content, font, HEADING_SIZE, x + PAD, headerBottom + 7,
                safe(font, label.courier() == null ? "Courier not selected" : label.courier()));
        writeLine(content, font, HEADING_SIZE, x + half + PAD, headerBottom + 7,
                safe(font, "Order No: " + label.orderNumber()));

        float textTop = headerBottom - PAD - HEADING_SIZE;
        List<String> from = new ArrayList<>();
        from.add("From:");
        from.add(sender.name() == null ? "" : sender.name());
        from.addAll(wrap(font, BODY_SIZE, sender.address(), half - 2 * PAD));
        from.add("Mobile No: " + formatPhone(sender.phone()));
        writeBlock(content, font, x + PAD, textTop, bottom + PAD, from);

        List<String> to = new ArrayList<>();
        to.add("TO:");
        to.add(label.toName() == null ? "-" : label.toName());
        to.addAll(wrap(font, BODY_SIZE, label.toAddress(), half - 2 * PAD));
        to.add("Mobile No: " + formatPhone(label.toPhone()));
        writeBlock(content, font, x + half + PAD, textTop, bottom + PAD, to);
    }

    private void writeBlock(PDPageContentStream content, PDType0Font font, float x, float top, float floor,
            List<String> lines) throws IOException {
        float y = top;
        for (int i = 0; i < lines.size(); i++) {
            if (y < floor) break; // Never draw outside the label box.
            boolean heading = i == 0 && lines.get(0).endsWith(":");
            float size = heading ? HEADING_SIZE : BODY_SIZE;
            writeLine(content, font, size, x, y, safe(font, lines.get(i)));
            y -= LEADING;
        }
    }

    private void writeLine(PDPageContentStream content, PDType0Font font, float size, float x, float y, String text)
            throws IOException {
        content.beginText();
        content.setFont(font, size);
        content.newLineAtOffset(x, y);
        content.showText(text);
        content.endText();
    }

    private List<String> wrap(PDType0Font font, float size, String text, float maxWidth) throws IOException {
        List<String> lines = new ArrayList<>();
        if (text == null || text.isBlank()) return lines;
        StringBuilder line = new StringBuilder();
        for (String word : text.trim().split("\\s+")) {
            String candidate = line.isEmpty() ? word : line + " " + word;
            if (textWidth(font, size, candidate) <= maxWidth) {
                line.setLength(0);
                line.append(candidate);
            } else {
                if (!line.isEmpty()) lines.add(line.toString());
                line.setLength(0);
                line.append(word);
            }
        }
        if (!line.isEmpty()) lines.add(line.toString());
        return lines;
    }

    private float textWidth(PDType0Font font, float size, String text) throws IOException {
        return font.getStringWidth(text) / 1000f * size;
    }

    /** Replaces characters the bundled font cannot draw so one unusual character cannot fail the sheet. */
    private String safe(PDType0Font font, String text) throws IOException {
        if (text == null) return "";
        StringBuilder out = new StringBuilder();
        for (int cp : text.codePoints().toArray()) {
            if (cp == '\n' || cp == '\r' || cp == '\t') {
                out.append(' ');
                continue;
            }
            try {
                font.encode(new String(Character.toChars(cp)));
                out.appendCodePoint(cp);
            } catch (IllegalArgumentException ex) {
                out.append('?');
            }
        }
        return out.toString().trim();
    }

    static String formatPhone(String phone) {
        if (phone == null) return "-";
        String digits = phone.replaceAll("\\D", "");
        if (digits.isEmpty()) return "-";
        if (digits.length() > 10) digits = digits.substring(digits.length() - 10);
        return "+91 " + digits;
    }
}
