const express = require('express');
const { getAuditLogs, exportAuditLogs } = require('../controllers/audit.controller');
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');

const router = express.Router();

router.use(protect);

router.get('/', getAuditLogs);
router.get('/export', exportAuditLogs);

module.exports = router;
