# Event Discovery

The event listing endpoint returns active events with category, city, and ticket information.

## Query parameters
| Parameter | Behavior |
| --- | --- |
| `search` | Case-insensitive match against title, description, and venue name |
| `category` | Category slug, normalized to lowercase |
| `citySlug` | Active city slug, normalized to lowercase |
| `featured` | Set to `true` to filter featured events |
| `from` / `to` | Optional date bounds |
| `page` | Positive integer; defaults to 1 |
| `limit` | Integer from 1 to 50; defaults to 12 |

## Date behavior
Events are filtered from the current time forward. A supplied future `from` value becomes the lower bound; otherwise the current time is used. A supplied `to` value becomes the upper bound. Invalid dates and reversed ranges return a validation error.

## Pagination
The API fetches one extra record to calculate `hasMore`. The response includes the effective page, limit, and `hasMore` flag. Use these values rather than inferring whether another page exists from the number of cards visible.

## Detail lookup
The detail endpoint resolves active events by ID or slug and includes category, city summary, and tickets ordered by price.

## UI recommendations
Show clear empty, loading, and error states. Preserve filters when moving between pages, and reset the page to 1 when a filter changes.

## Related guides
- [Movie discovery](movie-discovery.md)
- [Booking flow](booking-flow.md)
- [Seat locking](seat-locking.md)
