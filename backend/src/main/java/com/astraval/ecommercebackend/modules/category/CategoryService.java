package com.astraval.ecommercebackend.modules.category;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.web.multipart.MultipartFile;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.upload.SingleImageService;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.category.dto.CategoryResponse;
import com.astraval.ecommercebackend.modules.category.dto.CreateCategoryRequest;

@Service
public class CategoryService {

    private static final Sort CATEGORY_SORT = Sort.by(Sort.Direction.ASC, "categoryName");
    /** Pinned categories first in pin order; unpinned keep the name order because the sort is stable. */
    private static final Comparator<Category> PIN_FIRST = Comparator.comparing(Category::getPinOrder, Comparator.nullsLast(Comparator.naturalOrder()));

    private final CategoryRepository categoryRepository;

    private final ProductRepository products;
    private final SingleImageService images;
    public CategoryService(CategoryRepository categoryRepository, ProductRepository products, SingleImageService images) {
        this.products = products;
        this.images = images;
        this.categoryRepository = categoryRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAll(CATEGORY_SORT).stream()
                .sorted(PIN_FIRST)
                .map(this::toCategoryResponse)
                .toList();
    }

    /** Replaces the pinned list. The order of categoryIds is the storefront order; anything not listed is unpinned. */
    @Transactional
    public List<CategoryResponse> setPinnedCategories(List<Integer> categoryIds) {
        List<Integer> ids = categoryIds == null ? List.of() : categoryIds;
        if (new HashSet<>(ids).size() != ids.size()) {
            throw new BadRequestException("A category can be pinned only once");
        }
        Map<Integer, Category> requested = categoryRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Category::getCategoryId, Function.identity()));
        if (requested.size() != ids.size()) {
            throw new BadRequestException("Category not found");
        }
        for (Category pinned : categoryRepository.findByPinOrderIsNotNull()) {
            if (!ids.contains(pinned.getCategoryId())) {
                pinned.setPinOrder(null);
            }
        }
        for (int i = 0; i < ids.size(); i++) {
            requested.get(ids.get(i)).setPinOrder(i + 1);
        }
        categoryRepository.flush();
        return getAllCategories();
    }

    @Transactional
    public CategoryResponse createCategory(CreateCategoryRequest request) {
        return createCategory(request, null);
    }

    @Transactional
    public CategoryResponse createCategory(CreateCategoryRequest request, MultipartFile file) {
        String categoryName = request.categoryName().trim();
        if (categoryRepository.existsByCategoryNameIgnoreCase(categoryName)) {
            throw new BadRequestException("Category name already exists");
        }

        Category category = new Category();
        category.setCategoryName(categoryName);

        if (request.parentCategoryId() != null) {
            Category parentCategory = categoryRepository.findById(request.parentCategoryId())
                    .orElseThrow(() -> new BadRequestException("Parent category not found"));
            category.setParentCategory(parentCategory);
        }

        setImage(category, file);
        return toCategoryResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse updateCategory(Integer id, CreateCategoryRequest request, MultipartFile file) {
        Category category = find(id);
        String name = request.categoryName().trim();
        if (categoryRepository.existsByCategoryNameIgnoreCaseAndCategoryIdNot(name, id)) {
            throw new BadRequestException("Category name already exists");
        }
        Category parent = request.parentCategoryId() == null ? null : find(request.parentCategoryId());
        java.util.Set<Integer> visited = new java.util.HashSet<>();
        for (Category ancestor = parent; ancestor != null; ancestor = ancestor.getParentCategory()) {
            if (id.equals(ancestor.getCategoryId()) || !visited.add(ancestor.getCategoryId())) {
                throw new BadRequestException("Category hierarchy cannot contain a cycle");
            }
        }
        category.setCategoryName(name);
        category.setParentCategory(parent);
        setImage(category, file);
        return toCategoryResponse(categoryRepository.save(category));
    }

    @Transactional
    public void deleteCategory(Integer id) {
        Category category = find(id);
        if (products.countByCategoryCategoryId(id) > 0) {
            throw new BadRequestException("Cannot delete a category with assigned products");
        }
        if (categoryRepository.existsByParentCategoryCategoryId(id)) {
            throw new BadRequestException("Cannot delete a category with child categories");
        }
        categoryRepository.delete(category);
        categoryRepository.flush();
        images.deleteAfterCommit(category.getImageObjectKey());
    }

    private Category find(Integer id) {
        return categoryRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Category not found"));
    }

    private void setImage(Category category, MultipartFile file) {
        if (file == null) return;
        var uploaded = images.upload(file, "category");
        images.deleteAfterCommit(category.getImageObjectKey());
        category.setCategoryImageUrl(uploaded.url());
        category.setImageObjectKey(uploaded.key());
    }

    private CategoryResponse toCategoryResponse(Category category) {
        Category parentCategory = category.getParentCategory();
        long count = products.countByCategoryCategoryId(category.getCategoryId());
        return new CategoryResponse(
                category.getCategoryId(),
                category.getCategoryName(),
                parentCategory != null ? parentCategory.getCategoryId() : null,
                parentCategory != null ? parentCategory.getCategoryName() : null,
                category.getCategoryImageUrl(), count,
                count == 0 && !categoryRepository.existsByParentCategoryCategoryId(category.getCategoryId()),
                category.getPinOrder());
    }
}
