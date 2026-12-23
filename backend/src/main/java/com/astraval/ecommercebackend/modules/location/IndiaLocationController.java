package com.astraval.ecommercebackend.modules.location;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;

@RestController
@RequestMapping("/api/locations")
public class IndiaLocationController {

    private final IndiaLocationService service;

    public IndiaLocationController(IndiaLocationService service) {
        this.service = service;
    }

    /** Public: the address forms list Indian states from here. Country is always India. */
    @GetMapping("/india/states")
    public ApiResponse<List<String>> indianStates() {
        return ApiResponseFactory.ok(service.indianStates(), "Indian states");
    }
}
