package com.astraval.ecommercebackend.modules.product;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.query.QueryUtils;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;

import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.AbstractQuery;
import jakarta.persistence.criteria.Subquery;
import com.astraval.ecommercebackend.modules.ourproduct.OurProductVariant;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

/** Shared database search for the public and admin catalogs. No full catalog is loaded into memory. */
@Transactional(readOnly = true)
public class ProductSearchRepositoryImpl implements ProductSearchRepository {
    // This expression is shared by Java and PostgreSQL/H2 regexp_replace.
    private static final String SEPARATORS = "[\\s\u00a0_/\u2010-\u2015-]+";
    private static final Pattern SEPARATOR_PATTERN = Pattern.compile(SEPARATORS);
    private final EntityManager entityManager;

    public ProductSearchRepositoryImpl(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Override public Page<Product> searchActiveProducts(String query, Pageable pageable) {
        return search(query, null, true, false, null, pageable);
    }

    /** The admin Products page: Our Products variants are managed on their own page, so they are left out here. */
    @Override public Page<Product> searchAllProducts(String query, Pageable pageable) {
        return search(query, null, false, true, null, pageable);
    }

    @Override public Page<Product> searchAllProducts(String query, AdminProductFilter filter, Pageable pageable) {
        return search(query, null, false, true, filter, pageable);
    }

    @Override public Page<Product> searchProductsByCategory(Integer categoryId, String query, Pageable pageable) {
        return search(query, categoryId, false, false, null, pageable);
    }

    @Override public Page<Product> searchActiveProductsByCategory(Integer categoryId, String query, Pageable pageable) {
        return search(query, categoryId, true, false, null, pageable);
    }

    private Page<Product> search(String text, Integer categoryId, boolean activeOnly, boolean hideOurProducts, AdminProductFilter filter, Pageable pageable) {
        Search query = parse(text);
        if (!query.browse() && query.compact().isEmpty()) return Page.empty(pageable);

        // Decide fallback against the WHOLE filtered result set, not just the requested page.
        long total = count(query, categoryId, activeOnly, hideOurProducts, filter, false);
        boolean fuzzy = total == 0 && query.terms().stream().anyMatch(term -> !term.typoRegex().isEmpty());
        if (fuzzy) total = count(query, categoryId, activeOnly, hideOurProducts, filter, true);
        if (total == 0 || (pageable.isPaged() && pageable.getOffset() >= total)) {
            return new PageImpl<>(List.of(), pageable, total);
        }

        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        var select = cb.createQuery(Product.class);
        Root<Product> product = select.from(Product.class);
        Fields fields = query.browse() ? null : fields(product, cb);
        select.select(product).where(where(select, query, fields, product, cb, categoryId, activeOnly, hideOurProducts, filter, fuzzy));
        var order = new ArrayList<jakarta.persistence.criteria.Order>();
        if (fields != null) order.add(cb.asc(rank(query, fields, cb, fuzzy)));
        order.addAll(QueryUtils.toOrders(pageable.getSort(), product, cb));
        if (pageable.getSort().isUnsorted()) order.add(cb.desc(product.get("createdDt")));
        if (pageable.getSort().getOrderFor("productId") == null) order.add(cb.desc(product.get("productId")));
        select.orderBy(order);
        var result = entityManager.createQuery(select);
        if (pageable.isPaged()) {
            result.setFirstResult(Math.toIntExact(pageable.getOffset()));
            result.setMaxResults(pageable.getPageSize());
        }
        return new PageImpl<>(result.getResultList(), pageable, total);
    }

    private long count(Search query, Integer categoryId, boolean activeOnly, boolean hideOurProducts, AdminProductFilter filter, boolean fuzzy) {
        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        var count = cb.createQuery(Long.class);
        Root<Product> product = count.from(Product.class);
        Fields fields = query.browse() ? null : fields(product, cb);
        count.select(cb.count(product)).where(where(count, query, fields, product, cb, categoryId, activeOnly, hideOurProducts, filter, fuzzy));
        return entityManager.createQuery(count).getSingleResult();
    }

    private Predicate where(AbstractQuery<?> criteria, Search query, Fields fields, Root<Product> product, CriteriaBuilder cb,
            Integer categoryId, boolean activeOnly, boolean hideOurProducts, AdminProductFilter filter, boolean fuzzy) {
        List<Predicate> conditions = new ArrayList<>();
        if (activeOnly) {
            conditions.add(cb.isTrue(product.get("isActive")));
            conditions.add(cb.or(cb.isNull(product.get("catalogHidden")), cb.isFalse(product.get("catalogHidden"))));
        }
        if (hideOurProducts) {
            Subquery<Long> ourProductIds = criteria.subquery(Long.class);
            Root<OurProductVariant> variant = ourProductIds.from(OurProductVariant.class);
            ourProductIds.select(variant.get("product").get("productId"));
            conditions.add(cb.not(product.get("productId").in(ourProductIds)));
        }
        if (categoryId != null) conditions.add(cb.equal(product.get("category").get("categoryId"), categoryId));
        if (filter != null) addAdminFilters(conditions, filter, product, cb);
        if (!query.browse()) {
            Predicate compact = containsAny(fields.all(), query.compact(), cb);
            Predicate terms = matchTerms(query.terms(), fields.all(), cb, fuzzy, false);
            conditions.add(cb.or(compact, terms));
        }
        return cb.and(conditions.toArray(Predicate[]::new));
    }

    private static void addAdminFilters(List<Predicate> conditions, AdminProductFilter filter, Root<Product> product, CriteriaBuilder cb) {
        if (filter.status() != null) {
            conditions.add("ACTIVE".equals(filter.status()) ? cb.isTrue(product.get("isActive")) : cb.isFalse(product.get("isActive")));
        }
        if (filter.stock() != null) {
            Expression<Integer> stock = product.get("stockQuantity");
            conditions.add(switch (filter.stock()) {
                case "OUT" -> cb.lessThanOrEqualTo(stock, 0);
                case "LOW" -> cb.and(cb.greaterThan(stock, 0), cb.lessThanOrEqualTo(stock, AdminProductFilter.LOW_STOCK_LIMIT));
                default -> cb.greaterThan(stock, 0);
            });
        }
        if (filter.categoryId() != null) conditions.add(cb.equal(product.get("category").get("categoryId"), filter.categoryId()));
        if (filter.gstPercentage() != null) conditions.add(cb.equal(product.get("gstPercentage"), filter.gstPercentage()));
        if (filter.minPrice() != null) conditions.add(cb.greaterThanOrEqualTo(product.<BigDecimal>get("price"), filter.minPrice()));
        if (filter.maxPrice() != null) conditions.add(cb.lessThanOrEqualTo(product.<BigDecimal>get("price"), filter.maxPrice()));
        if (filter.tag() != null) {
            conditions.add("NONE".equals(filter.tag())
                    ? cb.isNull(product.get("productTag"))
                    : cb.equal(product.get("productTag"), ProductTag.valueOf(filter.tag())));
        }
    }

    private Expression<Integer> rank(Search query, Fields fields, CriteriaBuilder cb, boolean fuzzy) {
        return cb.<Integer>selectCase()
                .when(cb.equal(fields.name(), cb.lower(cb.literal(query.compact()))), 0)
                .when(cb.like(fields.name(), cb.lower(cb.literal(escape(query.compact()) + "%")), '!'), 1)
                .when(containsAny(List.of(fields.name()), query.compact(), cb), 2)
                .when(matchTerms(query.terms(), List.of(fields.name()), cb, fuzzy, true), 3)
                .otherwise(4);
    }

    private Predicate matchTerms(List<Term> terms, List<Expression<String>> fields, CriteriaBuilder cb,
            boolean fuzzy, boolean requireAll) {
        List<Predicate> matches = new ArrayList<>();
        for (Term term : terms) {
            List<Predicate> alternatives = new ArrayList<>();
            alternatives.add(containsAny(fields, term.text(), cb));
            if (fuzzy && !term.typoRegex().isEmpty()) {
                for (Expression<String> field : fields) {
                    // Removing a nonempty match changes the value. One bounded regex per field
                    // avoids dozens of LIKE predicates, and works in PostgreSQL and H2.
                    Expression<String> withoutMatch = cb.function("regexp_replace", String.class, field,
                            cb.literal(term.typoRegex()), cb.literal(""));
                    alternatives.add(cb.notEqual(withoutMatch, field));
                }
            }
            matches.add(cb.or(alternatives.toArray(Predicate[]::new)));
        }
        // Include individual term matches; require every term only when ranking stronger name matches.
        return requireAll ? cb.and(matches.toArray(Predicate[]::new)) : cb.or(matches.toArray(Predicate[]::new));
    }

    private Predicate containsAny(List<Expression<String>> fields, String text, CriteriaBuilder cb) {
        return cb.or(fields.stream().map(field -> cb.like(field, cb.lower(cb.literal("%" + escape(text) + "%")), '!'))
                .toArray(Predicate[]::new));
    }

    private Fields fields(Root<Product> product, CriteriaBuilder cb) {
        return new Fields(normalize(product.get("name"), cb), normalize(product.get("description"), cb),
                normalize(product.join("category", JoinType.LEFT).get("categoryName"), cb));
    }

    private Expression<String> normalize(Expression<String> field, CriteriaBuilder cb) {
        return cb.function("regexp_replace", String.class, cb.lower(cb.coalesce(field, "")),
                cb.literal(SEPARATORS), cb.literal(""), cb.literal("g"));
    }

    private static String escape(String text) {
        return text.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    private static Search parse(String text) {
        if (text != null && text.length() > 200) throw new BadRequestException("Search must be 200 characters or fewer");
        if (text == null || text.isBlank()) return new Search("", List.of(), true);
        // Fold case in SQL on both sides so query and product text use the same database locale.
        String normalized = SEPARATOR_PATTERN.matcher(text).replaceAll(" ").trim();
        if (normalized.isEmpty()) return new Search("", List.of(), false);
        String[] words = normalized.split(" +");
        if (words.length > 12) throw new BadRequestException("Search must contain 12 words or fewer");
        List<Term> terms = Arrays.stream(words).distinct()
                .map(word -> new Term(word, words.length <= 3 ? typoRegex(word) : "")).toList();
        return new Search(normalized.replace(" ", ""), terms, false);
    }

    /** One edit in a reasonably long alphabetic word. Model numbers and short codes stay exact. */
    private static String typoRegex(String text) {
        String word = text.toLowerCase(Locale.ROOT);
        if (!word.matches("[a-z]{5,16}")) return "";
        Set<String> patterns = new LinkedHashSet<>();
        for (int i = 0; i < word.length(); i++) {
            String before = word.substring(0, i);
            String after = word.substring(i + 1);
            patterns.add(before + after); // User typed an extra letter.
            patterns.add(before + "[a-z]" + after); // User typed a different letter.
            patterns.add(before + "[a-z]" + word.substring(i)); // User omitted a letter.
            if (i + 1 < word.length() && word.charAt(i) != word.charAt(i + 1)) {
                patterns.add(before + word.charAt(i + 1) + word.charAt(i) + word.substring(i + 2));
            }
        }
        patterns.add(word + "[a-z]");
        return "(?:" + String.join("|", patterns) + ")";
    }

    private record Search(String compact, List<Term> terms, boolean browse) {}
    private record Term(String text, String typoRegex) {}
    private record Fields(Expression<String> name, Expression<String> description, Expression<String> category) {
        List<Expression<String>> all() { return List.of(name, description, category); }
    }
}
