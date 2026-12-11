# Security policy

Do not commit credentials, email-provider secrets, production logs, or personal contact data. The
production service must run as a non-root container on a loopback-only port behind the
PACK HTTPS reverse proxy, with upload limits and existing input validation retained.

Simulation access has no email/acknowledgement gate. The application does not
collect or persist email addresses or analysis records; obsolete privacy-storage
environment settings cannot enable a removed database writer. Keep rate limits,
no-store responses and resource isolation when changing this workflow.

Report suspected malicious uploads, credential exposure, or unauthorized access privately to the
repository owner without attaching sensitive samples or secret values. Host containment, rotation,
and rollback are governed by the PACK infrastructure repository.
