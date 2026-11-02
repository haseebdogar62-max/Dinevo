# Source this file ONLY in the restricted Claude development sandbox:  source infrastructure/scripts/sandbox-env.sh
# In that sandbox the Prisma engine download host (binaries.prisma.sh) is blocked, so `prisma generate`
# needs a dummy schema-engine path. Client generation does not use the schema engine.
# Normal machines and CI do not need this.
export PRISMA_SCHEMA_ENGINE_BINARY=/bin/true
export PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1

# Local services started by infrastructure/scripts/dev-services.sh
export CAFEOS_DB_HOST=127.0.0.1
export CAFEOS_DB_PORT=5433
export CAFEOS_SUPERUSER_URL=postgresql://postgres@127.0.0.1:5433/postgres
export REDIS_URL=redis://127.0.0.1:6380
