// JavaScript logic for Login & Register Page with MongoDB API Integration

document.addEventListener('DOMContentLoaded', () => {
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const formTitle = document.getElementById('form-title');
    const formSubtitle = document.getElementById('form-subtitle');
    const alertBox = document.getElementById('auth-alert');

    // Helper to show alert messages
    function showAlert(message, isError = true) {
        if (!alertBox) return;
        alertBox.classList.remove('hidden', 'bg-error-container', 'text-on-error-container', 'border-error', 'bg-tertiary-fixed', 'text-on-tertiary-fixed-variant', 'border-primary');
        if (isError) {
            alertBox.classList.add('bg-error-container', 'text-on-error-container', 'border-error');
        } else {
            alertBox.classList.add('bg-tertiary-fixed', 'text-on-tertiary-fixed-variant', 'border-primary');
        }
        alertBox.textContent = message;
    }

    function hideAlert() {
        if (alertBox) alertBox.classList.add('hidden');
    }

    // Show message if redirected after token expiration
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('expired') === '1') {
        showAlert('Session expired. Please log in again.', true);
    }

    // Tab switching logic
    if (loginTab && registerTab) {
        loginTab.addEventListener('click', () => {
            hideAlert();
            loginTab.classList.add('bg-primary', 'text-white');
            loginTab.classList.remove('bg-surface-container', 'text-on-surface-variant');
            registerTab.classList.remove('bg-primary', 'text-white');
            registerTab.classList.add('bg-surface-container', 'text-on-surface-variant');
            
            loginForm.classList.remove('hidden');
            registerForm.classList.add('hidden');
            if (formTitle) formTitle.textContent = 'Welcome Back!';
            if (formSubtitle) formSubtitle.textContent = 'Enter your credentials to continue nurturing your garden.';
        });

        registerTab.addEventListener('click', () => {
            hideAlert();
            registerTab.classList.add('bg-primary', 'text-white');
            registerTab.classList.remove('bg-surface-container', 'text-on-surface-variant');
            loginTab.classList.remove('bg-primary', 'text-white');
            loginTab.classList.add('bg-surface-container', 'text-on-surface-variant');

            registerForm.classList.remove('hidden');
            loginForm.classList.add('hidden');
            if (formTitle) formTitle.textContent = 'Join the Garden!';
            if (formSubtitle) formSubtitle.textContent = 'Create an account to start planting your daily seeds.';
        });
    }

    // Handle Register Submission (MongoDB API + LocalStorage Fallback)
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideAlert();

            const usernameInput = registerForm.querySelector('input[type="text"]');
            const emailInput = registerForm.querySelector('input[type="email"]');
            const passwordInput = registerForm.querySelector('input[type="password"]');

            const username = usernameInput ? usernameInput.value.trim() : '';
            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';

            if (!username || !email || !password) {
                showAlert('Please fill in all registration fields.');
                return;
            }

            // Call MongoDB API register
            if (window.api && typeof window.api.register === 'function') {
                const res = await window.api.register(username, email, password);
                if (res.success) {
                    // Auto-login: Persist token & user until JWT expires
                    if (res.token && res.user) {
                        if (window.authSession) {
                            window.authSession.saveSession(res.token, res.user, true, res.expiresAt);
                        } else {
                            localStorage.setItem('token', res.token);
                            localStorage.setItem('currentUser', JSON.stringify(res.user));
                        }
                        showAlert(`Welcome, ${res.user.name || username}! Redirecting to your garden...`, false);
                        setTimeout(() => {
                            window.location.href = 'dashboard.html';
                        }, 500);
                        return;
                    }
                    // If no token returned for some reason, switch to login
                    showAlert('Registration successful! Redirecting to login...', false);
                    registerForm.reset();
                    setTimeout(() => {
                        const loginAccountInput = loginForm.querySelector('input[type="text"]');
                        if (loginAccountInput) loginAccountInput.value = email;
                        loginTab.click();
                        showAlert('Registration successful! Enter password to log in.', false);
                    }, 800);
                    return;
                } else {
                    // If email already registered, auto switch to Login tab with email pre-filled
                    if (res.error && res.error.toLowerCase().includes('already')) {
                        showAlert('This email is already registered! Switching to login...', false);
                        setTimeout(() => {
                            const loginAccountInput = loginForm.querySelector('input[type="text"]');
                            if (loginAccountInput) loginAccountInput.value = email;
                            loginTab.click();
                            showAlert('Email already registered. Please enter your password to login.', false);
                        }, 1000);
                    } else {
                        showAlert(res.error || 'Registration failed.');
                    }
                    return;
                }
            }

            // Fallback if API offline
            const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
            if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
                showAlert('Email is already registered! Switching to login...', false);
                setTimeout(() => {
                    const loginAccountInput = loginForm.querySelector('input[type="text"]');
                    if (loginAccountInput) loginAccountInput.value = email;
                    loginTab.click();
                    showAlert('Email already registered. Please enter password to login.', false);
                }, 1000);
                return;
            }
            const newUser = { id: Date.now(), username, email, password };
            users.push(newUser);
            localStorage.setItem('registered_users', JSON.stringify(users));

            // Auto-login locally
            localStorage.setItem('token', 'local-token-' + Date.now());
            localStorage.setItem('currentUser', JSON.stringify({ id: newUser.id, name: username, email }));
            showAlert(`Welcome, ${username}! Redirecting to your garden...`, false);
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 500);
        });
    }

    // Handle Login Submission (MongoDB API + LocalStorage Fallback)
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideAlert();

            const accountInput = loginForm.querySelector('input[type="text"]');
            const passwordInput = loginForm.querySelector('input[type="password"]');
            const rememberCheckbox = document.getElementById('remember-me');

            const account = accountInput ? accountInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';
            const rememberMe = rememberCheckbox ? rememberCheckbox.checked : true;

            if (!account || !password) {
                showAlert('Please fill in email and password.');
                return;
            }

            // Call Backend API login
            if (window.api && typeof window.api.login === 'function') {
                const res = await window.api.login(account, password, rememberMe);
                if (res.success) {
                    if (window.authSession) {
                        window.authSession.saveSession(res.token, res.user, rememberMe, res.expiresAt);
                    } else {
                        localStorage.setItem('token', res.token);
                        localStorage.setItem('currentUser', JSON.stringify(res.user));
                    }
                    showAlert('Login successful! Redirecting...', false);
                    setTimeout(() => {
                        window.location.href = 'dashboard.html';
                    }, 600);
                    return;
                } else {
                    showAlert(res.error || 'Invalid credentials or user not registered.');
                    return;
                }
            }

            // Fallback if API offline
            const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
            const matchedUser = users.find(u => (u.email.toLowerCase() === account.toLowerCase() || u.username.toLowerCase() === account.toLowerCase()) && u.password === password);
            if (!matchedUser) {
                showAlert('Account not found or password incorrect!');
                return;
            }

            localStorage.setItem('token', 'local-token-' + Date.now());
            localStorage.setItem('currentUser', JSON.stringify({ username: matchedUser.username, email: matchedUser.email }));
            showAlert('Login successful! Redirecting...', false);
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 600);
        });
    }
});
