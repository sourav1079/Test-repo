/**
 * TaskNest - Main JavaScript Logic
 */

// ==========================================================================
// DOM Elements
// ==========================================================================
const taskInput = document.getElementById('taskInput');
const prioritySelect = document.getElementById('prioritySelect');
const dueDateInput = document.getElementById('dueDateInput');
const addTaskBtn = document.getElementById('addTaskBtn');
const taskList = document.getElementById('taskList');
const searchInput = document.getElementById('searchInput');
const filterBtns = document.querySelectorAll('.filter-btn');
const emptyState = document.getElementById('emptyState');

// Header & Progress
const greetingMsg = document.getElementById('greetingMsg');
const currentDateEl = document.getElementById('currentDate');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const themeToggle = document.getElementById('themeToggle');

// Footer Actions
const clearCompletedBtn = document.getElementById('clearCompletedBtn');
const clearAllBtn = document.getElementById('clearAllBtn');

// Modals & Toasts
const confirmModal = document.getElementById('confirmModal');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const toastContainer = document.getElementById('toastContainer');

// Edit Modal
const editModal = document.getElementById('editModal');
const editTaskInput = document.getElementById('editTaskInput');
const editPrioritySelect = document.getElementById('editPrioritySelect');
const editDueDateInput = document.getElementById('editDueDateInput');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const saveEditBtn = document.getElementById('saveEditBtn');

// ==========================================================================
// State Management
// ==========================================================================
let tasks = JSON.parse(localStorage.getItem('tasknest_tasks')) || [];
let currentFilter = 'all'; // all, active, completed
let draggedItemIndex = null;
let editingTaskId = null;

// ==========================================================================
// Initialization
// ==========================================================================
function init() {
    setGreetingAndDate();
    initTheme();
    renderTasks();
    setupEventListeners();
    
    // Set min date for due date input to today
    const today = new Date().toISOString().split('T')[0];
    dueDateInput.setAttribute('min', today);
    editDueDateInput.setAttribute('min', today);
}

// ==========================================================================
// Core Functions
// ==========================================================================

function saveTasks() {
    localStorage.setItem('tasknest_tasks', JSON.stringify(tasks));
    updateProgress();
}

function addTask() {
    const title = taskInput.value.trim();
    const priority = prioritySelect.value;
    const dueDate = dueDateInput.value;

    if (!title) {
        showToast('Please enter a task!', 'danger');
        return;
    }

    const newTask = {
        id: Date.now().toString(),
        title,
        priority,
        dueDate,
        completed: false,
        createdAt: new Date().toISOString()
    };

    tasks.unshift(newTask); // Add to beginning
    saveTasks();
    renderTasks();
    
    // Reset inputs
    taskInput.value = '';
    dueDateInput.value = '';
    prioritySelect.value = 'medium';
    
    showToast('Task added successfully', 'success');
}

function deleteTask(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
    renderTasks();
    showToast('Task deleted', 'info');
}

function toggleTaskStatus(id) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            const newStatus = !task.completed;
            if (newStatus) showToast('Task completed!', 'success');
            return { ...task, completed: newStatus };
        }
        return task;
    });
    saveTasks();
    renderTasks();
}

function openEditModal(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    editingTaskId = id;
    editTaskInput.value = task.title;
    editPrioritySelect.value = task.priority;
    editDueDateInput.value = task.dueDate || '';
    
    editModal.classList.remove('hidden');
    editTaskInput.focus();
}

function saveEdit() {
    const title = editTaskInput.value.trim();
    if (!title) {
        showToast('Task title cannot be empty', 'danger');
        return;
    }
    
    tasks = tasks.map(task => {
        if (task.id === editingTaskId) {
            return {
                ...task,
                title,
                priority: editPrioritySelect.value,
                dueDate: editDueDateInput.value
            };
        }
        return task;
    });
    
    saveTasks();
    renderTasks();
    editModal.classList.add('hidden');
    showToast('Task updated', 'success');
    editingTaskId = null;
}

// ==========================================================================
// Rendering
// ==========================================================================

function renderTasks() {
    const searchQuery = searchInput.value.toLowerCase();
    
    // Filter tasks based on current tab and search query
    let filteredTasks = tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(searchQuery);
        const matchesTab = 
            currentFilter === 'all' ? true :
            currentFilter === 'active' ? !task.completed :
            currentFilter === 'completed' ? task.completed : true;
            
        return matchesSearch && matchesTab;
    });

    taskList.innerHTML = '';
    
    if (filteredTasks.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        filteredTasks.forEach((task, index) => {
            const taskEl = createTaskElement(task, index);
            taskList.appendChild(taskEl);
        });
    }
    
    updateProgress();
}

function isOverdue(dueDate, completed) {
    if (!dueDate || completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const taskDate = new Date(dueDate);
    return taskDate < today;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const options = { month: 'short', day: 'numeric' };
    const date = new Date(dateString);
    // adjust for timezone issues when parsing YYYY-MM-DD
    const userTimezoneOffset = date.getTimezoneOffset() * 60000;
    const adjustedDate = new Date(date.getTime() + userTimezoneOffset);
    return adjustedDate.toLocaleDateString(undefined, options);
}

function createTaskElement(task, index) {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''} ${isOverdue(task.dueDate, task.completed) ? 'overdue' : ''}`;
    li.setAttribute('data-id', task.id);
    li.setAttribute('draggable', 'true');
    li.setAttribute('data-index', index); // Used for drag & drop
    
    li.innerHTML = `
        <div class="custom-checkbox" onclick="toggleTaskStatus('${task.id}')">
            <i class="fa-solid fa-check"></i>
        </div>
        <div class="task-content">
            <div class="task-text">${escapeHTML(task.title)}</div>
            <div class="task-meta">
                <span class="priority-badge ${task.priority}">${task.priority}</span>
                ${task.dueDate ? `<span class="due-date"><i class="fa-regular fa-calendar"></i> ${formatDate(task.dueDate)}</span>` : ''}
                ${isOverdue(task.dueDate, task.completed) ? `<span class="due-date" style="color: var(--danger-color); font-weight: bold;">(Overdue)</span>` : ''}
            </div>
        </div>
        <div class="task-actions">
            <button class="icon-btn edit-btn" onclick="openEditModal('${task.id}')" title="Edit">
                <i class="fa-solid fa-pen"></i>
            </button>
            <button class="icon-btn delete-btn" onclick="deleteTask('${task.id}')" title="Delete">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `;

    // Drag and drop event listeners
    li.addEventListener('dragstart', handleDragStart);
    li.addEventListener('dragover', handleDragOver);
    li.addEventListener('drop', handleDrop);
    li.addEventListener('dragenter', handleDragEnter);
    li.addEventListener('dragleave', handleDragLeave);
    li.addEventListener('dragend', handleDragEnd);

    return li;
}

function updateProgress() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    
    progressText.textContent = `${completed} / ${total} Completed`;
    progressBar.style.width = `${percentage}%`;
}

// ==========================================================================
// UI & Helpers
// ==========================================================================

function setGreetingAndDate() {
    const now = new Date();
    const hour = now.getHours();
    
    let greeting = 'Good Evening!';
    if (hour < 12) greeting = 'Good Morning!';
    else if (hour < 18) greeting = 'Good Afternoon!';
    
    greetingMsg.textContent = greeting;
    
    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    currentDateEl.textContent = now.toLocaleDateString(undefined, options);
}

function initTheme() {
    const savedTheme = localStorage.getItem('tasknest_theme');
    if (savedTheme === 'dark') {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
    }
}

function toggleTheme() {
    if (document.body.classList.contains('light-mode')) {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
        localStorage.setItem('tasknest_theme', 'dark');
    } else {
        document.body.classList.remove('dark-mode');
        document.body.classList.add('light-mode');
        localStorage.setItem('tasknest_theme', 'light');
    }
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'danger') icon = 'fa-exclamation-circle';
    
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    
    toastContainer.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ==========================================================================
// Drag & Drop Implementation
// ==========================================================================

let dragSourceEl = null;

function handleDragStart(e) {
    dragSourceEl = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.innerHTML);
    setTimeout(() => this.classList.add('dragging'), 0);
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault(); // Necessary to allow dropping
    }
    e.dataTransfer.dropEffect = 'move';
    return false;
}

function handleDragEnter(e) {
    this.style.borderTop = '2px solid var(--primary-color)';
}

function handleDragLeave(e) {
    this.style.borderTop = '';
}

function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }
    
    this.style.borderTop = '';

    if (dragSourceEl !== this) {
        // Reorder array
        const sourceIndex = parseInt(dragSourceEl.getAttribute('data-index'));
        const targetIndex = parseInt(this.getAttribute('data-index'));
        
        // Ensure we are operating on the filtered view mapping back to original tasks
        // For simplicity, we only allow drag & drop when filter is 'all' and no search query
        if (currentFilter !== 'all' || searchInput.value.trim() !== '') {
            showToast('Reordering is only available in "All Tasks" without active search.', 'danger');
            return false;
        }

        const draggedTask = tasks[sourceIndex];
        tasks.splice(sourceIndex, 1);
        tasks.splice(targetIndex, 0, draggedTask);
        
        saveTasks();
        renderTasks();
    }
    return false;
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    const items = document.querySelectorAll('.task-item');
    items.forEach(item => item.style.borderTop = '');
}

// ==========================================================================
// Event Listeners Setup
// ==========================================================================
function setupEventListeners() {
    addTaskBtn.addEventListener('click', addTask);
    
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    themeToggle.addEventListener('click', toggleTheme);

    searchInput.addEventListener('input', renderTasks);

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.getAttribute('data-filter');
            renderTasks();
        });
    });

    clearCompletedBtn.addEventListener('click', () => {
        const completedCount = tasks.filter(t => t.completed).length;
        if (completedCount === 0) {
            showToast('No completed tasks to clear', 'info');
            return;
        }
        tasks = tasks.filter(t => !t.completed);
        saveTasks();
        renderTasks();
        showToast(`Cleared ${completedCount} completed tasks`, 'success');
    });

    clearAllBtn.addEventListener('click', () => {
        if (tasks.length === 0) {
            showToast('No tasks to clear', 'info');
            return;
        }
        confirmModal.classList.remove('hidden');
    });

    cancelDeleteBtn.addEventListener('click', () => {
        confirmModal.classList.add('hidden');
    });

    confirmDeleteBtn.addEventListener('click', () => {
        tasks = [];
        saveTasks();
        renderTasks();
        confirmModal.classList.add('hidden');
        showToast('All tasks deleted', 'success');
    });
    
    // Edit Modal Events
    cancelEditBtn.addEventListener('click', () => {
        editModal.classList.add('hidden');
        editingTaskId = null;
    });
    
    saveEditBtn.addEventListener('click', saveEdit);
    
    editTaskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') saveEdit();
    });
}

// Initialize App
init();
