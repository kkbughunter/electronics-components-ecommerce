package com.astraval.ecommercebackend.modules.backoffice.pricing;
import com.astraval.ecommercebackend.modules.backoffice.sales.BackofficeSalesService;
import java.util.concurrent.Executor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import com.astraval.ecommercebackend.modules.user.role.UserRoleMapRepository;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import lombok.extern.slf4j.Slf4j;
@Service @Slf4j
public class PriceChangeNotifier {
    private final UserRoleMapRepository roles;private final EmailUtil mail;private final Executor executor;
    public PriceChangeNotifier(UserRoleMapRepository roles,EmailUtil mail,@Qualifier("orderNotificationExecutor") Executor executor){this.roles=roles;this.mail=mail;this.executor=executor;}
    @TransactionalEventListener
    public void changed(BackofficeSalesService.PriceChangedEvent event) {
        try{executor.execute(()->{
            try {
                var body=new StringBuilder("Admin "+event.actor()+" changed pricing on finalized order "+event.orderNumber()+".\nCatalog subtotal: INR "+event.before()+"\nAgreed taxable subtotal: INR "+event.after()+"\nDifference: INR "+event.after().subtract(event.before())+"\nReason: "+event.reason()+"\n");
                for(var line:event.lines())body.append("\n").append(line.name()).append(" x ").append(line.quantity()).append(" | catalog/unit ").append(line.catalogPrice()).append(" | agreed/unit ").append(line.unitPrice()).append(" | line discount ").append(line.discount());
                for(String address:roles.findActiveSuperAdminEmails()) {
                    if(address==null||address.isBlank())continue;
                    try {if(!mail.sendTextEmail(address.trim(),"Price changed: "+event.orderNumber(),body.toString()))log.warn("Price notification delivery failed for {}",event.orderNumber());}
                    catch(Exception ex){log.warn("Price notification delivery failed for {}",event.orderNumber(),ex);}
                }
            }catch(Exception ex){log.error("Price notification failed for {}",event.orderNumber(),ex);}
        });}catch(Exception ex){log.error("Unable to queue price notification for {}",event.orderNumber(),ex);}
    }
}
