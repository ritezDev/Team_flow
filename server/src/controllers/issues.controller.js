const prisma = require('../db');
const { logEvent } = require('../utils/audit');

// Issues
const getProjectIssues = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const issues = await prisma.issue.findMany({
      where: { projectId },
      include: {
        owner: { select: { id: true, name: true } },
        relatedTask: { select: { id: true, title: true } },
      },
    });
    res.json({ success: true, data: issues });
  } catch (error) {
    next(error);
  }
};

const createIssue = async (req, res, next) => {
  try {
    const { title, description, severity, priority, ownerId, relatedTaskId, projectId } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ success: false, message: 'Title and Project ID are required' });
    }

    const issue = await prisma.issue.create({
      data: {
        title,
        description,
        severity: severity || 'Low',
        priority: priority || 'Low',
        ownerId: ownerId ? parseInt(ownerId) : null,
        relatedTaskId: relatedTaskId ? parseInt(relatedTaskId) : null,
        projectId: parseInt(projectId),
      },
    });

    await logEvent({
      userId: req.user.id,
      action: 'Issue Created',
      entityType: 'Issue',
      entityId: issue.id,
      projectId: issue.projectId,
      description: `Issue "${issue.title}" was created by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: issue });
  } catch (error) {
    next(error);
  }
};

const updateIssue = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, severity, priority, ownerId, relatedTaskId, status, resolution } = req.body;

    const issue = await prisma.issue.findUnique({ where: { id } });
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found' });
    }

    const updated = await prisma.issue.update({
      where: { id },
      data: {
        title: title || undefined,
        description: description !== undefined ? description : undefined,
        severity: severity || undefined,
        priority: priority || undefined,
        ownerId: ownerId !== undefined ? (ownerId ? parseInt(ownerId) : null) : undefined,
        relatedTaskId: relatedTaskId !== undefined ? (relatedTaskId ? parseInt(relatedTaskId) : null) : undefined,
        status: status || undefined,
        resolution: resolution !== undefined ? resolution : undefined,
      },
    });

    await logEvent({
      userId: req.user.id,
      action: status === 'Resolved' ? 'Issue Resolved' : 'Issue Updated',
      entityType: 'Issue',
      entityId: id,
      projectId: issue.projectId,
      description: `Issue "${updated.title}" was updated by ${req.user.name}. Status: ${updated.status}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

const deleteIssue = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const issue = await prisma.issue.findUnique({ where: { id } });
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found' });
    }

    await prisma.issue.delete({ where: { id } });

    await logEvent({
      userId: req.user.id,
      action: 'Issue Deleted',
      entityType: 'Issue',
      entityId: id,
      projectId: issue.projectId,
      description: `Issue "${issue.title}" was deleted by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Issue deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// Risks
const getProjectRisks = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const risks = await prisma.risk.findMany({
      where: { projectId },
      include: {
        owner: { select: { id: true, name: true } },
      },
    });
    res.json({ success: true, data: risks });
  } catch (error) {
    next(error);
  }
};

const createRisk = async (req, res, next) => {
  try {
    const { title, description, probability, impact, ownerId, mitigation, projectId } = req.body;

    if (!title || !projectId || !probability || !impact) {
      return res.status(400).json({ success: false, message: 'Title, Project ID, Probability, and Impact are required' });
    }

    const risk = await prisma.risk.create({
      data: {
        title,
        description,
        probability: parseInt(probability),
        impact: parseInt(impact),
        ownerId: ownerId ? parseInt(ownerId) : null,
        mitigation,
        projectId: parseInt(projectId),
      },
    });

    await logEvent({
      userId: req.user.id,
      action: 'Risk Created',
      entityType: 'Risk',
      entityId: risk.id,
      projectId: risk.projectId,
      description: `Risk "${risk.title}" (Score: ${risk.probability * risk.impact}) was created by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: risk });
  } catch (error) {
    next(error);
  }
};

const updateRisk = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, probability, impact, ownerId, mitigation, status } = req.body;

    const risk = await prisma.risk.findUnique({ where: { id } });
    if (!risk) {
      return res.status(404).json({ success: false, message: 'Risk not found' });
    }

    const updated = await prisma.risk.update({
      where: { id },
      data: {
        title: title || undefined,
        description: description !== undefined ? description : undefined,
        probability: probability !== undefined ? parseInt(probability) : undefined,
        impact: impact !== undefined ? parseInt(impact) : undefined,
        ownerId: ownerId !== undefined ? (ownerId ? parseInt(ownerId) : null) : undefined,
        mitigation: mitigation !== undefined ? mitigation : undefined,
        status: status || undefined,
      },
    });

    await logEvent({
      userId: req.user.id,
      action: 'Risk Updated',
      entityType: 'Risk',
      entityId: id,
      projectId: risk.projectId,
      description: `Risk "${updated.title}" was updated by ${req.user.name}. Status: ${updated.status}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

const deleteRisk = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const risk = await prisma.risk.findUnique({ where: { id } });
    if (!risk) {
      return res.status(404).json({ success: false, message: 'Risk not found' });
    }

    await prisma.risk.delete({ where: { id } });

    await logEvent({
      userId: req.user.id,
      action: 'Risk Deleted',
      entityType: 'Risk',
      entityId: id,
      projectId: risk.projectId,
      description: `Risk "${risk.title}" was deleted by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Risk deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjectIssues,
  createIssue,
  updateIssue,
  deleteIssue,
  getProjectRisks,
  createRisk,
  updateRisk,
  deleteRisk,
};
