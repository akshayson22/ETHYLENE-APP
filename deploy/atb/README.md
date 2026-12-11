# Stateless ATB deployment

Historical profile only. ATB hosting is retired; do not enable or restart it.
The active private-VM deployment is documented in `docs/DEPLOYMENT_AND_ROLLBACK.md`.
The application no longer has an email/acknowledgement gate or database writer.

The service binds only to `127.0.0.1:8002`, runs without privileges, and receives writable temporary space only through systemd `PrivateTmp`. It must not receive a database volume, analytics integration, email exporter, or persistent upload directory.

Release procedure: fast-forward `main`, install `requirements.lock` with hashes into the existing virtual environment, restart only `ethyleneprediction.service`, verify `http://127.0.0.1:8002/health`, validate Nginx, and then verify the public route. Do not modify the host certificate, accounts, monitoring, or other applications.
