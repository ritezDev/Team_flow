const prisma = require('../db');

const logEvent = async ({ userId, action, entityType, entityId, projectId, description, ipAddress }) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId ? parseInt(userId) : null,
        action,
        entityType,
        entityId: entityId ? parseInt(entityId) : null,
        projectId: projectId ? parseInt(projectId) : null,
        description,
        ipAddress: ipAddress || null,
      },
    });
  } catch (error) {
    console.error('Audit logging failed:', error);
  }
};

module.exports = { logEvent };
