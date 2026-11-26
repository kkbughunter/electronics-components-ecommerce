package com.astraval.ecommercebackend.modules.backoffice.inventory;
import java.util.*;
import org.springframework.stereotype.Service;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.common.exception.*;

@Service
public class InventoryService {
    private final ProductRepository products;
    private final StockMovementRepository movements;
    public InventoryService(ProductRepository products,StockMovementRepository movements) {this.products=products;this.movements=movements;}
    public Map<Long,Product> lock(Collection<Long> ids) {
        Map<Long,Product> result=new LinkedHashMap<>();
        ids.stream().distinct().sorted().forEach(id->result.put(id,products.findForStockUpdate(id).orElseThrow(()->new ResourceNotFoundException("Product not found: "+id))));
        return result;
    }
    public void apply(Product product,int pieces,String source,String operationKey,Long actor) {
        String key=source+":"+operationKey+":"+product.getProductId();
        var prior=movements.findByOperationKey(key);
        if(prior.isPresent()) {
            if(prior.get().getPieces()!=pieces)throw new BadRequestException("Operation key already used for a different stock change");
            return;
        }
        long next=(long)(product.getStockQuantity()==null?0:product.getStockQuantity())+pieces;
        if(next<0 || next>Integer.MAX_VALUE)throw new BadRequestException("Insufficient stock or quantity overflow for "+product.getName());
        product.setStockQuantity((int)next);product.setModifiedBy(actor);
        var movement=new StockMovement();movement.setProductId(product.getProductId());movement.setPieces(pieces);movement.setBalance((int)next);
        movement.setSource(source);movement.setOperationKey(key);movement.setActorId(actor);movements.save(movement);
    }
}
