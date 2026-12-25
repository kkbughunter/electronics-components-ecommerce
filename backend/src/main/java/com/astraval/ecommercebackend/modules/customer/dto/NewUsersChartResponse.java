package com.astraval.ecommercebackend.modules.customer.dto;

import java.util.List;

/** New customer registrations for the last 12 calendar months, oldest first. */
public record NewUsersChartResponse(List<NewUsersMonth> months, long total) {

    public record NewUsersMonth(String month, String label, long count) {
    }
}
