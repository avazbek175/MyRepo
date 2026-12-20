# Backup and Restore Documentation

## Overview
Backup and restore procedures for the Developer Portfolio Platform database and uploaded files.

## Database Backup

### Prerequisites
- PostgreSQL 18 client tools (`pg_dump`, `psql`)
- Access to the database with appropriate permissions
- Sufficient disk space for the backup file

### Full Database Backup
```powershell
# Backup the portfolio database
pg_dump -U postgres -F c -b -f portfolio.backup postgres://postgres:postgres@localhost:55432/portfolio

# Or with custom format and compression
pg_dump -U postgres -F c -Z 9 -f portfolio.backup postgres://postgres:postgres@localhost:55432/portfolio
```

### Backup with Schema Only (no data)
```powershell
pg_dump -U postgres -s -f schema.only.sql postgres://postgres:postgres@localhost:55432/portfolio
```

### Backup Including/Test Database
```powershell
# Backup test database
pg_dump -U postgres -F c -b -f portfolio_test.backup postgres://postgres:postgres@localhost:55433/portfolio_test
```

## File Backup (R2/Storage)

### R2 Backup
- R2 provides built-in versioning and lifecycle rules
- Enable versioning on the bucket for automatic backups
- Use Cloudflare dashboard or API to manage snapshots

### Local Storage Backup
```powershell
# Backup uploads directory
tar -czf uploads.backup.tar.gz server/storage/uploads

# Or copy recursively
xcopy server\storage\uploads ..\backups\uploads /E /H
```

## Restore Procedure

### Database Restore

#### From Custom Format Backup
```powershell
# Restore portfolio database
pg_dump -U postgres -F c -d portfolio < portfolio.backup

# Or using psql directly
psql -U postgres -d portfolio -c "RESTORE FROM 'portfolio.backup'"
```

#### From Schema + Data
```powershell
# Restore using pg_restore
pg_restore -U postgres -d portfolio portfolio.backup

# Or step by step
pg_dump -U postgres -F c -d portfolio > /tmp/portfolio.sql
psql -U postgres -f /tmp/portfolio.sql
```

#### Test Database Restore
```powershell
pg_restore -U postgres -d portfolio_test portfolio_test.backup
```

### File Restore (R2)
```powershell
# Download from R2 using AWS CLI
aws s3 cp s3://your-bucket/backups/ uploads/ --recursive

# Or via Cloudflare dashboard
```

### File Restore (Local)
```powershell
# Restore uploads directory
tar -xzf uploads.backup.tar.gz -C server/storage/
# Or robocopy
robocopy ..\backups\uploads server\storage\uploads /E
```

## Automated Backup Scripts

### Backup Script (`scripts/backup-db.mjs`)
```javascript
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function backup() {
  const { data, error } = await supabase.storage
    .from('backups')
    .upload(`portfolio-${new Date().toISOString().split('T')[0]}.sql`,
      fs.readFileSync('portfolio.dump')
    );
  
  if (error) throw error;
  console.log('Backup uploaded to Supabase:', data.path);
}

backup().catch(console.error);
```

### Restore Script (`scripts/restore-db.mjs`)
```javascript
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function restore() {
  const { error } = await supabase.storage
    .from('backups')
    .download('portfolio-latest.sql');
  
  if (error) throw error;
  
  const arr = await url.text();
  fs.writeFileSync('portfolio.restored.sql', arr);
  
  console.log('Backup downloaded and restored');
}

restore().catch(console.error);
```

## Disaster Recovery

### Recovery Time Objective (RTO)
- Database restore: ≤ 30 minutes
- File restore: ≤ 15 minutes
- Full service recovery: ≤ 1 hour

### Recovery Point Objective (RPO)
- Database: Latest backup (typically hourly)
- Files: Real-time replication (R2) or last snapshot (local)

### Checklist
- [ ] Backup exists and is valid
- [ ] Backup contains all required tables (Admin, AdminSession, Project, Application, etc.)
- [ ] Prisma schema matches database state
- [ ] Environment variables are correct
- [ ] Test database can be recreated from seed
- [ ] R2 bucket access verified (if applicable)
- [ ] Migration history is intact in version control
- [ ] Contact info for database admin is current

## Important Notes
- Never run destructive DB ops (`prisma migrate reset`) without confirming data loss
- Tests use isolated test DB (`portfolio_test` on port 55433) - never modify production DB during test runs
- Seed data is executed at global setup; test schema is dropped/recreated per run
- Embedded PostgreSQL (dev DB) stores data in `.pgdata` directory - backup this folder too
- R2 backups should include versioning enabled for full recovery
- Always verify backup integrity before relying on it for production recovery