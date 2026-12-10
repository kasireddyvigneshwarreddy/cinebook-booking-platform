# Booking History Panel

The booking history panel loads the signed-in customer's latest booking records from the API and presents movie and event bookings in a common list.

## Loading and cancellation
The panel uses an AbortController for its request. When the component unmounts or the authentication token changes, the previous request is aborted. Do not update React state after an aborted request.

## Response states
The UI distinguishes loading, error, empty, and populated states. Errors are exposed through an alert role and loading feedback through a status role.

## Booking cards
Movie bookings display the movie, theatre, show time, seat codes, booking code, status, and total. Event bookings display the event, venue, city, event time, ticket type, quantity, booking code, status, and total.

## Currency and dates
Amounts are formatted as INR. Dates are localized to the viewer's locale. Keep formatting consistent and do not infer missing venue or show data.

## Interaction
The panel is a modal dialog with a labelled heading and close button. Preserve keyboard-accessible controls and stop backdrop clicks from closing the panel when the user interacts inside the dialog.
