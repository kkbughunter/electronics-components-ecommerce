package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;
import com.astraval.ecommercebackend.modules.backoffice.vendor.Vendor;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistory;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistoryRepository;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPrice;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;
import java.math.*;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;

@Service @Transactional
public class PurchasingService {
    private final VendorRepository vendors; private final VendorProductPriceRepository prices;
    private final PurchaseOrderRepository orders;private final PurchaseReceiptRepository receipts;
    private final InventoryService stock;private final CompanyService company;private final SecurityUtil security;private final ObjectMapper json;
    private final VendorPriceHistoryRepository priceHistory;
    public PurchasingService(VendorRepository vendors,VendorProductPriceRepository prices,PurchaseOrderRepository orders,
        PurchaseReceiptRepository receipts,InventoryService stock,CompanyService company,SecurityUtil security,ObjectMapper json,VendorPriceHistoryRepository priceHistory) {
        this.vendors=vendors;this.prices=prices;this.orders=orders;this.receipts=receipts;this.stock=stock;this.company=company;this.security=security;this.json=json;this.priceHistory=priceHistory;
    }
    public Long actor() {return Long.valueOf(security.getCurrentSub());}
    public List<Vendor> vendors() {return vendors.findAll(Sort.by("name"));}
    public Vendor saveVendor(Long id,VendorInput data) {
        var value=id==null?new Vendor():vendors.findById(id).orElseThrow(()->new ResourceNotFoundException("Vendor not found"));
        value.setName(data.name().trim());value.setContactName(data.contactName());value.setEmail(data.email());value.setPhone(data.phone());
        value.setAddress(data.address());value.setStateCode(States.code(data.stateCode()));value.setGstin(data.gstin());value.setActive(data.active());return vendors.save(value);
    }
    public List<VendorProductPrice> prices(Long vendorId) {if(!vendors.existsById(vendorId))throw new ResourceNotFoundException("Vendor not found");return prices.findByVendorIdOrderByIdAsc(vendorId);}
    public VendorProductPrice savePrice(Long vendorId,VendorPriceInput data) {
        vendor(vendorId); var product=stock.lock(List.of(data.productId())).get(data.productId());
        stock.preserveOpening(product,actor());
        var value=prices.findByVendorIdAndProductId(vendorId,data.productId()).orElseGet(VendorProductPrice::new);
        BigDecimal oldUnitPrice=value.getUnitPrice();
        value.setVendorId(vendorId);value.setProductId(data.productId());value.setVendorProductName(data.vendorProductName());value.setUnit(data.unit());
        value.setPiecesPerUnit(data.piecesPerUnit());value.setUnitPrice(data.unitPrice());value.setActive(data.active());value.setUpdatedAt(LocalDateTime.now());
        company.recordQuote(product,data.unitPrice().divide(BigDecimal.valueOf(data.piecesPerUnit()),4,RoundingMode.HALF_UP));
        if(oldUnitPrice==null||oldUnitPrice.compareTo(data.unitPrice())!=0){var h=new VendorPriceHistory();h.setVendorId(vendorId);h.setProductId(data.productId());h.setOldUnitPrice(oldUnitPrice);h.setNewUnitPrice(data.unitPrice());h.setChangedBy(actor());priceHistory.save(h);}
        return prices.save(value);
    }
    public Page<PurchaseOrder> list(int page) {
        var result=orders.findAll(PageRequest.of(Math.max(0,page),30,Sort.by(Sort.Direction.DESC,"id")));
        result.forEach(o->o.getItems().size());return result;
    }
    public PurchaseOrder get(Long id) {var order=orders.findById(id).orElseThrow(()->new ResourceNotFoundException("Purchase order not found"));order.getItems().size();return order;}
    public PurchaseOrder save(Long id,PoInput data) {
        var supplier=vendor(data.vendorId());
        var order=id==null?new PurchaseOrder():locked(id);
        if(!"DRAFT".equals(order.getStatus()))throw new BadRequestException("Only a draft purchase order can be edited");
        var products=stock.lock(data.items().stream().map(PoLine::productId).toList());
        var seen=new HashSet<Long>();order.getItems().clear();BigDecimal total=BigDecimal.ZERO;
        for(var row:data.items()) {
            if(!seen.add(row.productId()))throw new BadRequestException("Duplicate purchase-order product");
            mapping(data.vendorId(),row.productId());
            var item=new PurchaseOrderItem();item.setProductId(row.productId());item.setProductName(products.get(row.productId()).getName());
            item.setQuantity(row.quantity());item.setUnit(row.unit());item.setPiecesPerUnit(row.piecesPerUnit());item.setOrderedPieces(pieces(row.quantity(),row.piecesPerUnit()));
            item.setUnitPrice(row.unitPrice());item.setTotal(TaxService.money(row.unitPrice().multiply(BigDecimal.valueOf(row.quantity()))));
            total=total.add(item.getTotal());order.getItems().add(item);
        }
        order.setVendorId(supplier.getId());order.setVendorName(supplier.getName());order.setExpectedDate(data.expectedDate());order.setNotes(data.notes());order.setTotal(total);
        if(id==null)order.setCreatedBy(actor());orders.saveAndFlush(order);if(order.getNumber()==null)order.setNumber("PO-"+String.format("%08d",order.getId()));return order;
    }
    public PurchaseOrder place(Long id,PlacePurchaseInput input) {
        String fingerprint=hash(input);
        if(id==null) {
            var previous=orders.findByCreationRequestKey(input.requestKey());
            if(previous.isPresent()) {
                if(!fingerprint.equals(previous.get().getCreationRequestHash()))throw new BadRequestException("Order request key already used with different details");
                previous.get().getItems().size();return previous.get();
            }
        } else {
            var existing=locked(id);
            if(!Objects.equals(existing.getVersion(),input.version()))throw new BadRequestException("Purchase order changed; reload before editing");
            if(existing.getReceiptCount()!=0 || !Set.of("DRAFT","ORDERED").contains(existing.getStatus()))throw new BadRequestException("Only unreceived orders can be edited");
            existing.setStatus("DRAFT");
        }
        var data=input.order();
        stock.lock(data.items().stream().map(PoLine::productId).toList());
        for(var line:data.items()) {
            if(line.piecesPerUnit()!=1 || !"PCS".equals(line.unit()))throw new BadRequestException("Purchase quantities must be individual pieces");
            mapping(data.vendorId(),line.productId());
            var mapped=prices.findByVendorIdAndProductId(data.vendorId(),line.productId()).orElseThrow();
            savePrice(data.vendorId(),new VendorPriceInput(line.productId(),mapped.getVendorProductName(),"PCS",1,line.unitPrice(),true));
        }
        var order=save(id,data);
        order.setDeliveryPrice(input.deliveryPrice());order.setTotal(order.getTotal().add(input.deliveryPrice()));
        if(id==null){order.setCreationRequestKey(input.requestKey());order.setCreationRequestHash(fingerprint);}
        order.setStatus("ORDERED");orders.flush();
        if(input.markReceived()) {
            var lines=order.getItems().stream().map(line->new ReceiveLine(line.getId(),line.getProductId(),line.getQuantity(),"PCS",1,line.getQuantity(),line.getUnitPrice())).toList();
            receive(order.getId(),new ReceiveInput("po-receive-"+order.getId(),order.getVersion(),null,null,false,lines));
        }
        return order;
    }
    public PurchaseOrder submit(Long id) {var order=locked(id);if(!"DRAFT".equals(order.getStatus()))throw new BadRequestException("Only a draft can be submitted");vendor(order.getVendorId());order.setStatus("ORDERED");return order;}
    public PurchaseReceipt receive(Long id,ReceiveInput data) {
        var order=locked(id);String hash=hash(data);
        var previous=receipts.findByRequestKey(data.requestKey());
        if(previous.isPresent()) {
            var receipt=previous.get();if(!receipt.getPurchaseOrderId().equals(id)||!hash.equals(receipt.getRequestHash()))throw new BadRequestException("Receipt key is already used with different data");
            receipt.getItems().size();return receipt;
        }
        if(!Objects.equals(order.getVersion(),data.version()))throw new BadRequestException("Purchase order changed; reload it before receiving");
        if(!Set.of("ORDERED","PARTIALLY_RECEIVED").contains(order.getStatus()))throw new BadRequestException("This purchase order is not open for receiving");
        vendor(order.getVendorId());
        var products=stock.lock(data.items().stream().map(ReceiveLine::productId).toList());var seen=new HashSet<Long>();
        var receipt=new PurchaseReceipt();receipt.setPurchaseOrderId(id);receipt.setRequestKey(data.requestKey());receipt.setRequestHash(hash);receipt.setNote(data.note());
        receipt.setSupplierBillNumber(data.supplierBillNumber());receipt.setCreatedBy(actor());
        for(var row:data.items()) {
            if(!seen.add(row.purchaseOrderItemId()))throw new BadRequestException("Receive each purchase-order line only once per receipt");
            var original=order.getItems().stream().filter(item->item.getId().equals(row.purchaseOrderItemId())).findFirst().orElseThrow(()->new BadRequestException("Purchase-order line not found"));
            if(row.fulfilledOrderedPieces()>original.getOrderedPieces()-original.getFulfilledPieces())throw new BadRequestException("Received quantity exceeds the outstanding ordered pieces");
            mapping(order.getVendorId(),row.productId());int received=pieces(row.quantity(),row.piecesPerUnit());
            if(original.getProductId().equals(row.productId()) && received!=row.fulfilledOrderedPieces())throw new BadRequestException("Received and fulfilled pieces must match for the same product");
            if((!original.getProductId().equals(row.productId()) || original.getUnitPrice().compareTo(row.unitPrice())!=0 || original.getPiecesPerUnit()!=row.piecesPerUnit() || !original.getUnit().equalsIgnoreCase(row.unit())) && (data.note()==null||data.note().isBlank()))
                throw new BadRequestException("Explain changes to the received product, unit or price");
            var product=products.get(row.productId());var line=new PurchaseReceiptItem();line.setPurchaseOrderItemId(original.getId());line.setProductId(row.productId());line.setProductName(product.getName());
            line.setQuantity(row.quantity());line.setUnit(row.unit());line.setPiecesPerUnit(row.piecesPerUnit());line.setReceivedPieces(received);line.setFulfilledOrderedPieces(row.fulfilledOrderedPieces());
            line.setUnitPrice(row.unitPrice());line.setTotal(TaxService.money(row.unitPrice().multiply(BigDecimal.valueOf(row.quantity()))));receipt.getItems().add(line);
            var perPiece=row.unitPrice().divide(BigDecimal.valueOf(row.piecesPerUnit()),4,RoundingMode.HALF_UP);
            stock.receive(product,received,perPiece,data.requestKey()+"-"+original.getId(),actor(),order.getId(),order.getVendorId());
            product.setLatestPurchaseCost(perPiece);company.recordQuote(product,perPiece);
            original.setFulfilledPieces(original.getFulfilledPieces()+row.fulfilledOrderedPieces());
        }
        boolean complete=order.getItems().stream().allMatch(item->item.getOrderedPieces()==item.getFulfilledPieces());
        if(data.closeRemaining()&&!complete&&(data.note()==null||data.note().isBlank()))throw new BadRequestException("A reason is required to close an unreceived balance");
        order.setReceiptCount(Math.addExact(order.getReceiptCount(),1));
        order.setStatus(complete?"RECEIVED":data.closeRemaining()?"CLOSED":"PARTIALLY_RECEIVED");return receipts.saveAndFlush(receipt);
    }
    public List<PurchaseReceipt> receipts(Long id) {get(id);var result=receipts.findByPurchaseOrderIdOrderByIdDesc(id);result.forEach(r->r.getItems().size());return result;}
    public PurchaseOrder close(Long id,String reason) {
        var order=locked(id);if(reason==null||reason.isBlank())throw new BadRequestException("Provide a closing reason");
        if(!Set.of("DRAFT","ORDERED","PARTIALLY_RECEIVED").contains(order.getStatus()))throw new BadRequestException("Order already closed");
        order.setStatus("CLOSED");order.setNotes((order.getNotes()==null?"":order.getNotes()+"\n")+reason);return order;
    }
    public String hash(Object request) {
        try {return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(request)));}
        catch(Exception ex){throw new IllegalStateException(ex);}
    }
    private Vendor vendor(Long id) {var value=vendors.findById(id).orElseThrow(()->new ResourceNotFoundException("Vendor not found"));if(!value.isActive())throw new BadRequestException("Vendor is inactive");return value;}
    private void mapping(Long vendorId,Long productId) {var map=prices.findByVendorIdAndProductId(vendorId,productId).orElseThrow(()->new BadRequestException("Map this product to the vendor first"));if(!map.isActive())throw new BadRequestException("Vendor product mapping is inactive");}
    private PurchaseOrder locked(Long id) {return orders.lock(id).orElseThrow(()->new ResourceNotFoundException("Purchase order not found"));}
    private int pieces(int quantity,int multiplier) {try {return Math.multiplyExact(quantity,multiplier);}catch(ArithmeticException ex){throw new BadRequestException("Quantity is too large");}}
}
