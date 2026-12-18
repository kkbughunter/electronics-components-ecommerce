package com.astraval.ecommercebackend.modules.backoffice.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.common.exception.*;

/** Every mutation is serialized by the product row lock held by the caller. */
@Service @Transactional
public class InventoryService {
    private final ProductRepository products;
    private final StockMovementRepository movements;
    private final StockLotRepository lots;
    public InventoryService(ProductRepository products,StockMovementRepository movements,StockLotRepository lots) {
        this.products=products;this.movements=movements;this.lots=lots;
    }
    public Map<Long,Product> lock(Collection<Long> ids) {
        Map<Long,Product> result=new LinkedHashMap<>();
        ids.stream().distinct().sorted().forEach(id->result.put(id,products.findForStockUpdate(id).orElseThrow(()->new ResourceNotFoundException("Product not found: "+id))));
        return result;
    }
    public StockMovement apply(Product product,int pieces,String source,String operationKey,Long actor) {
        return change(product,pieces,source,operationKey,actor,valuation(product),null,null);
    }
    public void preserveOpening(Product product,Long actor) { ensureOpening(product,actor); }
    public StockMovement receive(Product product,int pieces,BigDecimal unitCost,String key,Long actor,Long purchaseOrderId,Long vendorId) {
        if(pieces<=0 || unitCost==null || unitCost.signum()<0)throw new BadRequestException("Receipt quantity and purchase cost are required");
        return change(product,pieces,"PURCHASE_RECEIPT",key,actor,unitCost,purchaseOrderId,vendorId);
    }
    /** In-house manufactured stock: a costed batch with no vendor or purchase order. */
    public StockMovement produce(Product product,int pieces,BigDecimal unitCost,String key,Long actor) {
        if(pieces<=0 || unitCost==null || unitCost.signum()<0)throw new BadRequestException("Produced quantity and manufacturing cost are required");
        return change(product,pieces,"PRODUCTION",key,actor,unitCost,null,null);
    }
    private StockMovement change(Product product,int pieces,String source,String operationKey,Long actor,BigDecimal unitCost,Long purchaseOrderId,Long vendorId) {
        String key=source+":"+operationKey+":"+product.getProductId();
        var prior=movements.findByOperationKey(key);
        if(prior.isPresent()) {
            if(prior.get().getPieces()!=pieces)throw new BadRequestException("Operation key already used for a different stock change");
            return prior.get();
        }
        long next=(long)quantity(product)+pieces;
        if(next<0 || next>Integer.MAX_VALUE)throw new BadRequestException("Insufficient stock or quantity overflow for "+product.getName());
        var batches=ensureOpening(product,actor);
        var movement=movement(product,pieces,(int)next,source,key,actor);
        if(pieces>0) {
            boolean estimate=!Set.of("PURCHASE_RECEIPT","OPENING_STOCK","PRODUCTION").contains(source);
            var lot=createLot(product,pieces,unitCost,source,estimate,key,actor);
            lot.setPurchaseOrderId(purchaseOrderId);lot.setVendorId(vendorId);
            allocate(movement,lot,pieces);
        } else if(pieces<0) {
            // FIFO by receipt time, with a stable tie-breaker. Existing allocations are never rewritten.
            batches.sort(Comparator.comparing(StockLot::getCreatedAt,Comparator.nullsFirst(Comparator.naturalOrder())).thenComparing(StockLot::getId));
            int remaining=-pieces;
            for(var lot:batches) {
                int used=Math.min(remaining,lot.getRemainingQuantity());
                if(used<=0)continue;
                allocate(movement,lot,used);lot.setRemainingQuantity(lot.getRemainingQuantity()-used);
                remaining-=used;if(remaining==0)break;
            }
            if(remaining!=0)throw new BadRequestException("Stock batches do not match available stock");
        }
        finish(product,movement,actor);
        return movement;
    }
    /** Restore the original batches, independent of subsequent supplier prices. */
    public StockMovement restore(Product product,int pieces,String key,Long actor,List<String> originalKeys,BigDecimal legacyUnitCost) {
        String operation="ORDER_RETURN:"+key+":"+product.getProductId();
        var prior=movements.findByOperationKey(operation);
        if(prior.isPresent()) {
            if(prior.get().getPieces()!=pieces)throw new BadRequestException("Operation key already used for a different stock change");
            return prior.get();
        }
        long next=(long)quantity(product)+pieces;
        if(pieces<=0 || next>Integer.MAX_VALUE)throw new BadRequestException("Invalid returned quantity");
        ensureOpening(product,actor);
        var result=movement(product,pieces,(int)next,"ORDER_RETURN",operation,actor);
        int restored=0;
        for(String original:originalKeys.stream().filter(Objects::nonNull).distinct().toList()) {
            var sale=movements.findByOperationKey(original).orElseThrow(()->new BadRequestException("Original stock movement is missing"));
            if(!sale.getProductId().equals(product.getProductId()) || sale.getPieces()>=0 || sale.isRestored())throw new BadRequestException("Original stock movement cannot be restored again");
            for(var allocation:sale.getAllocations()) {
                var lot=allocation.getLot();lot.setRemainingQuantity(Math.addExact(lot.getRemainingQuantity(),allocation.getQuantity()));
                allocate(result,lot,allocation.getQuantity());restored=Math.addExact(restored,allocation.getQuantity());
            }
            sale.setRestored(true);
        }
        if(restored>pieces)throw new BadRequestException("Return quantity does not match original allocation");
        if(restored<pieces) {
            if(!originalKeys.isEmpty())throw new BadRequestException("Original allocation is incomplete");
            allocate(result,createLot(product,pieces-restored,legacyUnitCost,"LEGACY_RETURN",true,operation,actor),pieces-restored);
        }
        finish(product,result,actor);return result;
    }
    public record OpeningBatch(int quantity,BigDecimal unitCost,String reference) {}
    public List<StockLot> openingBatches(Long productId,int expectedQuantity,List<OpeningBatch> rows,String reason,Long actor) {
        var p=lock(List.of(productId)).get(productId);
        if(quantity(p)!=expectedQuantity)throw new BadRequestException("Stock changed; reload before setting opening batches");
        if(reason==null||reason.isBlank()||reason.length()>250)throw new BadRequestException("An opening reconciliation reason is required (maximum 250 characters)");
        if(rows==null||rows.isEmpty()||rows.size()>100)throw new BadRequestException("Enter between 1 and 100 opening batches");
        long total=0;
        for(var row:rows) {
            if(row==null||row.quantity()<=0||row.unitCost()==null||row.unitCost().signum()<0||row.unitCost().scale()>4||row.unitCost().compareTo(new BigDecimal("999999999999"))>0||row.reference()==null||row.reference().isBlank()||row.reference().length()>200)
                throw new BadRequestException("Each batch needs a positive quantity, purchase cost (up to 4 decimals) and reference (maximum 200 characters)");
            total+=row.quantity();
        }
        if(total!=quantity(p))throw new BadRequestException("Opening batch quantities must match current stock");
        var existing=lots.findByProductIdOrderByIdAsc(productId);
        if(existing.stream().anyMatch(l->!l.isSuperseded()&&(!Set.of("LEGACY_OPENING","OPENING_RECONCILIATION","OPENING_STOCK").contains(l.getSource())||l.getRemainingQuantity()!=l.getOriginalQuantity()))
            ||movements.existsByProductIdAndPiecesLessThan(productId,0))throw new BadRequestException("Batches have been consumed or receipts already exist; historical costs cannot be rewritten");
        existing.forEach(l->{l.setSuperseded(true);l.setRemainingQuantity(0);});
        var result=new ArrayList<StockLot>();
        for(var row:rows)result.add(createLot(p,row.quantity(),row.unitCost(),"OPENING_RECONCILIATION",false,row.reference().trim()+" | "+reason.trim(),actor));
        refreshAverage(p);return result;
    }
    private List<StockLot> ensureOpening(Product p,Long actor) {
        var rows=lots.findByProductIdOrderByIdAsc(p.getProductId());
        if(rows.isEmpty()&&quantity(p)>0)rows=new ArrayList<>(List.of(createLot(p,quantity(p),valuation(p),"LEGACY_OPENING",true,"Existing stock: original purchase batches not recorded",actor)));
        long count=rows.stream().mapToLong(StockLot::getRemainingQuantity).sum();
        if(count!=quantity(p))throw new BadRequestException("Stock batches do not match product stock; reconciliation required");
        return new ArrayList<>(rows);
    }
    private StockLot createLot(Product p,int pieces,BigDecimal cost,String source,boolean estimated,String reference,Long actor) {
        var lot=new StockLot();lot.setProductId(p.getProductId());lot.setOriginalQuantity(pieces);lot.setRemainingQuantity(pieces);
        lot.setUnitCost(cost==null?null:cost.setScale(4,RoundingMode.HALF_UP));lot.setSource(source);lot.setEstimatedCost(estimated);
        lot.setReference(reference);lot.setActorId(actor);return lots.save(lot);
    }
    private StockMovement movement(Product p,int pieces,int balance,String source,String key,Long actor) {
        var m=new StockMovement();m.setProductId(p.getProductId());m.setPieces(pieces);m.setBalance(balance);m.setSource(source);m.setOperationKey(key);m.setActorId(actor);m.setTotalCost(BigDecimal.ZERO);return m;
    }
    private void allocate(StockMovement m,StockLot lot,int quantity) {
        var a=new StockAllocation();a.setLot(lot);a.setQuantity(quantity);a.setUnitCost(lot.getUnitCost());a.setEstimatedCost(lot.isEstimatedCost());m.getAllocations().add(a);
        if(lot.getUnitCost()==null)m.setTotalCost(null);
        else if(m.getTotalCost()!=null)m.setTotalCost(m.getTotalCost().add(lot.getUnitCost().multiply(BigDecimal.valueOf(quantity))));
        m.setEstimatedCost(m.isEstimatedCost()||lot.isEstimatedCost());
    }
    private void finish(Product p,StockMovement m,Long actor) {
        p.setStockQuantity(m.getBalance());p.setModifiedBy(actor);movements.save(m);refreshAverage(p);
    }
    private void refreshAverage(Product p) {
        var available=lots.findByProductIdOrderByIdAsc(p.getProductId()).stream().filter(l->l.getRemainingQuantity()>0).toList();
        if(quantity(p)>0&&available.stream().allMatch(l->l.getUnitCost()!=null))p.setAveragePurchaseCost(available.stream().map(l->l.getUnitCost().multiply(BigDecimal.valueOf(l.getRemainingQuantity()))).reduce(BigDecimal.ZERO,BigDecimal::add).divide(BigDecimal.valueOf(quantity(p)),4,RoundingMode.HALF_UP));
    }
    public static BigDecimal valuation(Product p) {return p.getAveragePurchaseCost()!=null?p.getAveragePurchaseCost():p.getPurchaseCost();}
    private int quantity(Product p){return p.getStockQuantity()==null?0:p.getStockQuantity();}
}
