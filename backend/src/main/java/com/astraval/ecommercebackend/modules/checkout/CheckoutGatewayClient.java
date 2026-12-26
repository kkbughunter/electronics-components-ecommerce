package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;
import com.fasterxml.jackson.databind.*;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.modules.payment.*;

@Component
public class CheckoutGatewayClient {
    private final RazorpayProperties razorpay;
    private final CashfreeProperties cashfree;
    private final CashfreeGatewayClient cashfreeClient;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public CheckoutGatewayClient(RazorpayProperties razorpay, CashfreeProperties cashfree,
            CashfreeGatewayClient cashfreeClient, ObjectMapper json) {
        this.razorpay=razorpay; this.cashfree=cashfree; this.cashfreeClient=cashfreeClient; this.json=json;
    }

    public record Session(String gatewayOrderId, String paymentSessionId) {}
    public record PaidPayment(String id, BigDecimal fee, BigDecimal feeGst) {}

    public Session create(CheckoutSession checkout, String phone) {
        if (checkout.getGateway() == PaymentGateway.CASHFREE) {
            String id = "cf_" + checkout.getId().replace("-", "");
            var result = cashfreeClient.create(Map.of("order_id", id, "order_amount", checkout.getAmount(),
                    "order_currency", checkout.getCurrency(),
                    "order_expiry_time", checkout.getCreatedAt().plusMinutes(12).atZone(java.time.ZoneId.systemDefault())
                            .toOffsetDateTime().toString(),
                    "customer_details", Map.of("customer_id", checkout.getUserId().toString(), "customer_phone", phone)));
            if (!id.equals(result.path("order_id").asText()) || result.path("payment_session_id").asText().isBlank())
                throw new BadRequestException("Cashfree returned an invalid payment session");
            return new Session(id, result.path("payment_session_id").asText());
        }
        var result = razorpayRequest("/v1/orders", Map.of("amount", subunits(checkout.getAmount()),
                "currency", checkout.getCurrency(), "receipt", checkout.getId(),
                "notes", Map.of("checkoutId", checkout.getId())));
        if (result.path("id").asText().isBlank()) throw new BadRequestException("Razorpay returned an invalid payment session");
        return new Session(result.path("id").asText(), null);
    }

    /** A signature or an authorized payment alone is not proof of completed payment. */
    public Optional<PaidPayment> capturedPayment(CheckoutSession checkout) {
        boolean isCashfree = checkout.getGateway() == PaymentGateway.CASHFREE;
        String id = checkout.getGatewayOrderId();
        if (id == null || !id.matches("[a-zA-Z0-9_-]+")) throw new BadRequestException("Invalid payment session");
        JsonNode payments = isCashfree ? cashfreeClient.payments(id)
                : razorpayRequest("/v1/orders/" + id + "/payments", null).path("items");
        if (!payments.isArray()) throw new BadRequestException("Invalid payment provider response");
        for (var payment : payments) {
            if (!(isCashfree ? "SUCCESS".equals(payment.path("payment_status").asText())
                    : "captured".equals(payment.path("status").asText()))) continue;
            String paymentId = payment.path(isCashfree ? "cf_payment_id" : "id").asText();
            JsonNode amount = payment.path(isCashfree ? "payment_amount" : "amount");
            BigDecimal expected = isCashfree ? checkout.getAmount() : checkout.getAmount().movePointRight(2);
            if (paymentId.isBlank() || !amount.isNumber() || expected.compareTo(amount.decimalValue()) != 0
                    || !checkout.getCurrency().equals(payment.path(isCashfree ? "payment_currency" : "currency").asText())
                    || (!isCashfree && !id.equals(payment.path("order_id").asText())))
                throw new BadRequestException("Payment amount, currency or reference does not match checkout");
            return Optional.of(isCashfree ? new PaidPayment(paymentId, BigDecimal.ZERO, BigDecimal.ZERO)
                    : new PaidPayment(paymentId, rupees(payment.path("fee")), rupees(payment.path("tax"))));
        }
        return Optional.empty();
    }

    /**
     * Razorpay's fee (including its GST) and that GST for one payment, in rupees. Razorpay often fills them in
     * only after capture, so a payment confirmed at checkout can have none yet: those are null, not zero.
     */
    public PaidPayment razorpayFees(String paymentId) {
        if (paymentId == null || !paymentId.matches("pay_[a-zA-Z0-9]+")) throw new BadRequestException("Invalid Razorpay payment ID");
        var payment = razorpayRequest("/v1/payments/" + paymentId, null);
        if (!paymentId.equals(payment.path("id").asText())) throw new BadRequestException("Invalid payment provider response");
        return new PaidPayment(paymentId, rupees(payment.path("fee")), rupees(payment.path("tax")));
    }
    private static BigDecimal rupees(JsonNode paise) { return paise.isNumber() ? paise.decimalValue().movePointLeft(2) : null; }

    public String keyId() { return razorpay.getKeyId(); }
    public String cashfreeMode() { return cashfree.getMode(); }
    public static long subunits(BigDecimal value) { return value.movePointRight(2).longValueExact(); }

    public void verifyRazorpayWebhook(String signature, String body) {
        verifySignature(signature, body, razorpay.getWebhookSecret(), false);
    }
    public void verifyCashfreeWebhook(String signature, String timestamp, String body) {
        if (timestamp == null || timestamp.isBlank()) throw new UnauthorizedException("Missing webhook timestamp");
        verifySignature(signature, timestamp + body, cashfree.getClientSecret(), true);
    }
    private void verifySignature(String signature, String body, String secret, boolean base64) {
        if (signature == null || secret == null || secret.isBlank()) throw new UnauthorizedException("Missing webhook signature or configuration");
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] actual = base64 ? Base64.getDecoder().decode(signature) : HexFormat.of().parseHex(signature);
            if (!MessageDigest.isEqual(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)), actual))
                throw new UnauthorizedException("Invalid webhook signature");
        } catch (UnauthorizedException ex) { throw ex; }
        catch (Exception ex) { throw new UnauthorizedException("Invalid webhook signature"); }
    }

    private JsonNode razorpayRequest(String path, Map<String,Object> body) {
        if (razorpay.getKeyId() == null || razorpay.getKeyId().isBlank()
                || razorpay.getKeySecret() == null || razorpay.getKeySecret().isBlank())
            throw new BadRequestException("Razorpay credentials are not configured");
        try {
            String base = razorpay.getApiBaseUrl();
            if (base == null || base.isBlank()) base = "https://api.razorpay.com";
            var auth = Base64.getEncoder().encodeToString((razorpay.getKeyId()+":"+razorpay.getKeySecret()).getBytes(StandardCharsets.UTF_8));
            var request = HttpRequest.newBuilder(URI.create(base.replaceAll("/+$", "") + path))
                    .timeout(Duration.ofMillis(razorpay.getCreateOrderTimeoutMs()))
                    .header("Authorization", "Basic " + auth).header("Content-Type", "application/json");
            if (body == null) request.GET();
            else request.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) throw new BadRequestException("Unable to contact Razorpay. Check payment status before retrying.");
            return json.readTree(response.body());
        } catch (BadRequestException ex) { throw ex; }
        catch (InterruptedException ex) { Thread.currentThread().interrupt(); throw new BadRequestException("Payment request interrupted. Check payment status before retrying."); }
        catch (Exception ex) { throw new BadRequestException("Unable to contact Razorpay. Check payment status before retrying."); }
    }
}
