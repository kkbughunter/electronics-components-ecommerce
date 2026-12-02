package com.astraval.ecommercebackend.modules.backoffice.finance;

import com.astraval.ecommercebackend.modules.backoffice.inventory.*;
import com.astraval.ecommercebackend.modules.product.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional(readOnly=true)
public class FinanceStockService {
    private final ProductRepository products;
    private final StockLotRepository lots;
    private final StockMovementRepository movements;
    public FinanceStockService(ProductRepository products,StockLotRepository lots,StockMovementRepository movements) {this.products=products;this.lots=lots;this.movements=movements;}
    public record StockRow(Long productId,String name,int quantity,BigDecimal value,boolean estimated,boolean canSetOpeningBatches,List<StockLot> batches) {}
    public List<StockRow> current() {
        var grouped=lots.findAll().stream().filter(l->!l.isSuperseded()).collect(Collectors.groupingBy(StockLot::getProductId));
        var consumed=new HashSet<>(movements.findConsumedProductIds());
        return products.findAll().stream().sorted(Comparator.comparing(Product::getName).thenComparing(Product::getProductId)).map(p->{
            int quantity=p.getStockQuantity()==null?0:p.getStockQuantity();
            var batches=grouped.getOrDefault(p.getProductId(),List.of()).stream().sorted(Comparator.comparing(StockLot::getUnitCost,Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(StockLot::getId)).toList();
            boolean estimated=batches.isEmpty()?quantity>0:batches.stream().anyMatch(l->l.getRemainingQuantity()>0&&l.isEstimatedCost());
            BigDecimal value=BigDecimal.ZERO;
            if(batches.isEmpty())value=quantity==0?BigDecimal.ZERO:InventoryService.valuation(p)==null?null:InventoryService.valuation(p).multiply(BigDecimal.valueOf(quantity));
            else if(batches.stream().mapToLong(StockLot::getRemainingQuantity).sum()!=quantity||batches.stream().anyMatch(l->l.getRemainingQuantity()>0&&l.getUnitCost()==null))value=null;
            else value=batches.stream().filter(l->l.getRemainingQuantity()>0).map(l->l.getUnitCost().multiply(BigDecimal.valueOf(l.getRemainingQuantity()))).reduce(BigDecimal.ZERO,BigDecimal::add);
            boolean canSet=quantity>0&&!consumed.contains(p.getProductId())&&batches.stream().allMatch(l->Set.of("LEGACY_OPENING","OPENING_RECONCILIATION","OPENING_STOCK").contains(l.getSource())&&l.getRemainingQuantity()==l.getOriginalQuantity());
            return new StockRow(p.getProductId(),p.getName(),quantity,value,estimated,canSet,batches);
        }).toList();
    }
}
