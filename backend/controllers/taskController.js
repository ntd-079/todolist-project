const { getSupabase } = require('../config/db');

const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);

const formatTask = (row) => ({
  id: row.id,
  _id: row.id,
  user: row.user_id,
  title: row.title,
  priority: row.priority,
  dueDate: row.due_date || '',
  completed: Boolean(row.completed),
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

// @desc    Get all tasks for logged in user
// @route   GET /api/tasks
exports.getTasks = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    const tasks = (data || []).map(formatTask);
    res.status(200).json({ success: true, count: tasks.length, data: tasks });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Create new task for logged in user
// @route   POST /api/tasks
exports.createTask = async (req, res) => {
  try {
    const { title, priority, dueDate, completed } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, error: 'Please add a task title' });
    }

    const validPriority = VALID_PRIORITIES.has(priority) ? priority : 'medium';

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        user_id: req.user.id,
        title: title.trim(),
        priority: validPriority,
        due_date: dueDate || '',
        completed: Boolean(completed)
      })
      .select('*')
      .single();

    if (error) {
      return res.status(400).json({ success: false, error: error.message });
    }

    res.status(201).json({ success: true, data: formatTask(data) });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

// @desc    Update task status or details
// @route   PUT /api/tasks/:id
exports.updateTask = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: task, error: findError } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      if (findError.code === '22P02') {
        return res.status(404).json({ success: false, error: 'Task not found' });
      }
      return res.status(400).json({ success: false, error: findError.message });
    }

    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    // Ensure logged in user owns this task
    if (task.user_id !== req.user.id) {
      return res.status(401).json({ success: false, error: 'Not authorized to update this task' });
    }

    const updates = {};
    if (typeof req.body.title === 'string' && req.body.title.trim()) {
      updates.title = req.body.title.trim();
    }
    if (typeof req.body.priority === 'string' && VALID_PRIORITIES.has(req.body.priority)) {
      updates.priority = req.body.priority;
    }
    if (typeof req.body.dueDate === 'string') {
      updates.due_date = req.body.dueDate;
    }
    if (typeof req.body.completed === 'boolean') {
      updates.completed = req.body.completed;
    }

    const { data: updatedTask, error: updateError } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();

    if (updateError) {
      return res.status(400).json({ success: false, error: updateError.message });
    }

    res.status(200).json({ success: true, data: formatTask(updatedTask) });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

// @desc    Delete task
// @route   DELETE /api/tasks/:id
exports.deleteTask = async (req, res) => {
  try {
    const supabase = getSupabase();
    const { data: task, error: findError } = await supabase
      .from('tasks')
      .select('id, user_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) {
      if (findError.code === '22P02') {
        return res.status(404).json({ success: false, error: 'Task not found' });
      }
      return res.status(400).json({ success: false, error: findError.message });
    }

    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    // Ensure logged in user owns this task
    if (task.user_id !== req.user.id) {
      return res.status(401).json({ success: false, error: 'Not authorized to delete this task' });
    }

    const { error: deleteError } = await supabase
      .from('tasks')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (deleteError) {
      return res.status(400).json({ success: false, error: deleteError.message });
    }

    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};
