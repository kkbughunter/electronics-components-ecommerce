package com.astraval.ecommercebackend.modules.innovation;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;
import com.astraval.ecommercebackend.modules.product.Product;

@Data @Entity @Table(name="innovation_projects")
public class InnovationProject {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @OneToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="product_id", unique=true, nullable=false) private Product product;
    @Column(nullable=false, unique=true, length=120) private String slug;
    @Column(nullable=false, columnDefinition="TEXT") private String draftContent;
    @Column(columnDefinition="TEXT") private String publishedContent;
    private LocalDateTime publishedAt;
    private boolean published;
    @Version private Long version;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private String updatedBy;
    @PrePersist void create(){createdAt=LocalDateTime.now(); updatedAt=createdAt;}
    @PreUpdate void update(){updatedAt=LocalDateTime.now();}
}
