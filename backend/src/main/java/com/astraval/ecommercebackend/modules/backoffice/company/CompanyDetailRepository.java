package com.astraval.ecommercebackend.modules.backoffice.company;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface CompanyDetailRepository extends JpaRepository<CompanyDetail,Long> { @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select c from CompanyDetail c where c.id=1") Optional<CompanyDetail> lock(); }
