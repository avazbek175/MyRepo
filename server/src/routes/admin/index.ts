import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { applicationsAdminRouter } from './applications.routes.js';
import { blogAdminRouter } from './blog.routes.js';
import { commandsAdminRouter } from './commands.routes.js';
import { contentAdminRouter } from './content.routes.js';
import { opsAdminRouter } from './ops.routes.js';
import { projectsAdminRouter } from './projects.routes.js';
import { taxonomyAdminRouter } from './taxonomy.routes.js';

/** All admin endpoints require a valid access token; per-route permissions refine access. */
export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(contentAdminRouter);
adminRouter.use(projectsAdminRouter);
adminRouter.use(applicationsAdminRouter);
adminRouter.use(blogAdminRouter);
adminRouter.use(taxonomyAdminRouter);
adminRouter.use(commandsAdminRouter);
adminRouter.use(opsAdminRouter);
