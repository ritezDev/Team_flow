const prisma = require('../db');

const logActivity = (action, entityType) => {
  return async (req, res, next) => {
    // We hook into res.send to capture the response after it finishes
    const originalSend = res.send;
    res.send = function (body) {
      res.send = originalSend;
      res.send(body);

      // Try parsing body if it's JSON
      let parsedBody;
      try {
        parsedBody = JSON.parse(body);
      } catch (e) {
        parsedBody = body;
      }

      // Only log on successful creation/update/delete operations
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const userId = req.user ? req.user.id : null;
        let entityId = null;
        
        // Try to infer entityId from response data or params
        if (parsedBody && parsedBody.data && parsedBody.data.id) {
          entityId = parsedBody.data.id;
        } else if (req.params.id) {
          entityId = parseInt(req.params.id);
        }

        const projectId = req.body.projectId || req.params.projectId || null;
        
        let description = `User ${userId || 'System'} performed ${action} on ${entityType}`;
        
        prisma.auditLog.create({
          data: {
            userId,
            action,
            entityType,
            entityId: entityId ? parseInt(entityId) : null,
            projectId: projectId ? parseInt(projectId) : null,
            description,
            ipAddress: req.ip || req.connection.remoteAddress,
          }
        }).catch(err => console.error('Failed to write audit log:', err));
      }
    };
    next();
  };
};

module.exports = { logActivity };
