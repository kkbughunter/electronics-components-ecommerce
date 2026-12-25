package com.astraval.ecommercebackend.modules.category.dto;

import java.util.List;

import jakarta.validation.constraints.NotNull;

/** The complete pinned list in display order. Categories not listed are unpinned. */
public record PinnedCategoriesRequest(@NotNull(message = "Category list is required") List<Integer> categoryIds) {
}
