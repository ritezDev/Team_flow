const express = require('express');
const {
  getProjectIssues,
  createIssue,
  updateIssue,
  deleteIssue,
  getProjectRisks,
  createRisk,
  updateRisk,
  deleteRisk,
} = require('../controllers/issues.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

// Issues
router.get('/project/:projectId', getProjectIssues);
router.post('/', createIssue);
router.patch('/:id', updateIssue);
router.delete('/:id', deleteIssue);

// Risks
router.get('/project/:projectId/risks', getProjectRisks);
router.post('/risks', createRisk);
router.patch('/risks/:id', updateRisk);
router.delete('/risks/:id', deleteRisk);

module.exports = router;
