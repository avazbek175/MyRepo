# API Documentation

## Base URL
`/api/v1` (all endpoints prefixed with version)

## Response Format
All API responses follow a unified JSON format:

### Success Response
```json
{
  "success": true
}
```

### Error Response
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": {
      "fieldErrors": {
        "fieldName": ["Error message"]
      }
    }
  }
}
```

## Pagination
List responses include pagination metadata:
```json
{
  "items": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "totalPages": 5
  }
}
```

## Authentication
- **Access JWT**: HS256, 15 min validity, returned in JSON body, client keeps in memory
- **Refresh Token**: 48 random bytes, SHA256 hash stored in `AdminSession`, HttpOnly cookie `pv_refresh` scoped to `/api/v1/auth`, SameSite=Strict
- **CSRF**: Double-submit pattern with cookie `pv_csrf` (non-HttpOnly) + `X-CSRF-Token` header on `/refresh` and `/logout`
- **Refresh Rotation**: Reuse-revocation pattern; current session invalidated on each refresh

## Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/login` | Login with email/password |
| `POST` | `/auth/register` | Register new admin (setup only) |
| `POST` | `/auth/logout` | Logout (CSRF-protected) |
| `POST` | `/auth/refresh` | Refresh access token (CSRF-protected) |
| `GET` | `/auth/me` | Get current admin profile |
| `POST` | `/auth/me/password` | Change password |
| `GET` | `/auth/me/sessions` | List admin sessions |
| `DELETE` | `/auth/me/sessions/:id` | Revoke a session |

### Admin (all require auth + proper RBAC)
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/admin/content/:key` | Get content by key |
| `PUT` | `/admin/content/:key` | Update content (rejects hero/home deletion) |
| `GET` | `/admin/audit-logs` | List audit logs (filtered) |
| `GET` | `/admin/translations` | List translations (paginated, by locale) |
| `POST` | `/admin/translations` | Create translation override |
| `PUT` | `/admin/translations/:id` | Update translation override |
| `DELETE` | `/admin/translations/:id` | Delete translation override |
| `POST` | `/admin/translations/bulk` | Bulk upsert translations |
| `GET` | `/admin/users` | List users (filtered by role) |
| `PUT` | `/admin/users/:id` | Update user (partial, self-protection) |
| `GET` | `/admin/projects` | List projects (filtered) |
| `POST` | `/admin/projects` | Create project |
| `PUT` | `/admin/projects/:id` | Update project (partial) |
| `DELETE` | `/admin/projects/:id` | Soft delete project |
| `POST` | `/admin/projects/:id/restore` | Restore project |
| `DELETE` | `/admin/projects/:id/permanent` | Permanent delete project |
| `GET` | `/admin/applications` | List applications (filtered) |
| `POST` | `/admin/applications` | Create application |
| `PUT` | `/admin/applications/:id` | Update application (partial) |
| `DELETE` | `/admin/applications/:id` | Soft delete application |
| `POST` | `/admin/applications/:id/restore` | Restore application |
| `DELETE` | `/admin/applications/:id/permanent` | Permanent delete application |
| `GET` | `/admin/applications/:id/sources` | List download sources |
| `POST` | `/admin/applications/:id/sources` | Create download source |
| `PUT` | `/admin/applications/:id/sources/:sourceId` | Update download source |
| `DELETE` | `/admin/applications/:id/sources/:sourceId` | Delete download source |
| `PUT` | `/admin/applications/:id/sources/reorder` | Reorder sources |
| `POST` | `/admin/applications/:id/sources/:sourceId/check` | Check source validity |
| `GET` | `/admin/applications/:id/versions` | List versions |
| `POST` | `/admin/applications/:id/versions` | Create version |
| `PUT` | `/admin/applications/:id/versions/:versionId` | Update version |
| `DELETE` | `/admin/applications/:id/versions/:versionId` | Delete version |
| `GET` | `/admin/categories` | List categories |
| `POST` | `/admin/categories` | Create category |
| `PUT` | `/admin/categories/:id` | Update category (partial) |
| `DELETE` | `/admin/categories/:id` | Soft delete category |
| `POST` | `/admin/categories/:id/restore` | Restore category |
| `DELETE` | `/admin/categories/:id/permanent` | Permanent delete category |
| `GET` | `/admin/blog` | List blog posts |
| `POST` | `/admin/blog` | Create blog post |
| `PUT` | `/admin/blog/:id` | Update blog post (partial) |
| `DELETE` | `/admin/blog/:id` | Soft delete blog post |
| `POST` | `/admin/blog/:id/restore` | Restore blog post |
| `DELETE` | `/admin/blog/:id/permanent` | Permanent delete blog post |
| `GET` | `/admin/certificates` | List certificates |
| `POST` | `/admin/certificates` | Create certificate |
| `PUT` | `/admin/certificates/:id` | Update certificate (partial) |
| `DELETE` | `/admin/certificates/:id` | Soft delete certificate |
| `POST` | `/admin/certificates/:id/restore` | Restore certificate |
| `DELETE` | `/admin/certificates/:id/permanent` | Permanent delete certificate |
| `GET` | `/admin/experience` | List experience entries |
| `POST` | `/admin/experience` | Create experience entry |
| `PUT` | `/admin/experience/:id` | Update experience (partial) |
| `DELETE` | `/admin/experience/:id` | Soft delete experience |
| `POST` | `/admin/experience/:id/restore` | Restore experience |
| `DELETE` | `/admin/experience/:id/permanent` | Permanent delete experience |
| `GET` | `/admin/education` | List education entries |
| `POST` | `/admin/education` | Create education entry |
| `PUT` | `/admin/education/:id` | Update education (partial) |
| `DELETE` | `/admin/education/:id` | Soft delete education |
| `POST` | `/admin/education/:id/restore` | Restore education |
| `DELETE` | `/admin/education/:id/permanent` | Permanent delete education |
| `GET` | `/admin/media` | Media storage summary |
| `POST` | `/admin/media` | Upload media (multipart) |
| `DELETE` | `/admin/media/:id` | Delete media (force checked) |
| `GET` | `/admin/messages` | List messages (filtered) |
| `PUT` | `/admin/messages/:id/read` | Mark message as read |
| `DELETE` | `/admin/messages/:id` | Delete message |
| `GET` | `/admin/analytics` | Analytics data (KPI, charts) |
| `GET` | `/admin/seo` | SEO settings |
| `PUT` | `/admin/seo` | Update SEO settings |
| `GET` | `/admin/navigation` | List navigation items |
| `POST` | `/admin/navigation` | Create navigation item |
| `PUT` | `/admin/navigation/:id` | Update navigation item |
| `DELETE` | `/admin/navigation/:id` | Delete navigation item |
| `GET` | `/admin/social-links` | List social links |
| `POST` | `/admin/social-links` | Create social link |
| `PUT` | `/admin/social-links/:id` | Update social link |
| `DELETE` | `/admin/social-links/:id` | Delete social link |
| `GET` | `/admin/settings` | Site settings |
| `PUT` | `/admin/settings` | Update site settings |
| `GET` | `/admin/users/permissions` | List permission mappings |

### Public (no auth required, optional auth for preview)
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v1/public/contact` | Submit contact form |
| `GET` | `/api/v1/public/analytics/pageview` | Track pageview (202) |
| `GET` | `/api/v1/public/translations` | Get all translations |
| `GET` | `/api/v1/public/applications` | List applications (paginated) |
| `GET` | `/api/v1/public/applications/:slug` | Get application detail |
| `GET` | `/api/v1/public/applications/:slug/download/:sourceId` | Download source (with dedup) |
| `GET` | `/api/v1/public/blog` | List blog posts |
| `GET` | `/api/v1/public/blog/:slug` | Get blog post |
| `GET` | `/sitemap.xml` | Sitemap XML |
| `GET` | `/robots.txt` | Robots txt |
| `GET` | `/api/v1/health` | Health check |

### File Upload
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/admin/media` | Upload media (multipart: file, altText, title, folder) |

### Download Flow
1. `GET /api/v1/public/applications/:slug/download/:sourceId` (optionalAuth)
2. Validates active source, resolves provider URL
3. Records `DownloadEvent` (dedupes within 10s; preview logged with `isAdminPreview=true`, no counter increment)
4. Returns `{url, provider, filename, recorded, duplicate, preview}`
5. `Cache-Control: no-store` header

### Download Providers
- **R2**: When `STORAGE_DRIVER=r2` and R2_* env vars present
- **Local Disk**: `server/storage/uploads` streamed via `/api/v1/media/:id/raw`
- **Google Drive**: When `GOOGLE_DRIVE_CLIENT_ID` set
- **GitHub Releases**: When `GITHUB_RELEASES_TOKEN` set
- **Dropbox**: When `DROPBOX_APP_KEY` set
- **Custom URL**: When `CUSTOM_URL` set; resolves as direct link

### Validation
- Extension allowlist + declared MIME + magic-byte detection
- Max image: 10 MB; text/json: ≤2 MB
- Rejects: SVG, executables, empty files, mismatched MIME

### Rate Limiting
- Login: keyed by IP + email, 5 attempts per 15 min
- General: configured per-endpoint

### Helmet
- `contentSecurityPolicy`, `crossOriginOpenerPolicy`, `crossOriginResourcePolicy`, `referrerPolicy`, `xssContentTypeOptions`, `frameguard`, `hidePoweredBy`

### CORS
- Allowlist configured via `CORS_ORIGIN` env var
- Credentials supported with HttpOnly cookies

### Error Codes
- `VALIDATION_ERROR` (400)
- `UNAUTHENTICATED` (401)
- `FORBIDDEN` (403)
- `NOT_FOUND` (404)
- `RATE_LIMITED` (429)
- `CONFLICT` (409) - for delete with active usages
- `INTERNAL_ERROR` (500)
