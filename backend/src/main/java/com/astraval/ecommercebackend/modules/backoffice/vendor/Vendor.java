package com.astraval.ecommercebackend.modules.backoffice.vendor;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="vendor") @Data
public class Vendor {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false,length=200) private String name;
private String contactName;
private String email;
private String phone;
@Column(length=1000) private String address;
private String stateCode;
private String gstin;
private boolean active = true;
private LocalDateTime createdAt = LocalDateTime.now();
}
