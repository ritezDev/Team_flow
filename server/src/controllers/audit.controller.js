const prisma = require('../db');

const getAuditLogs = async (req, res, next) => {
  try {
    const { projectId, userId, action, entityType, startDate, endDate, page = 1, limit = 50 } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    const whereClause = {};
    if (projectId) whereClause.projectId = parseInt(projectId);
    if (userId) whereClause.userId = parseInt(userId);
    if (action) whereClause.action = action;
    if (entityType) whereClause.entityType = entityType;

    if (startDate || endDate) {
      whereClause.timestamp = {};
      if (startDate) whereClause.timestamp.gte = new Date(startDate);
      if (endDate) whereClause.timestamp.lte = new Date(endDate);
    }

    // Role check: non-admins can only see logs of projects they are members of
    if (req.user.role !== 'ADMIN') {
      const userProjects = await prisma.projectMember.findMany({
        where: { userId: req.user.id },
        select: { projectId: true },
      });
      const projectIds = userProjects.map(p => p.projectId);
      
      if (whereClause.projectId) {
        if (!projectIds.includes(whereClause.projectId)) {
          return res.status(403).json({ success: false, message: 'Not authorized to view logs for this project' });
        }
      } else {
        whereClause.projectId = { in: projectIds };
      }
    }

    const [logs, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where: whereClause,
        include: {
          user: { select: { name: true, email: true, role: true } },
          project: { select: { name: true } },
        },
        orderBy: { timestamp: 'desc' },
        skip: offset,
        take: limitNum,
      }),
      prisma.auditLog.count({ where: whereClause }),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

const escapeCsvValue = (val) => {
  if (val === null || val === undefined) return '';
  let str = String(val);
  // If there are commas, double quotes, or newlines, wrap in quotes and escape quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const exportAuditLogs = async (req, res, next) => {
  try {
    const { format = 'csv', projectId, userId, action, entityType, startDate, endDate } = req.query;

    const whereClause = {};
    if (projectId) whereClause.projectId = parseInt(projectId);
    if (userId) whereClause.userId = parseInt(userId);
    if (action) whereClause.action = action;
    if (entityType) whereClause.entityType = entityType;

    if (startDate || endDate) {
      whereClause.timestamp = {};
      if (startDate) whereClause.timestamp.gte = new Date(startDate);
      if (endDate) whereClause.timestamp.lte = new Date(endDate);
    }

    // Role check
    if (req.user.role !== 'ADMIN' && req.user.role !== 'PM') {
      return res.status(403).json({ success: false, message: 'Only Admin and PM roles can export logs' });
    }

    // Non-admins can only see logs of projects they are members of
    if (req.user.role !== 'ADMIN') {
      const userProjects = await prisma.projectMember.findMany({
        where: { userId: req.user.id },
        select: { projectId: true },
      });
      const projectIds = userProjects.map(p => p.projectId);
      
      if (whereClause.projectId) {
        if (!projectIds.includes(whereClause.projectId)) {
          return res.status(403).json({ success: false, message: 'Not authorized to export logs for this project' });
        }
      } else {
        whereClause.projectId = { in: projectIds };
      }
    }

    const logs = await prisma.auditLog.findMany({
      where: whereClause,
      include: {
        user: { select: { name: true, email: true } },
        project: { select: { name: true } },
      },
      orderBy: { timestamp: 'desc' },
    });

    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `teamflow-audit-logs-${dateStr}`;

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=${filename}.json`);
      return res.send(JSON.stringify(logs, null, 2));
    }

    // CSV format
    const headers = ['Timestamp', 'User', 'Action', 'Entity', 'Entity ID', 'Project', 'Description', 'IP Address'];
    const csvRows = [headers.join(',')];

    for (const log of logs) {
      const row = [
        escapeCsvValue(log.timestamp.toISOString()),
        escapeCsvValue(log.user ? `${log.user.name} (${log.user.email})` : 'System'),
        escapeCsvValue(log.action),
        escapeCsvValue(log.entityType),
        escapeCsvValue(log.entityId),
        escapeCsvValue(log.project ? log.project.name : 'N/A'),
        escapeCsvValue(log.description),
        escapeCsvValue(log.ipAddress || 'N/A'),
      ];
      csvRows.push(row.join(','));
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}.csv`);
    res.send(csvRows.join('\n'));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAuditLogs,
  exportAuditLogs,
};
