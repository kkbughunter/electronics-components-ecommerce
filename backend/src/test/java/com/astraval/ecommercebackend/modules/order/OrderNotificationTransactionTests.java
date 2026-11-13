package com.astraval.ecommercebackend.modules.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;
import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;
import com.astraval.ecommercebackend.modules.user.role.Role;
import com.astraval.ecommercebackend.modules.user.role.RoleRepository;
import com.astraval.ecommercebackend.modules.user.role.UserRoleMap;
import com.astraval.ecommercebackend.modules.user.role.UserRoleMapRepository;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:order-notifications;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never",
    "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456"
})
class OrderNotificationTransactionTests {
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired UserRoleMapRepository mappings;
    @Autowired ApplicationEventPublisher events;
    @Autowired PlatformTransactionManager transactions;
    @MockitoBean EmailUtil mail;

    @Test void onlyActiveAdministratorsReceiveEmailsAfterCommitAndNeverAfterRollback() {
        var tx = new TransactionTemplate(transactions);
        tx.executeWithoutResult(status -> {
            add("notify-admin@example.com", "ADMIN", true, true);
            add("notify-super@example.com", "SUPER_ADMIN", true, true);
            add("notify-user@example.com", "USER", true, true);
            add("notify-disabled@example.com", "ADMIN", false, true);
            add("notify-revoked@example.com", "SUPER_ADMIN", true, false);
        });
        assertThat(mappings.findActiveOrderNotificationEmails())
                .contains("notify-admin@example.com", "notify-super@example.com")
                .doesNotContain("notify-user@example.com", "notify-disabled@example.com", "notify-revoked@example.com");
        var order = mock(OrderDetailResponse.class);
        when(order.orderNumber()).thenReturn("ORD-COMMIT");
        when(order.items()).thenReturn(List.of());
        tx.executeWithoutResult(status -> {
            events.publishEvent(new OrderPlacedEvent(order));
            verifyNoInteractions(mail);
        });
        verify(mail, timeout(5000)).sendTextEmail(eq("notify-admin@example.com"), eq("New order ORD-COMMIT"), anyString());
        verify(mail, timeout(5000)).sendTextEmail(eq("notify-super@example.com"), eq("New order ORD-COMMIT"), anyString());
        clearInvocations(mail);
        tx.executeWithoutResult(status -> {
            events.publishEvent(new OrderPlacedEvent(order));
            status.setRollbackOnly();
        });
        verifyNoInteractions(mail);
    }

    private void add(String email, String roleCode, boolean activeUser, boolean activeRole) {
        var user = new User();
        user.setEmail(email);
        user.setPassword("test-only");
        user.setIsActive(activeUser);
        user = users.save(user);
        var role = roles.findById(roleCode).orElseGet(() -> {
            var value = new Role();
            value.setRoleCode(roleCode);
            value.setRoleName(roleCode);
            return roles.save(value);
        });
        var mapping = new UserRoleMap();
        mapping.setUser(user);
        mapping.setRole(role);
        mapping.setIsActive(activeRole);
        mappings.save(mapping);
    }
}
