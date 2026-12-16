// JavaScript logic for Dashboard Page with Dashboard & History Navigation

document.addEventListener('DOMContentLoaded', () => {
    // 0. Authentication Check (auto-checks token expiry) & User Greeting
    const token = window.authSession ? window.authSession.getToken() : localStorage.getItem('token');
    if (!token) {
        window.location.replace('login.html');
        return;
    }

    const user = window.authSession ? window.authSession.getUser() : (() => {
        try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch (e) { return null; }
    })();
    if (user) {
        const userGreetingEl = document.getElementById('user-greeting');
        if (userGreetingEl) {
            userGreetingEl.textContent = user.name || user.username || 'Gardener';
        }
    }

    // Verify token against server in background (clears & redirects only if expired/invalid)
    if (window.authSession && typeof window.authSession.verifySession === 'function') {
        window.authSession.verifySession().then((valid) => {
            if (!valid) return;
            const refreshedUser = window.authSession.getUser();
            const userGreetingEl = document.getElementById('user-greeting');
            if (refreshedUser && userGreetingEl) {
                userGreetingEl.textContent = refreshedUser.name || refreshedUser.username || 'Gardener';
            }
        });
    }

    // 1. Update Date Widget & Header Date
    const dayNameEl = document.getElementById('current-day-name');
    const dayNumEl = document.getElementById('current-day-num');
    const monthNameEl = document.getElementById('current-month-name');

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (dayNameEl && dayNumEl && monthNameEl) {
        dayNameEl.textContent = days[now.getDay()];
        dayNumEl.textContent = now.getDate();
        monthNameEl.textContent = months[now.getMonth()];
    }

    // Set default due date picker to today
    const dueDateInput = document.getElementById('due-date-input');
    const dateLabel = document.getElementById('date-label');
    if (dueDateInput && !dueDateInput.value) {
        dueDateInput.value = todayStr;
        if (dateLabel) {
            dateLabel.textContent = `${shortMonths[now.getMonth()]} ${now.getDate()}`;
        }
    }

    // 2. Navigation Tab Handling (Dashboard vs History)
    const navDashboardBtn = document.getElementById('nav-dashboard-btn');
    const navHistoryBtn = document.getElementById('nav-history-btn');

    if (navDashboardBtn) {
        navDashboardBtn.addEventListener('click', (e) => {
            if (window.location.pathname.endsWith('dashboard.html') || window.location.pathname.endsWith('/')) {
                // Already on dashboard
            } else {
                window.location.href = 'dashboard.html';
            }
        });
    }

    if (navHistoryBtn) {
        navHistoryBtn.addEventListener('click', (e) => {
            window.location.href = 'history.html';
        });
    }

    // 3. Task Management & UI Labels
    const taskForm = document.getElementById('add-task-form');
    const taskInput = document.getElementById('task-input');
    const prioritySelect = document.getElementById('priority-select');
    const prioLabel = document.getElementById('prio-label');
    const taskList = document.getElementById('task-list');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');

    // Update Priority button label on change
    if (prioritySelect && prioLabel) {
        prioritySelect.addEventListener('change', () => {
            const val = prioritySelect.value;
            if (val === 'high') prioLabel.textContent = 'Prio: High';
            else if (val === 'low') prioLabel.textContent = 'Prio: Low';
            else prioLabel.textContent = 'Prio: Med';
        });
    }

    // Update Date button label on change
    if (dueDateInput && dateLabel) {
        dueDateInput.addEventListener('change', () => {
            if (dueDateInput.value) {
                const parts = dueDateInput.value.split('-');
                if (parts.length === 3) {
                    const monthIdx = parseInt(parts[1], 10) - 1;
                    dateLabel.textContent = `${shortMonths[monthIdx]} ${parseInt(parts[2], 10)}`;
                }
            } else {
                dateLabel.textContent = 'Date';
            }
        });
    }

    // Load tasks asynchronously (via MongoDB API with LocalStorage fallback)
    async function getTasks() {
        if (window.api && typeof window.api.getTasks === 'function') {
            return await window.api.getTasks();
        }
        const stored = localStorage.getItem('today_seeds_tasks');
        return stored ? JSON.parse(stored) : [];
    }

    // Calculate & update progress bar
    function updateProgress(tasks) {
        if (!progressBar || !progressText) return;
        if (tasks.length === 0) {
            progressBar.style.width = '0%';
            progressText.textContent = '0% Mindful Progress';
            return;
        }

        const completedCount = tasks.filter(t => t.completed).length;
        const percent = Math.round((completedCount / tasks.length) * 100);

        progressBar.style.width = `${percent}%`;
        progressText.textContent = `${percent}% Mindful Progress`;
    }

    // Format Due Date for list (e.g., "Feb 14")
    function formatShortDate(dateStr) {
        if (!dateStr) return '';
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            const monthIdx = parseInt(parts[1], 10) - 1;
            return `Due: ${shortMonths[monthIdx]} ${parseInt(parts[2], 10)}`;
        }
        return `Due: ${dateStr}`;
    }

    // Priority Dot Class
    function getPriorityDotInfo(priority) {
        switch (priority) {
            case 'high':
                return { dotClass: 'bg-error', title: 'High Priority' };
            case 'low':
                return { dotClass: 'bg-outline-variant', title: 'Low Priority' };
            case 'medium':
            default:
                return { dotClass: 'bg-primary', title: 'Medium Priority' };
        }
    }

    // Sort tasks: Uncompleted first, then High > Med > Low, then Due Date
    function sortTasks(tasks) {
        const priorityWeight = { high: 3, medium: 2, low: 1 };

        return tasks.sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            
            const pA = priorityWeight[a.priority] || 2;
            const pB = priorityWeight[b.priority] || 2;
            if (pA !== pB) return pB - pA;

            if (a.dueDate && b.dueDate) {
                return a.dueDate.localeCompare(b.dueDate);
            } else if (a.dueDate) return -1;
            else if (b.dueDate) return 1;

            const idA = a._id || a.id || 0;
            const idB = b._id || b.id || 0;
            return idB > idA ? 1 : -1;
        });
    }

    // Render Task List
    async function renderTasks() {
        if (!taskList) return;
        let allTasks = await getTasks();
        taskList.innerHTML = '';

        let displayTasks = allTasks;

        if (displayTasks.length === 0) {
            taskList.innerHTML = `
                <li class="flex flex-col items-center justify-center py-12 text-center space-y-2 opacity-60">
                    <span class="material-symbols-outlined text-5xl text-primary">spa</span>
                    <p class="font-label-pixel text-body-md text-on-surface-variant">No seeds planted yet for today.</p>
                    <p class="font-label-pixel text-xs text-on-surface-variant/70">Click Prio / Date above to set priority & due date for your task!</p>
                </li>
            `;
            updateProgress(allTasks);
            return;
        }

        displayTasks = sortTasks(displayTasks);

        displayTasks.forEach(task => {
            const taskId = task._id || task.id;
            const li = document.createElement('li');
            li.className = 'flex items-center gap-md group p-2 rounded-xl hover:bg-primary-container/10 transition-colors';
            
            const isCompleted = task.completed;
            const fillSetting = isCompleted ? "'FILL' 1" : "'FILL' 0";
            const { dotClass, title: prioTitle } = getPriorityDotInfo(task.priority || 'medium');
            const dueDateText = formatShortDate(task.dueDate);

            li.innerHTML = `
                <div class="flex items-center gap-md flex-1 cursor-pointer task-toggle">
                    <span class="material-symbols-outlined text-primary group-hover:scale-125 transition-transform shrink-0" style="font-variation-settings: ${fillSetting};">nest_eco_leaf</span>
                    <span class="font-label-pixel text-body-lg ${isCompleted ? 'line-through opacity-40' : 'text-on-surface hover:text-primary transition-colors'}">${escapeHtml(task.title)}</span>
                    <span class="ml-auto font-label-pixel text-xs text-on-surface-variant ${isCompleted ? 'opacity-40' : ''}">${dueDateText}</span>
                    <div class="w-2.5 h-2.5 rounded-full ${dotClass} ml-sm shrink-0" title="${prioTitle}"></div>
                </div>
                <button class="delete-task text-on-surface-variant/40 hover:text-error transition-colors p-1 ml-1" title="Delete task">
                    <span class="material-symbols-outlined text-xl">delete</span>
                </button>
            `;

            // Toggle completion
            const toggleArea = li.querySelector('.task-toggle');
            toggleArea.addEventListener('click', async () => {
                if (window.api && typeof window.api.updateTask === 'function') {
                    await window.api.updateTask(taskId, { completed: !isCompleted });
                }
                renderTasks();
            });

            // Delete task
            const deleteBtn = li.querySelector('.delete-task');
            deleteBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (confirm('คุณต้องการลบงานนี้ใช่หรือไม่?')) {
                    if (window.api && typeof window.api.deleteTask === 'function') {
                        await window.api.deleteTask(taskId);
                    }
                    renderTasks();
                }
            });

            taskList.appendChild(li);
        });

        updateProgress(allTasks);
    }

    // Helper to sanitize text
    function escapeHtml(str) {
        return str.replace(/[&<>"']/g, m => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[m]);
    }

    // Handle Form Submit (Add New Task)
    if (taskForm && taskInput) {
        taskForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = taskInput.value.trim();
            if (!title) return;

            const priority = prioritySelect ? prioritySelect.value : 'medium';
            const dueDate = (dueDateInput && dueDateInput.value) ? dueDateInput.value : todayStr;

            const taskData = {
                title: title,
                priority: priority,
                dueDate: dueDate,
                completed: false
            };

            if (window.api && typeof window.api.createTask === 'function') {
                await window.api.createTask(taskData);
            }

            // Reset form fields to default (Today's date)
            taskInput.value = '';
            if (prioritySelect) prioritySelect.value = 'medium';
            if (prioLabel) prioLabel.textContent = 'Prio';
            if (dueDateInput) dueDateInput.value = todayStr;
            if (dateLabel) dateLabel.textContent = `${shortMonths[now.getMonth()]} ${now.getDate()}`;

            renderTasks();
        });
    }

    // Logout handling
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.authSession) {
                window.authSession.clearSession();
            } else {
                localStorage.removeItem('token');
                localStorage.removeItem('currentUser');
            }
            window.location.href = 'landing.html';
        });
    }

    // Initial Render
    renderTasks();
});
