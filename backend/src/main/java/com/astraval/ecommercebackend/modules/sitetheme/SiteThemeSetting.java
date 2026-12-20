package com.astraval.ecommercebackend.modules.sitetheme;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * The storefront's seasonal theme (one row). The theme's look lives entirely in the frontend
 * ({@code features/site-theme/themes/<key>}); this row only records which one is switched on and until when.
 */
@Entity
@Table(name = "site_theme_settings")
@Getter
@Setter
public class SiteThemeSetting {
    public static final int SINGLETON_ID = 1;

    @Id
    private Integer id = SINGLETON_ID;

    @Column(name = "theme_key", length = 40, nullable = false)
    private String themeKey = SiteThemeService.DEFAULT_THEME;

    /** Last day (store time, inclusive) the theme shows; afterwards the store is back on the default look. */
    @Column(name = "ends_on")
    private LocalDate endsOn;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "updated_by", length = 100)
    private String updatedBy;
}
