# Cloudflare R2 Storage Documentation

## Overview
Cloudflare R2 (Rados) storage for application files (uploads, media, backups). R2 provides S3-compatible storage without egress fees, making it cost-effective for serving application assets.

## When to Use R2
- Set `STORAGE_DRIVER=r2` in `.env`
- Set all R2_* environment variables
- Use when you need scalable object storage without egress costs
- Alternative: local disk storage (`STORAGE_DRIVER=local`)

## Required Environment Variables

| Variable | Description | Example |
|---|---|---|
| `R2_ACCOUNT_ID` | Cloudflare account ID | `abc123def456` |
| `R2_ACCESS_KEY_ID` | R2 access key | `ABCDEFGHIJKLMNOPQRSTUVWXYZ012345` |
| `R2_SECRET_ACCESS_KEY` | R2 secret key | `abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789` |
| `R2_BUCKET_NAME` | R2 bucket name | `portfolio-uploads` |
| `R2_PUBLIC_URL` | Public URL prefix (optional) | `https://portfolio-uploads.r2.cloudflarestorage.com` |

## Server-Side Configuration

### Prisma Schema Integration
The Prisma schema uses `DownloadSource` model with `provider: DownloadProvider.R2`. When `STORAGE_DRIVER=r2`, the server automatically routes media operations through the R2 SDK.

### AWS SDK Configuration
```typescript
import { S3Client } from '@aws-sdk/client-s3';

export const r2Client = new S3Client({
  region: 'auto', // R2 uses 'auto'
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});
```

### Media Upload Flow
1. Admin uploads via `POST /admin/media` (multipart: file, altText, title, folder)
2. Server validates: extension allowlist + MIME type + magic-byte detection
3. Max image: 10 MB; text/json: ≤2 MB
4. Rejected: SVG, executables, empty files, mismatched MIME
5. Valid files uploaded to R2 bucket with key: `uploads/${filename}-${uuid}`
6. Response returns R2 public URL or local path

### Media Retrieval
- **Raw access**: `GET /api/v1/media/:id/raw` streams from R2
- **Public URL**: If `R2_PUBLIC_URL` set, returns `{url: `${R2_PUBLIC_URL}/${key}`, provider: 'r2'}`
- **Presigned URL**: When `R2_PUBLIC_URL` not set, generates time-limited S3 presigned URL

### Download Source Providers
When creating/updating application download sources, the provider field can be:
- `R2` - File stored in R2, URL generated via SDK
- `GOOGLE_DRIVE` - Google Drive integration
- `GITHUB_RELEASES` - GitHub Releases API
- `DROPBOX` - Dropbox API
- `CUSTOM_URL` - Direct URL provided by admin

## R2 Public URL Mode

### With `R2_PUBLIC_URL` Set
- Files are stored with public read permission
- URLs are direct: `${R2_PUBLIC_URL}/${key}`
- No presigned URL needed
- Best for: publicly accessible assets (project covers, application icons)

### Without `R2_PUBLIC_URL` (Private Mode)
- Files stored with private permission
- URLs generated via presigned URL (valid for 24 hours typically)
- Better for: sensitive files, internal assets
- Server endpoint `/api/v1/media/:id/raw` serves the file with proper headers

## File Validation (R2 + Local)

### Extension Allowlist
```
Images: jpeg, png, gif, webp, svg* (SVG rejected via magic-byte)
Documents: pdf, txt, json, csv, xml
Archives: zip, rar, tar, gz
Audio: mp3, wav, ogg, m4a
Video: mp4, webm, mov, avi
```

### MIME Type Detection
- Uses `file` command (magic-byte detection) for accurate MIME
- Declared MIME must match detected MIME
- Mismatched → 400 VALIDATION_ERROR

### Size Limits
| Type | Max Size |
|---|---|
| Images | 10 MB |
| Text/JSON | 2 MB |
| Other | 5 MB |

### Rejected File Types
- SVG (security: potential XSS)
- Executables (.exe, .sh, .bin, etc.)
- Empty files (0 bytes)
- Files with mismatched declared vs actual MIME
- Files exceeding size limits

## R2 Lifecycle Rules (Cost Optimization)

### Recommended Rules
```json
{
  "Rules": [
    {
      "ID": " transition-to-cooler-storage",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "Transitions": [
        {
          "Days": 30,
          "StorageClass": "Standard_IA"
        }
      ]
    },
    {
      "ID": " transition-to-glacier",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "NoncurrentVersionTransitions": [
        {
          "Days": 90,
          "StorageClass": "Glacier"
        }
      ]
    },
    {
      "ID": " expire-versions",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "Expiration": {
        "Days": 365
      }
    }
  ]
}
```

## Monitoring & Metrics

### Storage Usage
- Bucket size dashboard in Cloudflare dashboard
- API calls: PutObject, GetObject, DeleteObject
- Data transfer: ingress (free) + egress (monitored)

### Error Tracking
- 403 Forbidden: permission issues
- 404 Not Found: key doesn't exist
- 405 Method Not Allowed: wrong HTTP method
- 500 Internal Error: SDK or network issues

### Common Issues
| Problem | Solution |
|---|---|
| `Missing credentials` | Check R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY |
| `Invalid bucket name` | Ensure bucket exists and name is valid |
| `Connection timeout` | Check network connectivity to `r2.cloudflarestorage.com` |
| `403 Access Denied` | Verify R2_ACCOUNT_ID matches bucket region |
| `Egress fees unexpected` | R2 has no egress fees; verify billing dashboard |

## Migration from Local to R2

### Steps
1. Set `STORAGE_DRIVER=r2` in `.env`
2. Set all R2_* environment variables
3. Run: `npx prisma migrate deploy` (updates DownloadSource schema)
4. Upload existing local files to R2 bucket
5. Update database: mark existing `DownloadSource` records with `provider: R2`
6. Test upload/download flow
7. Remove local files after verification

### Rollback
1. Set `STORAGE_DRIVER=local`
2. Remove R2 credentials from `.env`
3. Revert DownloadSource provider values
4. Run `npx prisma migrate reset` if schema changed
5. Restore files from R2 to local `server/storage/uploads`

## Development Testing

### Local Development without R2
- Set `STORAGE_DRIVER=local`
- Files stored in `server/storage/uploads`
- Access via `/api/v1/media/:id/raw`
- No cloud credentials needed

### Testing with R2 Emulator
- Cloudflare does not provide a local R2 emulator
- Use local storage for development
- Integration tests require actual R2 credentials or mocked S3 client

## Security Considerations

### Bucket Permissions
- Read: Public (if `R2_PUBLIC_URL` set) or authenticated
- Write: Server application only
- Delete: Server application only

### Access Control
- Never expose R2 secret key in client code
- Server-side only: SDK credentials
- Validate all uploads MIME/type/size before storage
- Use R2_PUBLIC_URL only for truly public assets

### Rate Limiting
- Upload endpoints rate-limited (10 requests/min per IP)
- Large file uploads may be throttled
- Denial-of-service prevention via size limits

## API Endpoints Related to R2

| Endpoint | Description |
|---|---|
| `POST /admin/media` | Upload file to R2 (or local) |
| `GET /api/v1/media/:id/raw` | Stream file from R2 (or local) |
| `DELETE /admin/media/:id` | Delete file from R2 (or local) |
| `GET /api/v1/public/applications/:slug/download/:sourceId` | Download via provider (R2 URL resolved) |

## R2 and the Download Source Schema

### DownloadSource Model Fields (relevant to R2)
- `provider`: `DownloadProvider.R2` 
- `url`: R2 key/path (e.g., `uploads/project-cover-abc123.jpg`)
- `isActive`: Whether this source is active
- `isPrimary`: Whether this is the primary source
- `fileSizeBytes`: Size of the uploaded file
- `sortOrder`: Order for display

### Example R2 Download Source
```json
{
  "provider": "R2",
  "url": "uploads/portfolio-cover-20240115-abc123.jpg",
  "isActive": true,
  "isPrimary": true,
  "fileSizeBytes": 245760,
  "sortOrder": 0
}
```
