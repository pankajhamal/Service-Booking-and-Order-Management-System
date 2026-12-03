#!/bin/sh
set -e

echo "Running database migrations..."
alembic upgrade head

# Demo data (admin, customer, services). The seed script is idempotent, so it is safe on every start.
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
    echo "Seeding demo data..."
    python -m scripts.seed
fi

exec "$@"
