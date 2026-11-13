package com.astraval.ecommercebackend.modules.user.role;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRoleMapRepository extends JpaRepository<UserRoleMap, Integer> {
    @Query("select distinct lower(trim(m.user.email)) from UserRoleMap m where m.isActive=true and m.user.isActive=true and m.role.roleCode='SUPER_ADMIN'")
    List<String> findActiveSuperAdminEmails();

    @Query("select distinct lower(trim(m.user.email)) from UserRoleMap m "
            + "where m.isActive = true and m.user.isActive = true "
            + "and m.role.roleCode in ('ADMIN', 'SUPER_ADMIN')")
    List<String> findActiveOrderNotificationEmails();

    List<UserRoleMap> findByUserUserIdAndIsActiveTrue(Long userId);

    Optional<UserRoleMap> findByUserUserIdAndRoleRoleCode(Long userId, String roleCode);
}
