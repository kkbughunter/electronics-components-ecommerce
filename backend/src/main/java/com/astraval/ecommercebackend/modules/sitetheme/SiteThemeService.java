package com.astraval.ecommercebackend.modules.sitetheme;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;

/**
 * Which seasonal theme the whole app shows. Theme keys are not a fixed list here: each theme is a frontend
 * module, so a new festival theme needs no backend change. An unknown key simply renders the default look.
 */
@Service
public class SiteThemeService {
    public static final String DEFAULT_THEME = "default";
    private static final Pattern THEME_KEY = Pattern.compile("[a-z][a-z0-9-]{0,39}");
    private static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");

    private final SiteThemeSettingRepository repository;
    private final SecurityUtil securityUtil;

    public SiteThemeService(SiteThemeSettingRepository repository, SecurityUtil securityUtil) {
        this.repository = repository;
        this.securityUtil = securityUtil;
    }

    /** What visitors see right now: the chosen theme, or the default once its end date has passed. */
    public record ActiveTheme(String theme, LocalDate endsOn) {}

    /** The saved choice plus what it currently resolves to, for the super-admin settings page. */
    public record ThemeSettings(String theme, LocalDate endsOn, String activeTheme, boolean expired,
            Instant updatedAt) {}

    @Transactional(readOnly = true)
    public ActiveTheme active() {
        SiteThemeSetting setting = load();
        return isLive(setting) ? new ActiveTheme(setting.getThemeKey(), setting.getEndsOn())
                : new ActiveTheme(DEFAULT_THEME, null);
    }

    @Transactional(readOnly = true)
    public ThemeSettings settings() {
        return toSettings(load());
    }

    @Transactional
    public ThemeSettings update(String theme, LocalDate endsOn) {
        String key = theme == null ? "" : theme.trim().toLowerCase(Locale.ROOT);
        if (!THEME_KEY.matcher(key).matches()) {
            throw new BadRequestException("Choose a valid theme.");
        }
        boolean isDefault = DEFAULT_THEME.equals(key);
        if (!isDefault && endsOn != null && endsOn.isBefore(today())) {
            throw new BadRequestException("The end date has already passed. Choose today or a later date.");
        }
        SiteThemeSetting setting = repository.findById(SiteThemeSetting.SINGLETON_ID).orElseGet(SiteThemeSetting::new);
        setting.setThemeKey(key);
        setting.setEndsOn(isDefault ? null : endsOn);
        setting.setUpdatedAt(Instant.now());
        setting.setUpdatedBy(securityUtil.getCurrentSub());
        return toSettings(repository.save(setting));
    }

    private SiteThemeSetting load() {
        return repository.findById(SiteThemeSetting.SINGLETON_ID).orElseGet(SiteThemeSetting::new);
    }

    private boolean isExpired(SiteThemeSetting setting) {
        return setting.getEndsOn() != null && setting.getEndsOn().isBefore(today());
    }

    private boolean isLive(SiteThemeSetting setting) {
        return !DEFAULT_THEME.equals(setting.getThemeKey()) && !isExpired(setting);
    }

    private ThemeSettings toSettings(SiteThemeSetting setting) {
        return new ThemeSettings(setting.getThemeKey(), setting.getEndsOn(),
                isLive(setting) ? setting.getThemeKey() : DEFAULT_THEME, isExpired(setting), setting.getUpdatedAt());
    }

    private static LocalDate today() {
        return LocalDate.now(STORE_ZONE);
    }
}
