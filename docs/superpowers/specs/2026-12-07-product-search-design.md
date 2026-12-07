# Forgiving product search

The user requested implementation for `Arduino`, `rdui`, `ard uino`, and `arduino-uno`, with a plan and a pleasant search experience. These should find an `Arduino Uno` product; the last query still requires both Arduino and Uno, so it must not silently return unrelated Arduino models.

## Approach

Extend the existing database search rather than add an external search service or load the entire catalog into Java. Normalize case and common separators on both sides, match compact phrases or every query term across the product name, description and category, and rank name matches first. Preserve public active-product restrictions, category filters, pagination and the existing API contract. Apply the same rules to admin product searches.

Alternatives considered: token-only matching misses spaces inserted inside a word; an external search index adds deployment and synchronization work beyond this change. Database matching fits the existing catalog and requires no new dependency or database extension.

## Matching rules

- Case-insensitive partial matches, including internal fragments such as `rdui`.
- Ignore spaces, tabs, line breaks, hyphens (including common Unicode dashes), underscores and slashes. Preserve other characters (especially decimal points in component ratings) and escape SQL wildcard characters.
- Accept terms in any order, including terms found in different searchable fields; require every term unless the compact phrase matches one field.
- Rank exact compact product names, name prefixes, name substrings, all-name-term matches, then description/category matches. Use existing date sort and product ID as stable tie breakers.
- If there are no direct matches in the entire filtered result set, try one missing, extra, wrong or transposed letter in alphabetic terms of 5–16 characters, for queries up to three terms. Never fuzz numbers or short model codes. This fallback avoids polluting a successful direct search with weaker matches.
- Empty/whitespace queries retain browsing behavior. Separator-only input returns no matches rather than the entire catalog. Bound queries to 200 characters and 12 terms with a clear validation error.
- Search stays in the database, including result count and pagination. Existing public cache keys get a search version to avoid serving old search semantics after deployment.

## Experience and validation

Keep the existing search submission, responsive layout, loading state and race protection. Show “Best matches first” when searching and give useful no-results guidance. Test the supplied examples against a real repository, plus typo fallback, ranking, filters, inactive visibility, literal wildcard input, Unicode names, long input, and stable pages. Run the backend suite and frontend checks. No automatic commit, push or deployment is part of this request.
