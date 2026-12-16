// History Page Logic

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

    // Verify token against server in background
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

    const historyContainer = document.getElementById('history-container');
    const summaryTotal = document.getElementById('summary-total');
    const summaryProductiveDay = document.getElementById('summary-productive-day');
    const summaryProductiveCount = document.getElementById('summary-productive-count');

    // Fetch tasks asynchronously (via MongoDB API with LocalStorage fallback)
    async function getTasks() {
        if (window.api && typeof window.api.getTasks === 'function') {
            return await window.api.getTasks();
        }
        const stored = localStorage.getItem('today_seeds_tasks');
        return stored ? JSON.parse(stored) : [];
    }

    async function renderHistory() {
        const tasks = await getTasks();
        const completedTasks = tasks.filter(t => t.completed);

        if (!historyContainer) return;

        if (completedTasks.length === 0) {
            // Default Empty State
            historyContainer.innerHTML = `
                <div class="parchment-card p-xl rounded-xl flex flex-col items-center justify-center text-center space-y-md border border-dashed border-outline-variant">
                    <div class="w-16 h-16 bg-primary-container/20 rounded-full flex items-center justify-center">
                        <span class="material-symbols-outlined text-primary text-4xl">history_edu</span>
                    </div>
                    <div>
                        <h5 class="font-headline-md text-headline-md text-on-surface mb-2">No Harvest History Yet</h5>
                        <p class="font-label-pixel text-xs text-outline max-w-md leading-relaxed">You haven't completed any tasks yet. Complete active tasks in your dashboard to start growing your forest log history!</p>
                    </div>
                    <a href="dashboard.html" class="px-5 py-2.5 bg-primary text-on-primary rounded-xl font-label-pixel text-xs hover:bg-primary-container transition-all shadow-md inline-flex items-center gap-2 mt-2">
                        <span class="material-symbols-outlined text-base">add_task</span> Go to Dashboard
                    </a>
                </div>
            `;

            if (summaryTotal) summaryTotal.textContent = '0';
            if (summaryProductiveDay) summaryProductiveDay.textContent = '-';
            if (summaryProductiveCount) summaryProductiveCount.textContent = '0 Tasks';
            return;
        }

        // Render completed tasks if any exist
        let html = `
            <div class="mb-xl relative pl-12">
                <div class="timeline-line"></div>
                <div class="absolute left-4 top-2 w-6 h-6 bg-primary-fixed border-2 border-primary rounded-full z-10"></div>
                <div class="flex items-center justify-between mb-6">
                    <h4 class="font-label-pixel text-label-pixel uppercase tracking-widest text-primary-fixed font-bold">Completed Harvests</h4>
                    <button id="clear-history-btn" class="px-3 py-1.5 bg-error/20 hover:bg-error text-white border border-error/40 rounded-xl font-label-pixel text-xs transition-colors cursor-pointer flex items-center gap-1">
                        <span class="material-symbols-outlined text-sm">delete_sweep</span> Clear History
                    </button>
                </div>
                <div class="space-y-4">
        `;

        completedTasks.forEach(task => {
            const taskId = task._id || task.id;
            const prioColor = task.priority === 'high' ? 'bg-error' : (task.priority === 'medium' ? 'bg-tertiary' : 'bg-outline-variant');
            
            html += `
                <div class="parchment-card p-lg rounded-xl flex items-center gap-md group">
                    <div class="flex-shrink-0 w-12 h-12 bg-primary-container/20 rounded-lg flex items-center justify-center">
                        <span class="material-symbols-outlined text-primary" style="font-variation-settings: 'FILL' 1;">check_circle</span>
                    </div>
                    <div class="flex-1">
                        <h5 class="font-headline-md text-headline-md text-on-surface line-through decoration-primary/40 opacity-70">${escapeHtml(task.title)}</h5>
                        <div class="flex items-center gap-3 mt-1">
                            <span class="font-label-pixel text-xs text-outline flex items-center gap-1">
                                <span class="material-symbols-outlined text-[14px]">schedule</span> ${task.dueDate || 'Today'}
                            </span>
                            <div class="w-2 h-2 rounded-full ${prioColor}" title="${task.priority} Priority"></div>
                            <span class="text-xs text-outline font-label-pixel uppercase">${task.priority} priority</span>
                        </div>
                    </div>
                    <button class="delete-history-btn text-outline/40 hover:text-error transition-colors p-1 rounded-lg" data-id="${taskId}" title="Delete item from history">
                        <span class="material-symbols-outlined text-xl">delete</span>
                    </button>
                </div>
            `;
        });

        html += `
                </div>
            </div>
        `;

        historyContainer.innerHTML = html;

        // Attach event listener for individual delete buttons
        historyContainer.querySelectorAll('.delete-history-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = btn.getAttribute('data-id');
                if (id) {
                    if (window.api && typeof window.api.deleteTask === 'function') {
                        await window.api.deleteTask(id);
                    }
                    renderHistory();
                }
            });
        });

        // Attach event listener for Clear History button
        const clearHistoryBtn = document.getElementById('clear-history-btn');
        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener('click', async () => {
                if (confirm('คุณต้องการลบประวัติงานที่ทำเสร็จแล้วทั้งหมดใช่หรือไม่?')) {
                    for (const t of completedTasks) {
                        const id = t._id || t.id;
                        if (window.api && typeof window.api.deleteTask === 'function') {
                            await window.api.deleteTask(id);
                        }
                    }
                    renderHistory();
                }
            });
        }

        // Update Summary Stats
        if (summaryTotal) summaryTotal.textContent = completedTasks.length;
        if (summaryProductiveDay) summaryProductiveDay.textContent = 'Today';
        if (summaryProductiveCount) summaryProductiveCount.textContent = `${completedTasks.length} Tasks`;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function renderMiniCalendar() {
        const now = new Date();
        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const monthYearEl = document.getElementById('mini-calendar-month-year');
        const calendarDaysEl = document.getElementById('mini-calendar-days');

        if (monthYearEl) {
            monthYearEl.textContent = `${months[now.getMonth()]} ${now.getFullYear()}`;
        }

        if (calendarDaysEl) {
            const year = now.getFullYear();
            const month = now.getMonth();
            const firstDay = new Date(year, month, 1).getDay();
            const totalDays = new Date(year, month + 1, 0).getDate();
            const todayDate = now.getDate();

            let daysHtml = `
                <span class="font-label-pixel text-[10px] text-outline">S</span>
                <span class="font-label-pixel text-[10px] text-outline">M</span>
                <span class="font-label-pixel text-[10px] text-outline">T</span>
                <span class="font-label-pixel text-[10px] text-outline">W</span>
                <span class="font-label-pixel text-[10px] text-outline">T</span>
                <span class="font-label-pixel text-[10px] text-outline">F</span>
                <span class="font-label-pixel text-[10px] text-outline">S</span>
            `;

            for (let i = 0; i < firstDay; i++) {
                daysHtml += `<div class="py-1 text-xs font-label-pixel opacity-20"></div>`;
            }

            for (let d = 1; d <= totalDays; d++) {
                if (d === todayDate) {
                    daysHtml += `<div class="py-1 text-xs font-label-pixel bg-primary text-on-primary rounded-lg font-bold ring-2 ring-primary-container">${d}</div>`;
                } else {
                    daysHtml += `<div class="py-1 text-xs font-label-pixel text-on-surface hover:bg-primary-container/20 rounded-lg cursor-pointer">${d}</div>`;
                }
            }

            calendarDaysEl.innerHTML = daysHtml;
        }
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

    renderHistory();
    renderMiniCalendar();
});
