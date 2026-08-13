const prisma = require('../db');

// Global role checker (Admin, etc)
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'User role is not authorized to access this route' });
    }
    next();
  };
};

// Project specific role checker
const authorizeProjectRole = (...roles) => {
  return async (req, res, next) => {
    const projectId = parseInt(req.params.projectId || req.params.id);
    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required for this action' });
    }

    if (req.user.role === 'ADMIN') {
      return next(); // Admins can do anything
    }

    try {
      // Check if user is the owner
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { ownerId: true }
      });

      if (!project) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }

      if (project.ownerId === req.user.id) {
        return next(); // Owner can do anything
      }

      const member = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId: req.user.id
          }
        }
      });

      if (!member || !roles.includes(member.role)) {
        return res.status(403).json({ success: false, message: 'You do not have the required project role for this action' });
      }

      req.projectRole = member.role;
      next();
    } catch (err) {
      next(err);
    }
  };
};

module.exports = { authorize, authorizeProjectRole };
