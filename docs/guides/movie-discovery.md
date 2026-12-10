# Movie Discovery API

The movie routes provide catalogue browsing, suggestions, personalized recommendations, and movie detail retrieval.

## Catalogue filters
The list endpoint supports search text, genre, language, status, city, trending, featured, and sorting. Supported status values are `NOW_SHOWING`, `UPCOMING`, and `ARCHIVED`. Sorting supports popularity (default), rating, and latest release date.

Genre slugs are normalized to lowercase. Search matches movie title, synopsis, or language without case sensitivity.

## Suggestions
The suggestions endpoint accepts a `q` query parameter. An empty query returns empty movie and event arrays. A non-empty query returns up to five matching movies and five matching active events, with compact fields suitable for autocomplete.

## Recommendations
Recommendations are public. When a customer is authenticated, the API uses recent confirmed bookings and wishlist entries to derive preferred genre slugs. The response contains up to six now-showing movies, ordered by rating average and rating count.

## Movie details
The detail route resolves a movie by ID or slug. It includes genres, cast ordered by sort order, and the latest 20 reviews with public reviewer details.

## Client guidance
- Debounce free-text search in the UI.
- Keep the selected city in sync with show availability.
- Handle an empty catalogue as a normal state.
- Do not assume a movie has future showtimes merely because it is listed.

## Related guides
- [Event discovery](event-discovery.md)
- [Reviews and wishlist](reviews-wishlist.md)
- [Authentication](authentication.md)
