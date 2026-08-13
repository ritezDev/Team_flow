const express = require('express');
const {
  getProjectWorkflows,
  updateProjectWorkflows,
} = require('../controllers/workflows.controller');
const { protect } = require('../middlewares/auth.middleware');
const { authorizeProjectRole } = require('../middlewares/role.middleware');

const router = express.Router();

router.use(protect);

router.get('/project/:projectId', getProjectWorkflows);
router.put('/project/:projectId', authorizeProjectRole('Manager'), updateProjectWorkflows);

module.exports = router;
