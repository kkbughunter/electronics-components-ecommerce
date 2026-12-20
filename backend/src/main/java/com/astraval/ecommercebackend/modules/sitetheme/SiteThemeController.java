package com.astraval.ecommercebackend.modules.sitetheme;

import java.time.LocalDate;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
public class SiteThemeController {
    private final SiteThemeService service;

    public SiteThemeController(SiteThemeService service) {
        this.service = service;
    }

    /** Public: every visitor's app asks which theme to show. */
    @GetMapping("/api/site-theme")
    public ApiResponse<SiteThemeService.ActiveTheme> active() {
        return ApiResponseFactory.ok(service.active(), "Active site theme");
    }

    @GetMapping("/api/admin/site-theme")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ApiResponse<SiteThemeService.ThemeSettings> settings() {
        return ApiResponseFactory.ok(service.settings(), "Site theme settings");
    }

    public record UpdateSiteThemeRequest(@NotBlank @Size(max = 40) String theme, LocalDate endsOn) {}

    @PutMapping("/api/admin/site-theme")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ApiResponse<SiteThemeService.ThemeSettings> update(@Valid @RequestBody UpdateSiteThemeRequest request) {
        return ApiResponseFactory.ok(service.update(request.theme(), request.endsOn()), "Site theme updated");
    }
}
