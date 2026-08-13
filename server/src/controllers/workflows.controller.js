const prisma = require('../db');
const { logEvent } = require('../utils/audit');

const getProjectWorkflows = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const levels = await prisma.workflowLevel.findMany({
      where: { projectId },
      orderBy: { levelOrder: 'asc' },
    });
    res.json({ success: true, data: levels });
  } catch (error) {
    next(error);
  }
};

const updateProjectWorkflows = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { levels } = req.body; // Array of levels: { name, requiredRole, specificApproverId, isMandatory, requireMultiple }

    if (!levels || !Array.isArray(levels)) {
      return res.status(400).json({ success: false, message: 'Invalid levels configuration provided' });
    }

    // Atomic update of workflow levels
    await prisma.$transaction(async (tx) => {
      // 1. Delete old levels
      await tx.workflowLevel.deleteMany({ where: { projectId } });

      // 2. Create new levels with sequential ordering
      for (let i = 0; i < levels.length; i++) {
        const lvl = levels[i];
        await tx.workflowLevel.create({
          data: {
            projectId,
            name: lvl.name,
            levelOrder: i + 1,
            requiredRole: lvl.requiredRole || null,
            specificApproverId: lvl.specificApproverId ? parseInt(lvl.specificApproverId) : null,
            isMandatory: lvl.isMandatory !== undefined ? lvl.isMandatory : true,
            requireMultiple: lvl.requireMultiple !== undefined ? lvl.requireMultiple : false,
          },
        });
      }
    });

    await logEvent({
      userId: req.user.id,
      action: 'Workflow Changed',
      entityType: 'Project',
      entityId: projectId,
      projectId,
      description: `Workflow configurations for project ${projectId} were updated by ${req.user.name}`,
      ipAddress: req.ip,
    });

    const updatedLevels = await prisma.workflowLevel.findMany({
      where: { projectId },
      orderBy: { levelOrder: 'asc' },
    });

    res.json({ success: true, data: updatedLevels });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjectWorkflows,
  updateProjectWorkflows,
};
