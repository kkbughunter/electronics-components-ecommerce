package com.astraval.ecommercebackend.modules.eliteshopper;

import static com.astraval.ecommercebackend.common.util.ApiResponseFactory.ok;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.astraval.ecommercebackend.common.util.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;

@RestController
@RequestMapping("/api/elite-shopper/events")
public class EliteShopperPublicController {
    private final EliteShopperQueryService query; private final SecurityUtil security;
    public EliteShopperPublicController(EliteShopperQueryService query,SecurityUtil security){this.query=query;this.security=security;}
    @GetMapping public ResponseEntity<ApiResponse<?>> list(){return ResponseEntity.ok(ok(query.list(),"Elite Shopper events fetched"));}
    @GetMapping("/{slug}") public ResponseEntity<ApiResponse<?>> get(@PathVariable String slug){String sub=security.getCurrentSub();return ResponseEntity.ok(ok(query.getForSubject(slug,sub==null||sub.isBlank()?null:sub,security.hasRole("SUPER_ADMIN")),"Elite Shopper event fetched"));}
}
