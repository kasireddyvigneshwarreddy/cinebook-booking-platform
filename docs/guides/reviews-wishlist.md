# Reviews and Wishlist

The engagement routes let authenticated customers manage movie reviews and wishlist entries, while review listings expose limited public reviewer details.

## Reviews
Review creation validates the target movie and request body before writing. The review is upserted by the customer/movie identity so a customer updates an existing review rather than creating duplicates. The API recalculates the movie rating average and count inside the same transaction.

The public review list is ordered newest first and returns reviewer ID, name, and avatar URL only.

## Wishlist
Adding a movie uses an upsert keyed by customer and movie, making repeated add requests safe. Removing a movie is scoped to the authenticated customer and requested movie ID.

## Client behavior
- Require sign-in before showing review or wishlist mutation controls.
- Reflect the API response rather than assuming a write succeeded.
- Display validation errors beside the relevant form fields.
- Keep public reviewer information limited to fields returned by the API.

## Related guides
- [Movie discovery](movie-discovery.md)
- [Authentication](authentication.md)
- [Audit logging](audit-logging.md)
