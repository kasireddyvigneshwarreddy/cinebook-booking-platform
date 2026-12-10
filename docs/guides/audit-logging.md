# Audit Logging

The audit service records security- and operations-relevant actions in the activity log.

## Recorded fields
Each record includes an optional actor ID, action name, entity type, optional entity ID, optional IP address, and optional metadata object. Missing optional identifiers are stored as null.

## Reliability
Audit persistence is isolated from the primary request path: a failed audit insert is logged and does not throw back into the business operation. This prevents an audit-storage outage from unexpectedly blocking audited operations.

## Naming guidance
Use stable, uppercase action names that describe the event. Keep entity types consistent with the domain model.

## Data minimization
Do not place passwords, bearer tokens, payment secrets, raw reset tokens, or unnecessary personal data in metadata. Store only what is needed for investigation and operational accountability.

## Operations
Monitor audit persistence warnings and investigate repeated failures. Audit records complement application logs; they are not a substitute for access controls or database backups.

## Related guides
- [Authentication](authentication.md)
- [Email notifications](email-notifications.md)
- [Security checklist](security-checklist.md)
