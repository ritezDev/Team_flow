import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ListTodo, GitMerge, ShieldAlert, Users, Plus, CheckCircle,
  Clock, AlertTriangle, FileUp, MessageSquare, Send, Check, X, RefreshCw
} from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store';

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [project, setProject] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);

  // Modals & Drawers
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Form states
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDeps, setTaskDeps] = useState([]);

  // Submission Form
  const [subMessage, setSubMessage] = useState('');
  const [subFile, setSubFile] = useState(null);

  // Review Form
  const [reviewDecision, setReviewDecision] = useState('Approved');
  const [reviewComment, setReviewComment] = useState('');

  // Workflow Config Form
  const [workflowLevels, setWorkflowLevels] = useState([]);

  useEffect(() => {
    fetchProjectDetails();
  }, [id]);

  const fetchProjectDetails = async () => {
    try {
      const res = await api.get(`/projects/${id}`);
      setProject(res.data.data);
      setWorkflowLevels(res.data.data.workflowLevels || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tasks', {
        title: taskTitle,
        description: taskDesc,
        projectId: Number(id),
        assigneeId: taskAssignee ? Number(taskAssignee) : null,
        priority: taskPriority,
        dependencies: taskDeps.map(Number),
      });
      setShowTaskModal(false);
      setTaskTitle('');
      setTaskDesc('');
      fetchProjectDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create task');
    }
  };

  const handleCreateSubmission = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    try {
      const formData = new FormData();
      formData.append('taskId', selectedTask.id);
      formData.append('message', subMessage);
      if (subFile) formData.append('file', subFile);

      await api.post('/submissions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setShowSubmitModal(false);
      setSubMessage('');
      setSubFile(null);
      fetchProjectDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Submission failed');
    }
  };

  const handleReviewSubmission = async (e) => {
    e.preventDefault();
    if (!selectedTask || !selectedTask.submissions?.[0]) return;
    const subId = selectedTask.submissions[0].id;
    try {
      await api.post(`/submissions/${subId}/reviews`, {
        decision: reviewDecision,
        comment: reviewComment,
      });
      setShowReviewModal(false);
      setReviewComment('');
      fetchProjectDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Review submission failed');
    }
  };

  const handleSaveWorkflow = async () => {
    try {
      await api.put(`/workflows/project/${id}`, { levels: workflowLevels });
      alert('Workflow levels saved successfully');
      fetchProjectDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update workflow');
    }
  };

  if (loading || !project) {
    return <div style={{ padding: '32px' }}>Loading workspace...</div>;
  }

  return (
    <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 800 }}>{project.name}</h1>
            <span className="badge" style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1' }}>{project.status}</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>{project.description}</p>
        </div>
      </div>

      {/* Nav Tabs */}
      <div style={{
        display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-default)', paddingBottom: '8px',
      }}>
        {[
          { id: 'tasks', name: 'Tasks & Submissions', icon: ListTodo },
          { id: 'workflows', name: 'Approval Workflows', icon: GitMerge },
          { id: 'risks', name: 'Risks & Issues', icon: ShieldAlert },
          { id: 'members', name: 'Team Members', icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '8px 16px', borderRadius: '10px',
                background: isActive ? 'var(--bg-card)' : 'transparent',
                color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                fontWeight: isActive ? 700 : 500, border: 'none', cursor: 'pointer',
                boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Icon size={16} /> {tab.name}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Tasks & Submissions */}
      {activeTab === 'tasks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Task Execution Board</h3>
            <button
              onClick={() => setShowTaskModal(true)}
              style={{
                padding: '8px 14px', borderRadius: '10px',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: 'white', border: 'none', fontWeight: 600, fontSize: '13px',
                display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
              }}
            >
              <Plus size={16} /> Add Task
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {project.tasks?.map((task) => (
              <div key={task.id} style={{
                background: 'var(--bg-card)', padding: '20px', borderRadius: '14px',
                border: '1px solid var(--border-default)', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <span className="badge" style={{
                      background: task.status === 'Completed' ? 'rgba(16,185,129,0.1)' : task.status === 'In Review' ? 'rgba(245,158,11,0.1)' : 'rgba(99,102,241,0.1)',
                      color: task.status === 'Completed' ? '#10b981' : task.status === 'In Review' ? '#f59e0b' : '#6366f1',
                    }}>
                      {task.status}
                    </span>
                    <h4 style={{ fontSize: '16px', fontWeight: 600 }}>{task.title}</h4>
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{task.description}</p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {/* Action buttons based on status */}
                  <button
                    onClick={() => { setSelectedTask(task); setShowSubmitModal(true); }}
                    style={{
                      padding: '6px 12px', borderRadius: '8px',
                      background: 'var(--bg-tertiary)', border: '1px solid var(--border-default)',
                      fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    Submit Version
                  </button>

                  <button
                    onClick={() => { setSelectedTask(task); setShowReviewModal(true); }}
                    style={{
                      padding: '6px 12px', borderRadius: '8px',
                      background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none',
                      fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    Review / Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Workflows */}
      {activeTab === 'workflows' && (
        <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '16px', border: '1px solid var(--border-default)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>Approval Pipeline Levels</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
            {workflowLevels.map((level, idx) => (
              <div key={idx} style={{
                display: 'flex', alignItems: 'center', gap: '16px',
                padding: '16px', borderRadius: '12px', background: 'var(--bg-tertiary)',
              }}>
                <span style={{
                  width: '28px', height: '28px', borderRadius: '50%', background: '#6366f1', color: 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '12px',
                }}>
                  {level.levelOrder || idx + 1}
                </span>
                <input
                  type="text" value={level.name}
                  onChange={(e) => {
                    const newL = [...workflowLevels];
                    newL[idx].name = e.target.value;
                    setWorkflowLevels(newL);
                  }}
                  style={{
                    padding: '8px 12px', borderRadius: '8px', background: 'var(--bg-card)',
                    border: '1px solid var(--border-default)', color: 'var(--text-primary)', flex: 1,
                  }}
                />
              </div>
            ))}
          </div>
          <button
            onClick={handleSaveWorkflow}
            style={{
              padding: '10px 20px', borderRadius: '10px', background: '#6366f1', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer',
            }}
          >
            Save Pipeline Configuration
          </button>
        </div>
      )}

      {/* Modal: New Task */}
      {showTaskModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }}>
          <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '16px', width: '100%', maxWidth: '440px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Create Task</h3>
            <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                type="text" placeholder="Title" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
              />
              <textarea
                placeholder="Description" value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
              />
              <button type="submit" style={{ padding: '10px', background: '#6366f1', color: 'white', borderRadius: '8px', border: 'none', fontWeight: 600 }}>Create</button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Submit Version */}
      {showSubmitModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }}>
          <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '16px', width: '100%', maxWidth: '440px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Submit Work Version</h3>
            <form onSubmit={handleCreateSubmission} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <textarea
                placeholder="Version submission notes..." value={subMessage} onChange={(e) => setSubMessage(e.target.value)} required
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
              />
              <input type="file" onChange={(e) => setSubFile(e.target.files[0])} />
              <button type="submit" style={{ padding: '10px', background: '#6366f1', color: 'white', borderRadius: '8px', border: 'none', fontWeight: 600 }}>Submit</button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Review */}
      {showReviewModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }}>
          <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '16px', width: '100%', maxWidth: '440px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Review Submission</h3>
            <form onSubmit={handleReviewSubmission} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <select
                value={reviewDecision} onChange={(e) => setReviewDecision(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
              >
                <option value="Approved">Approve</option>
                <option value="Changes Requested">Request Changes</option>
                <option value="Rejected">Reject</option>
              </select>
              <textarea
                placeholder="Review comments / feedback..." value={reviewComment} onChange={(e) => setReviewComment(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
              />
              <button type="submit" style={{ padding: '10px', background: '#6366f1', color: 'white', borderRadius: '8px', border: 'none', fontWeight: 600 }}>Save Decision</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
